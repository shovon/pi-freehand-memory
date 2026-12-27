import type { HarnessId, ModelPrice, ProviderId } from "./config.ts";

export interface TokenTotals {
	/** Fresh (non-cached) input tokens billed at base input rate. */
	inputUncached: number;
	/** Cached input tokens read from prompt cache. */
	cacheRead: number;
	/** Input tokens written to prompt cache (Anthropic). */
	cacheWrite: number;
	/** Total prompt/context tokens across all turns (inputUncached + cacheRead + cacheWrite). */
	inputTotal: number;
	/** Output tokens across all turns (including reasoning where vendor counts it). */
	output: number;
	/** Reasoning/thinking tokens when separately reported by the vendor. */
	reasoning: number;
}

export interface EditStats {
	attempts: number;
	adopted: number;
	parseReverts: number;
	schemaReverts: number;
	api400Reverts: number;
}

export interface TurnRecord {
	turn: number;
	contextTokens: number;
	inputUncached: number;
	cacheRead: number;
	cacheWrite: number;
	output: number;
	reasoning: number;
	dollars: number;
	durationMs: number;
	toolCalls: number;
	finishReason: string;
}

export interface RunResult {
	taskId: string;
	category: "terminal" | "desktop" | "compaction" | "hammer" | "multi-compaction";
	harness: HarnessId;
	provider: ProviderId;
	model: string;
	passed: boolean;
	verifyOutput: string;
	turns: number;
	toolCalls: number;
	compactions: number;
	tokens: TokenTotals;
	cacheHitRate: number;
	peakContextTokens: number;
	dollars: number;
	durationMs: number;
	edits: EditStats;
	httpRequests: number;
	http4xxErrors: number;
	error?: string;
	finalAnswer: string;
	turnLog: TurnRecord[];
}

export function emptyTokens(): TokenTotals {
	return {
		inputUncached: 0,
		cacheRead: 0,
		cacheWrite: 0,
		inputTotal: 0,
		output: 0,
		reasoning: 0,
	};
}

export function emptyEdits(): EditStats {
	return {
		attempts: 0,
		adopted: 0,
		parseReverts: 0,
		schemaReverts: 0,
		api400Reverts: 0,
	};
}

export function computeTurnDollars(
	price: ModelPrice,
	usage: { inputUncached: number; cacheRead: number; cacheWrite: number; output: number },
): number {
	return (
		(usage.inputUncached * price.input +
			usage.cacheRead * price.cached +
			usage.cacheWrite * price.caching +
			usage.output * price.output) /
		1_000_000
	);
}

export function renderMarkdownReport(results: RunResult[], meta: { runId: string; createdAt: string }): string {
	const lines: string[] = [];
	lines.push(`# Pi Freehand Memory Benchmark Report — ${meta.runId}`);
	lines.push("");
	lines.push(`Generated: ${meta.createdAt} | Completed cells: ${results.length}`);
	lines.push("");

	// 1. Combined summary across all models by harness
	const byHarness = new Map<HarnessId, RunResult[]>();
	for (const r of results) {
		const list = byHarness.get(r.harness) ?? [];
		list.push(r);
		byHarness.set(r.harness, list);
	}

	lines.push("## Overall Summary by Harness");
	lines.push("");
	lines.push(
		"| Harness | Score | Terminal | Desktop | Compaction | Hammer | MultiCmp | Total In | Cache Hit % | Total Out | Spend ($) | Avg Turns | Edits (ok/rev) | Compactions | Avg Time (s) |",
	);
	lines.push("| --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |");
	for (const [harness, list] of byHarness.entries()) {
		const passed = list.filter((r) => r.passed).length;
		const term = list.filter((r) => r.category === "terminal");
		const desk = list.filter((r) => r.category === "desktop");
		const cmp = list.filter((r) => r.category === "compaction");
		const ham = list.filter((r) => r.category === "hammer");
		const mc = list.filter((r) => r.category === "multi-compaction");
		const termPass = term.filter((r) => r.passed).length;
		const deskPass = desk.filter((r) => r.passed).length;
		const cmpPass = cmp.filter((r) => r.passed).length;
		const hamPass = ham.filter((r) => r.passed).length;
		const mcPass = mc.filter((r) => r.passed).length;
		const totalIn = list.reduce((a, r) => a + r.tokens.inputTotal, 0);
		const totalCache = list.reduce((a, r) => a + r.tokens.cacheRead, 0);
		const totalOut = list.reduce((a, r) => a + r.tokens.output, 0);
		const totalUsd = list.reduce((a, r) => a + r.dollars, 0);
		const avgTurns = list.reduce((a, r) => a + r.turns, 0) / list.length;
		const editsOk = list.reduce((a, r) => a + r.edits.adopted, 0);
		const editsRev = list.reduce(
			(a, r) => a + r.edits.parseReverts + r.edits.schemaReverts + r.edits.api400Reverts,
			0,
		);
		const compactions = list.reduce((a, r) => a + r.compactions, 0);
		const avgSec = list.reduce((a, r) => a + r.durationMs, 0) / list.length / 1000;
		const cachePct = totalIn > 0 ? ((totalCache / totalIn) * 100).toFixed(1) : "0.0";
		lines.push(
			`| ${harness} | ${passed}/${list.length} (${((passed / list.length) * 100).toFixed(0)}%) | ${termPass}/${term.length} | ${deskPass}/${desk.length} | ${cmpPass}/${cmp.length} | ${hamPass}/${ham.length} | ${mcPass}/${mc.length} | ${totalIn.toLocaleString("en-US")} | ${cachePct}% | ${totalOut.toLocaleString("en-US")} | $${totalUsd.toFixed(4)} | ${avgTurns.toFixed(1)} | ${editsOk}/${editsRev} | ${compactions} | ${avgSec.toFixed(1)} |`,
		);
	}

	// 2. Summary by Model & Harness
	const byModelHarness = new Map<string, RunResult[]>();
	for (const r of results) {
		const key = `${r.provider}/${r.model} | ${r.harness}`;
		const list = byModelHarness.get(key) ?? [];
		list.push(r);
		byModelHarness.set(key, list);
	}

	lines.push("");
	lines.push("## Summary by Model & Harness");
	lines.push("");
	lines.push(
		"| Model | Harness | Score | Terminal | Desktop | Compaction | Hammer | MultiCmp | Total In | Cache Hit % | Total Out | Spend ($) | Avg Turns | Edits (ok/rev) | Compactions | Avg Time (s) |",
	);
	lines.push("| --- | --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |");
	for (const [key, list] of byModelHarness.entries()) {
		const [model, harness] = key.split(" | ");
		const passed = list.filter((r) => r.passed).length;
		const term = list.filter((r) => r.category === "terminal");
		const desk = list.filter((r) => r.category === "desktop");
		const cmp = list.filter((r) => r.category === "compaction");
		const ham = list.filter((r) => r.category === "hammer");
		const mc = list.filter((r) => r.category === "multi-compaction");
		const termUsd = term.reduce((a, r) => a + r.dollars, 0);
		const deskUsd = desk.reduce((a, r) => a + r.dollars, 0);
		const cmpUsd = cmp.reduce((a, r) => a + r.dollars, 0);
		const hamUsd = ham.reduce((a, r) => a + r.dollars, 0);
		const mcUsd = mc.reduce((a, r) => a + r.dollars, 0);
		const totalIn = list.reduce((a, r) => a + r.tokens.inputTotal, 0);
		const totalCache = list.reduce((a, r) => a + r.tokens.cacheRead, 0);
		const totalOut = list.reduce((a, r) => a + r.tokens.output, 0);
		const totalUsd = list.reduce((a, r) => a + r.dollars, 0);
		const avgTurns = list.reduce((a, r) => a + r.turns, 0) / list.length;
		const editsOk = list.reduce((a, r) => a + r.edits.adopted, 0);
		const editsRev = list.reduce(
			(a, r) => a + r.edits.parseReverts + r.edits.schemaReverts + r.edits.api400Reverts,
			0,
		);
		const compactions = list.reduce((a, r) => a + r.compactions, 0);
		const avgSec = list.reduce((a, r) => a + r.durationMs, 0) / list.length / 1000;
		const cachePct = totalIn > 0 ? ((totalCache / totalIn) * 100).toFixed(1) : "0.0";
		lines.push(
			`| ${model} | ${harness} | ${passed}/${list.length} (${((passed / list.length) * 100).toFixed(0)}%) | ${term.filter((r) => r.passed).length}/${term.length} ($${termUsd.toFixed(3)}) | ${desk.filter((r) => r.passed).length}/${desk.length} ($${deskUsd.toFixed(3)}) | ${cmp.filter((r) => r.passed).length}/${cmp.length} ($${cmpUsd.toFixed(3)}) | ${ham.filter((r) => r.passed).length}/${ham.length} ($${hamUsd.toFixed(3)}) | ${mc.filter((r) => r.passed).length}/${mc.length} ($${mcUsd.toFixed(3)}) | ${totalIn.toLocaleString("en-US")} | ${cachePct}% | ${totalOut.toLocaleString("en-US")} | $${totalUsd.toFixed(4)} | ${avgTurns.toFixed(1)} | ${editsOk}/${editsRev} | ${compactions} | ${avgSec.toFixed(1)} |`,
		);
	}

	// 3. Per-task breakdown
	lines.push("");
	lines.push("## Per-Task Breakdown");
	lines.push("");
	lines.push(
		"| Task | Cat | Model | Harness | Pass | Turns | In (Cached%) | Out | Peak Ctx | Spend ($) | Edits (ok/parse/schema/400) | Cmp | Sec | Error |",
	);
	lines.push("| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- |");
	for (const r of results) {
		const cachePct =
			r.tokens.inputTotal > 0 ? `${((r.tokens.cacheRead / r.tokens.inputTotal) * 100).toFixed(0)}%` : "0%";
		const editsStr = `${r.edits.adopted}/${r.edits.parseReverts}/${r.edits.schemaReverts}/${r.edits.api400Reverts}`;
		const err = r.error ? r.error.replaceAll("\n", " ").slice(0, 80) : "";
		lines.push(
			`| ${r.taskId} | ${r.category} | ${r.provider}/${r.model} | ${r.harness} | ${r.passed ? "PASS" : "FAIL"} | ${r.turns} | ${r.tokens.inputTotal.toLocaleString("en-US")} (${cachePct}) | ${r.tokens.output.toLocaleString("en-US")} | ${r.peakContextTokens.toLocaleString("en-US")} | $${r.dollars.toFixed(4)} | ${editsStr} | ${r.compactions} | ${(r.durationMs / 1000).toFixed(1)} | ${err} |`,
		);
	}
	lines.push("");
	return lines.join("\n");
}
