import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
	ALL_HARNESSES,
	loadDotEnv,
	resolveModelSpec,
	type HarnessId,
	type ModelSpec,
} from "./config.ts";
import { DockerTaskContainer } from "./container.ts";
import { runPiHarness, type PiHarnessOutput } from "./harnesses/pi.ts";
import { emptyEdits, emptyTokens, renderMarkdownReport, type RunResult } from "./metrics.ts";
import { COMPACTION_TASKS } from "./tasks/compaction.ts";
import { DESKTOP_TASKS } from "./tasks/desktop.ts";
import { HAMMER_TASKS } from "./tasks/hammer.ts";
import { MULTI_COMPACTION_TASKS } from "./tasks/multi_compaction.ts";
import { TERMINAL_TASKS } from "./tasks/terminal.ts";
import type { BenchTask } from "./tasks/types.ts";

loadDotEnv();

const __dirname = dirname(fileURLToPath(import.meta.url));
const EXTENSION_REPO_ROOT = resolve(__dirname, "..", "..");
const ALL_TASKS: BenchTask[] = [
	...TERMINAL_TASKS,
	...DESKTOP_TASKS,
	...COMPACTION_TASKS,
	...HAMMER_TASKS,
	...MULTI_COMPACTION_TASKS,
];

function parseArgs(argv: string[]) {
	const get = (flag: string): string | undefined => {
		const idx = argv.indexOf(flag);
		return idx >= 0 && idx + 1 < argv.length ? argv[idx + 1] : undefined;
	};
	const has = (flag: string) => argv.includes(flag);

	const suite = get("--suite") ?? "all"; // all | terminal | desktop | smoke
	const taskFilter = get("--tasks")
		?.split(",")
		.map((s) => s.trim())
		.filter(Boolean);
	const harnesses = (get("--harnesses") ?? ALL_HARNESSES.join(","))
		.split(",")
		.map((s) => s.trim()) as HarnessId[];

	for (const h of harnesses) {
		if (!ALL_HARNESSES.includes(h)) {
			throw new Error(`Unknown harness "${h}". Allowed: ${ALL_HARNESSES.join(", ")}`);
		}
	}

	const modelsArg = get("--models");
	const modelSpecs: ModelSpec[] = modelsArg
		? modelsArg
				.split(",")
				.map((s) => s.trim())
				.filter(Boolean)
				.map(resolveModelSpec)
		: [
				resolveModelSpec(
					get("--provider") && get("--model")
						? `${get("--provider")}/${get("--model")}`
						: (get("--model") ?? "anthropic/claude-opus-5-5"),
				),
			];

	const image = get("--image") ?? "pi-freehand-bench:latest";
	const maxTurnsOverride = get("--max-turns") ? Number(get("--max-turns")) : undefined;
	const maxDollarsOverride = get("--max-dollars") ? Number(get("--max-dollars")) : undefined;
	const vncPort = has("--vnc") ? Number(get("--vnc-port") ?? "6080") : undefined;
	const verbose = has("--verbose");
	const runId = get("--run-id") ?? new Date().toISOString().replaceAll(":", "-").replace(/\..+$/, "");
	const outDir = resolve(get("--out") ?? join(__dirname, "..", "runs", runId));

	return {
		suite,
		taskFilter,
		harnesses,
		modelSpecs,
		image,
		maxTurnsOverride,
		maxDollarsOverride,
		vncPort,
		verbose,
		runId,
		outDir,
	};
}

function selectTasks(suite: string, taskFilter?: string[]): BenchTask[] {
	if (taskFilter && taskFilter.length > 0) {
		const matched = ALL_TASKS.filter((t) => taskFilter.includes(t.id));
		if (matched.length === 0) {
			throw new Error(
				`No tasks matched --tasks=${taskFilter.join(",")}. Available: ${ALL_TASKS.map((t) => t.id).join(", ")}`,
			);
		}
		return matched;
	}
	if (suite === "terminal") return TERMINAL_TASKS;
	if (suite === "desktop") return DESKTOP_TASKS;
	if (suite === "compaction") return COMPACTION_TASKS;
	if (suite === "hammer") return HAMMER_TASKS;
	if (suite === "multi-compaction") return MULTI_COMPACTION_TASKS;
	if (suite === "smoke") return [TERMINAL_TASKS[0]!, DESKTOP_TASKS[0]!, COMPACTION_TASKS[0]!, HAMMER_TASKS[0]!];
	return ALL_TASKS;
}

async function main() {
	const opts = parseArgs(process.argv.slice(2));
	const tasks = selectTasks(opts.suite, opts.taskFilter);
	const totalCells = opts.modelSpecs.length * tasks.length * opts.harnesses.length;

	mkdirSync(opts.outDir, { recursive: true });
	const createdAt = new Date().toISOString();

	console.log(`\n=== Pi Freehand Memory Benchmark: ${opts.runId} ===`);
	console.log(`Models:    ${opts.modelSpecs.map((m) => `${m.provider}/${m.model}`).join(", ")}`);
	console.log(`Harnesses: ${opts.harnesses.join(", ")}`);
	console.log(`Tasks:     ${tasks.map((t) => t.id).join(", ")} (${tasks.length} tasks)`);
	console.log(`Cells:     ${totalCells}`);
	console.log(`Extension: ${EXTENSION_REPO_ROOT}`);
	console.log(`Output:    ${opts.outDir}\n`);

	const results: RunResult[] = [];
	let cellNum = 0;

	for (const model of opts.modelSpecs) {
		for (const task of tasks) {
			for (const harness of opts.harnesses) {
				cellNum++;
				const modelSlug = `${model.provider}_${model.model}`.replace(/[^a-zA-Z0-9._-]/g, "_");
				console.log(`--> [${cellNum}/${totalCells}] ${model.provider}/${model.model} :: ${task.id} :: ${harness}`);
				const cellDir = join(opts.outDir, modelSlug, task.id, harness);
				const sessionDirHost = join(cellDir, "session");
				mkdirSync(sessionDirHost, { recursive: true });

				const containerName = `pibench-${modelSlug}-${task.id}-${harness}-${Date.now()}`.replace(
					/[^a-zA-Z0-9_.-]/g,
					"-",
				);
				const container = new DockerTaskContainer({
					image: opts.image,
					containerName,
					sessionDirHost,
					extensionRepoHost: EXTENSION_REPO_ROOT,
					exposeVncPort: opts.vncPort,
				});

				let harnessOut: PiHarnessOutput | undefined;
				let passed = false;
				let verifyOutput = "";

				try {
					await container.start();
					const setupRes = await container.runInternalScript(task.setupScript, 120);
					if (setupRes.exitCode !== 0) {
						throw new Error(`Task setup failed (exit ${setupRes.exitCode}): ${setupRes.output}`);
					}

					harnessOut = await runPiHarness({
						harness,
						taskPrompt: task.prompt,
						taskPrompts: task.prompts,
						isDesktop: task.isDesktop ?? task.category === "desktop",
						model,
						container,
						maxTurns: opts.maxTurnsOverride ?? task.defaultMaxTurns,
						maxDollars: opts.maxDollarsOverride ?? task.defaultMaxDollars,
						contextWindowCap: task.contextWindowCap,
						verbose: opts.verbose,
					});

					const verifyRes = await container.runInternalScript(task.verifyScript, 60);
					passed = verifyRes.exitCode === 0;
					verifyOutput = verifyRes.output.trim();
				} catch (err) {
					verifyOutput = `RUNNER ERROR: ${String((err as Error)?.message ?? err)}`;
					passed = false;
				} finally {
					await container.stop();
				}

				const tokens = harnessOut?.tokens ?? emptyTokens();
				const result: RunResult = {
					taskId: task.id,
					category: task.category,
					harness,
					provider: model.provider,
					model: model.model,
					passed,
					verifyOutput,
					turns: harnessOut?.turns ?? 0,
					toolCalls: harnessOut?.toolCalls ?? 0,
					compactions: harnessOut?.compactions ?? 0,
					tokens,
					cacheHitRate: tokens.inputTotal > 0 ? tokens.cacheRead / tokens.inputTotal : 0,
					peakContextTokens: harnessOut?.peakContextTokens ?? 0,
					dollars: harnessOut?.dollars ?? 0,
					durationMs: harnessOut?.durationMs ?? 0,
					edits: harnessOut?.edits ?? emptyEdits(),
					httpRequests: harnessOut?.httpRequests ?? 0,
					http4xxErrors: harnessOut?.http4xxErrors ?? 0,
					error: harnessOut?.error,
					finalAnswer: harnessOut?.finalAnswer ?? "",
					turnLog: harnessOut?.turnLog ?? [],
				};

				results.push(result);
				writeFileSync(join(cellDir, "result.json"), JSON.stringify(result, null, 2));
				writeFileSync(
					join(opts.outDir, "summary.json"),
					JSON.stringify({ runId: opts.runId, createdAt, totalCells, completedCells: results.length, results }, null, 2),
				);
				writeFileSync(join(opts.outDir, "report.md"), renderMarkdownReport(results, { runId: opts.runId, createdAt }));

				const cachePct = (result.cacheHitRate * 100).toFixed(0);
				const editsRev = result.edits.parseReverts + result.edits.schemaReverts + result.edits.api400Reverts;
				console.log(
					`    ${result.passed ? "PASS" : "FAIL"} | turns=${result.turns} | in=${result.tokens.inputTotal} (cache ${cachePct}%) | out=${result.tokens.output} | $${result.dollars.toFixed(4)} | edits=${result.edits.adopted}ok/${editsRev}rev | cmp=${result.compactions} | ${(result.durationMs / 1000).toFixed(1)}s`,
				);
				if (!result.passed) {
					console.log(`    verify: ${result.verifyOutput.split("\n").slice(-3).join(" | ")}`);
				}
				if (result.error) {
					console.log(`    error:  ${result.error.slice(0, 200)}`);
				}
			}
		}
	}

	console.log(`\n${renderMarkdownReport(results, { runId: opts.runId, createdAt })}`);
}

main().catch((err) => {
	console.error(err);
	process.exit(1);
});
