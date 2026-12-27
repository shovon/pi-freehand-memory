import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { HarnessId, ModelSpec } from "../config.ts";
import type { DockerTaskContainer } from "../container.ts";
import {
	computeTurnDollars,
	emptyEdits,
	emptyTokens,
	type EditStats,
	type TokenTotals,
	type TurnRecord,
} from "../metrics.ts";

export interface PiHarnessInput {
	harness: HarnessId;
	taskPrompt: string;
	/** Optional multi-turn user prompt sequence executed sequentially in one Pi session. */
	taskPrompts?: string[];
	isDesktop: boolean;
	model: ModelSpec;
	container: DockerTaskContainer;
	maxTurns: number;
	maxDollars: number;
	contextWindowCap?: number;
	verbose?: boolean;
}

export interface PiHarnessOutput {
	harness: HarnessId;
	turns: number;
	toolCalls: number;
	compactions: number;
	tokens: TokenTotals;
	peakContextTokens: number;
	dollars: number;
	durationMs: number;
	edits: EditStats;
	httpRequests: number;
	http4xxErrors: number;
	finalAnswer: string;
	error?: string;
	turnLog: TurnRecord[];
}

function buildBenchGuardExtension(maxTurns: number, maxDollars: number, contextWindowCap?: number): string {
	const capCheck = contextWindowCap
		? `
    const msgUsage = _event.message?.role === "assistant" ? _event.message.usage : undefined;
    const turnIn = msgUsage ? (msgUsage.input ?? 0) + (msgUsage.cacheRead ?? 0) + (msgUsage.cacheWrite ?? 0) : 0;
    if (turnIn > ${contextWindowCap}) {
      stopped = true;
      const reason = "context_window_cap_exceeded (" + turnIn + " > " + ${contextWindowCap} + ")";
      try {
        writeFileSync("/session/bench-guard-stop.json", JSON.stringify({ reason, turns, cost, turnIn }, null, 2));
      } catch {}
      ctx.abort();
      return;
    }`
		: "";

	return `import { writeFileSync } from "node:fs";

export default function (pi) {
  let turns = 0;
  let stopped = false;

  // In multi-prompt sessions (pi -p -- msg1 msg2 ...), suppress remaining queued prompts once stopped.
  pi.on("input", () => {
    if (stopped) return { action: "handled" };
  });

  pi.on("turn_end", (_event, ctx) => {
    if (stopped) return;
    turns++;
    let cost = 0;
    for (const entry of ctx.sessionManager.getEntries()) {
      if (entry.type === "message" && entry.message?.role === "assistant") {
        cost += entry.message.usage?.cost?.total ?? 0;
      } else if (entry.type === "usage" || entry.type === "compaction" || entry.type === "branch_summary") {
        cost += entry.usage?.cost?.total ?? 0;
      }
    }${capCheck}
    if (turns >= ${maxTurns} || cost >= ${maxDollars}) {
      stopped = true;
      const reason = turns >= ${maxTurns}
        ? "max_turns_reached (" + turns + "/" + ${maxTurns} + ")"
        : "max_dollars_reached ($" + cost.toFixed(4) + "/$" + ${maxDollars} + ")";
      try {
        writeFileSync("/session/bench-guard-stop.json", JSON.stringify({ reason, turns, cost }, null, 2));
      } catch {}
      ctx.abort();
    }
  });
}
`;
}

function resolveApiKeyEnv(model: ModelSpec): { envName: string; apiKey: string } {
	if (model.provider === "anthropic") {
		const apiKey = process.env.ANTHROPIC_API_KEY ?? "";
		if (!apiKey) throw new Error("Missing ANTHROPIC_API_KEY in environment");
		return { envName: "ANTHROPIC_API_KEY", apiKey };
	}
	if (model.provider === "openai") {
		const apiKey = process.env.OPENAI_API_KEY ?? "";
		if (!apiKey) throw new Error("Missing OPENAI_API_KEY in environment");
		return { envName: "OPENAI_API_KEY", apiKey };
	}
	const apiKey = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY ?? "";
	if (!apiKey) throw new Error("Missing GEMINI_API_KEY in environment");
	return { envName: "GEMINI_API_KEY", apiKey };
}

function buildModelsJsonIfNeeded(model: ModelSpec, contextWindowCap?: number): string | null {
	const providers: Record<string, unknown> = {};

	if (model.requiresCustomModelEntry && model.provider === "google" && model.model === "gemini-4-carbon") {
		providers.google = {
			models: [
				{
					id: "gemini-4-carbon",
					name: "Gemini 4 Carbon",
					api: "google-generative-ai",
					reasoning: true,
					input: ["text", "image"],
					cost: {
						input: model.price.input,
						output: model.price.output,
						cacheRead: model.price.cached,
						cacheWrite: 0,
					},
					contextWindow: contextWindowCap ?? 1048576,
					maxTokens: 32768,
					thinkingLevelMap: {
						off: null,
						minimal: null,
						low: "low",
						medium: "medium",
						high: "high",
						xhigh: null,
						max: null,
					},
				},
			],
		};
	} else if (contextWindowCap) {
		// Override contextWindow on the built-in model so both pi-control (auto-compaction)
		// and pi-freehand-* ([freehand] meter) operate under the exact same context budget.
		providers[model.provider] = {
			modelOverrides: {
				[model.model]: {
					contextWindow: contextWindowCap,
				},
			},
		};
	}

	if (Object.keys(providers).length === 0) return null;
	return JSON.stringify({ providers }, null, 2);
}

function findSessionJsonl(sessionsDir: string): string | null {
	if (!existsSync(sessionsDir)) return null;
	const entries = readdirSync(sessionsDir, { withFileTypes: true });
	const jsonlFiles: string[] = [];
	for (const e of entries) {
		const full = join(sessionsDir, e.name);
		if (e.isFile() && e.name.endsWith(".jsonl")) {
			jsonlFiles.push(full);
		} else if (e.isDirectory()) {
			const nested = findSessionJsonl(full);
			if (nested) jsonlFiles.push(nested);
		}
	}
	if (jsonlFiles.length === 0) return null;
	jsonlFiles.sort();
	return jsonlFiles[jsonlFiles.length - 1]!;
}

export async function runPiHarness(input: PiHarnessInput): Promise<PiHarnessOutput> {
	const startedAt = Date.now();
	const { harness, model, container } = input;
	const sessionHost = container.sessionDirHost;
	const piAgentHost = join(sessionHost, "pi-agent");
	const piSessionsHost = join(sessionHost, "pi-sessions");
	mkdirSync(piAgentHost, { recursive: true });
	mkdirSync(piSessionsHost, { recursive: true });

	const { envName, apiKey } = resolveApiKeyEnv(model);

	// Configure Pi settings per harness.
	// Keep at least 16,384 reserveTokens (Pi's default) whenever cap >= 44k so `--thinking high`
	// never starves max_tokens into `stopReason: "length"`, while keeping keepRecentTokens modest
	// enough to leave >= 15k runway between compactions (avoiding artificial every-turn thrashing).
	const isFreehand = harness !== "pi-control";
	const reserveTokens = input.contextWindowCap
		? input.contextWindowCap >= 44_000
			? 16384
			: Math.floor(input.contextWindowCap * 0.3)
		: undefined;
	const keepRecentTokens = input.contextWindowCap
		? Math.min(10000, Math.floor(input.contextWindowCap * 0.22))
		: undefined;
	const settings = {
		compaction: {
			enabled: !isFreehand,
			...(reserveTokens !== undefined && keepRecentTokens !== undefined
				? {
						reserveTokens,
						keepRecentTokens,
					}
				: {}),
		},
		cacheWarming: "off",
	};
	writeFileSync(join(piAgentHost, "settings.json"), `${JSON.stringify(settings, null, 2)}\n`);

	const modelsJson = buildModelsJsonIfNeeded(model, input.contextWindowCap);
	if (modelsJson) {
		writeFileSync(join(piAgentHost, "models.json"), `${modelsJson}\n`);
	}

	// Write turn/dollar/context safety guard extension (applied identically across all 3 harnesses)
	writeFileSync(
		join(piAgentHost, "bench-guard.ts"),
		buildBenchGuardExtension(input.maxTurns, input.maxDollars, input.contextWindowCap),
	);

	// Write prompt(s) + optional desktop appendix to files under /session so shell quoting is rock-solid
	const promptsToSend =
		input.taskPrompts && input.taskPrompts.length > 0 ? input.taskPrompts : [input.taskPrompt];
	const promptArgExprs: string[] = [];
	for (let i = 0; i < promptsToSend.length; i++) {
		const fname = promptsToSend.length === 1 ? "task.md" : `turn-${String(i + 1).padStart(2, "0")}.md`;
		writeFileSync(join(sessionHost, fname), `${promptsToSend[i]!.trim()}\n`);
		promptArgExprs.push(`"$(cat /session/${fname})"`);
	}

	const desktopAppendix = input.isDesktop
		? harness === "pi-freehand-full"
			? "A virtual X11 desktop is running on DISPLAY=:99 (1280x800). You can capture screenshots (e.g. scrot /tmp/screen.png) and control the GUI (e.g. xdotool) from bash. To view a screenshot visually, attach it to the latest toolResult (or user) entry in transcript.json using {\"type\": \"image_file\", \"path\": \"/tmp/screen.png\"}."
			: "A virtual X11 desktop is running on DISPLAY=:99 (1280x800). You can capture screenshots (e.g. scrot /tmp/screen.png) and control the GUI (e.g. xdotool) from bash. You can inspect screenshots visually using the read tool on the PNG file."
		: "";
	if (desktopAppendix) {
		writeFileSync(join(sessionHost, "desktop-appendix.txt"), `${desktopAppendix}\n`);
	}

	const piArgs: string[] = [
		"pi",
		"-p",
		"--mode",
		"json",
		"--no-extensions",
		"--no-skills",
		"--no-prompt-templates",
		"--no-themes",
		"--no-context-files",
		"--offline",
		"--session-dir",
		"/session/pi-sessions",
		"--provider",
		model.provider,
		"--model",
		model.model,
		"--thinking",
		"high",
		"-e",
		"/session/pi-agent/bench-guard.ts",
	];

	if (isFreehand) {
		piArgs.push("-e", `${container.extensionDirAgent}/src/index.ts`);
	}
	if (harness === "pi-freehand-full") {
		piArgs.push("--tools", "bash");
	}
	if (desktopAppendix) {
		piArgs.push("--append-system-prompt", '"$(cat /session/desktop-appendix.txt)"');
	}
	piArgs.push("--", ...promptArgExprs);

	const cmd = `${piArgs.join(" ")} >/session/pi-events.jsonl 2>/session/pi-stderr.log`;
	const execRes = await container.runInternalScript(cmd, 900, {
		PI_CODING_AGENT_DIR: "/session/pi-agent",
		PI_OFFLINE: "1",
		PI_TELEMETRY: "0",
		[envName]: apiKey,
	});

	// Parse metrics from Pi's persisted session JSONL (authoritative source of truth)
	const sessionFile = findSessionJsonl(piSessionsHost);
	const tokens = emptyTokens();
	const edits = emptyEdits();
	const turnLog: TurnRecord[] = [];
	let turns = 0;
	let toolCalls = 0;
	let compactions = 0;
	let peakContextTokens = 0;
	let httpRequests = 0;
	let http4xxErrors = 0;
	let finalAnswer = "";
	let lastErrorMsg: string | undefined;

	if (sessionFile && existsSync(sessionFile)) {
		const lines = readFileSync(sessionFile, "utf8")
			.split(/\r?\n/)
			.map((l) => l.trim())
			.filter(Boolean);

		let prevTs = startedAt;
		for (const line of lines) {
			let entry: any;
			try {
				entry = JSON.parse(line);
			} catch {
				continue;
			}

			if (entry.type === "message" && entry.message?.role === "assistant") {
				const msg = entry.message;
				turns++;
				httpRequests++;
				const calls = Array.isArray(msg.content)
					? msg.content.filter((b: any) => b?.type === "toolCall").length
					: 0;
				toolCalls += calls;

				const textBlocks = Array.isArray(msg.content)
					? msg.content
							.filter((b: any) => b?.type === "text" && typeof b.text === "string")
							.map((b: any) => b.text)
							.join("\n")
							.trim()
					: "";
				if (textBlocks) finalAnswer = textBlocks;

				const u = msg.usage ?? {};
				const inU = Number(u.input ?? 0);
				const cR = Number(u.cacheRead ?? 0);
				const cW = Number(u.cacheWrite ?? 0);
				const inTotal = inU + cR + cW;
				const out = Number(u.output ?? 0);
				const reas = Number(u.reasoning ?? 0);

				tokens.inputUncached += inU;
				tokens.cacheRead += cR;
				tokens.cacheWrite += cW;
				tokens.inputTotal += inTotal;
				tokens.output += out;
				tokens.reasoning += reas;
				if (inTotal > peakContextTokens) peakContextTokens = inTotal;

				const usd = computeTurnDollars(model.price, {
					inputUncached: inU,
					cacheRead: cR,
					cacheWrite: cW,
					output: out,
				});

				const ts = Number(msg.timestamp ?? Date.parse(entry.timestamp) ?? prevTs);
				const durMs = Math.max(0, ts - prevTs);
				prevTs = ts;

				if (msg.stopReason === "error") {
					lastErrorMsg = String(msg.errorMessage ?? "assistant error");
					if (/\b4\d\d\b/.test(lastErrorMsg)) {
						http4xxErrors++;
						if (isFreehand) edits.api400Reverts++;
					}
				}

				turnLog.push({
					turn: turns,
					contextTokens: inTotal,
					inputUncached: inU,
					cacheRead: cR,
					cacheWrite: cW,
					output: out,
					reasoning: reas,
					dollars: usd,
					durationMs: durMs,
					toolCalls: calls,
					finishReason: String(msg.stopReason ?? "stop"),
				});
			} else if (entry.type === "compaction") {
				compactions++;
				if (entry.usage) {
					httpRequests++;
					const u = entry.usage;
					const inU = Number(u.input ?? 0);
					const cR = Number(u.cacheRead ?? 0);
					const cW = Number(u.cacheWrite ?? 0);
					const out = Number(u.output ?? 0);
					tokens.inputUncached += inU;
					tokens.cacheRead += cR;
					tokens.cacheWrite += cW;
					tokens.inputTotal += inU + cR + cW;
					tokens.output += out;
					tokens.reasoning += Number(u.reasoning ?? 0);
				}
			} else if (entry.type === "custom" && entry.customType === "pi-freehand-memory:edit") {
				edits.adopted++;
			} else if (
				entry.type === "custom_message" &&
				entry.customType === "pi-freehand-memory:validation-error"
			) {
				const errText = JSON.stringify(entry.details ?? entry.content ?? "");
				if (/Invalid JSON/i.test(errText)) edits.parseReverts++;
				else edits.schemaReverts++;
			}
		}
	}

	edits.attempts = edits.adopted + edits.parseReverts + edits.schemaReverts + edits.api400Reverts;

	const dollars = computeTurnDollars(model.price, {
		inputUncached: tokens.inputUncached,
		cacheRead: tokens.cacheRead,
		cacheWrite: tokens.cacheWrite,
		output: tokens.output,
	});

	let runError: string | undefined;
	const guardStopPath = join(sessionHost, "bench-guard-stop.json");
	if (existsSync(guardStopPath)) {
		try {
			const guard = JSON.parse(readFileSync(guardStopPath, "utf8")) as { reason?: string };
			runError = `bench-guard: ${guard.reason ?? "limit reached"}`;
		} catch {
			runError = "bench-guard: limit reached";
		}
	} else if (execRes.exitCode !== 0) {
		const stderrPath = join(sessionHost, "pi-stderr.log");
		const stderrTail = existsSync(stderrPath)
			? readFileSync(stderrPath, "utf8").trim().slice(-300)
			: execRes.output.slice(-300);
		runError = `pi exited ${execRes.exitCode}: ${stderrTail || lastErrorMsg || "unknown error"}`;
	} else if (lastErrorMsg && turns === 0) {
		runError = lastErrorMsg;
	}

	return {
		harness,
		turns,
		toolCalls,
		compactions,
		tokens,
		peakContextTokens,
		dollars,
		durationMs: Date.now() - startedAt,
		edits,
		httpRequests,
		http4xxErrors,
		finalAnswer,
		error: runError,
		turnLog,
	};
}
