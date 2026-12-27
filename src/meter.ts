import type { AssistantMessage, ToolResultMessage, Usage } from "@earendil-works/pi-ai";
import type { SessionEntry } from "@earendil-works/pi-coding-agent";

export interface SessionUsageStats {
	turns: number;
	input: number;
	output: number;
	cacheRead: number;
	cacheWrite: number;
	totalInput: number;
	cacheHitPercent: number | null;
	costTotal: number;
	elapsedMs: number;
}

export interface MeterFormatOptions {
	stats: SessionUsageStats;
	contextTokens: number;
	contextWindow: number;
	isEstimatedContext: boolean;
	transcriptPath: string;
	/**
	 * Optional emergency-fallback hint: top heaviest entries in transcript.json.
	 * Only rendered when context pressure reaches CRITICAL (>= 85%) so normal turns stay minimal.
	 */
	heaviestEntries?: ReadonlyArray<{ id: string; estTokens: number }>;
}

function addUsage(
	acc: { input: number; output: number; cacheRead: number; cacheWrite: number; costTotal: number },
	usage: Usage | undefined,
): void {
	if (!usage) return;
	acc.input += usage.input ?? 0;
	// Per Pi docs/message-types.md, `reasoning` is already included in `output`; do not double-count.
	acc.output += usage.output ?? 0;
	acc.cacheRead += usage.cacheRead ?? 0;
	acc.cacheWrite += usage.cacheWrite ?? 0;
	acc.costTotal += usage.cost?.total ?? 0;
}

export function computeSessionUsageStats(
	allEntries: readonly SessionEntry[],
	branchEntries: readonly SessionEntry[],
	sessionStartMs: number,
	nowMs: number = Date.now(),
): SessionUsageStats {
	const totals = {
		input: 0,
		output: 0,
		cacheRead: 0,
		cacheWrite: 0,
		costTotal: 0,
	};

	let earliestMs = sessionStartMs;

	for (const entry of allEntries) {
		const ts = Date.parse(entry.timestamp);
		if (Number.isFinite(ts) && ts < earliestMs) {
			earliestMs = ts;
		}
		if (entry.type === "message") {
			const role = (entry.message as { role?: string }).role;
			if (role === "assistant") {
				addUsage(totals, (entry.message as AssistantMessage).usage);
			} else if (role === "toolResult") {
				addUsage(totals, (entry.message as ToolResultMessage).usage);
			}
		} else if (entry.type === "usage") {
			addUsage(totals, entry.usage);
		} else if (entry.type === "compaction" || entry.type === "branch_summary") {
			addUsage(totals, entry.usage);
		}
	}

	let turns = 0;
	for (const entry of branchEntries) {
		if (entry.type === "message" && (entry.message as { role?: string }).role === "assistant") {
			turns++;
		}
	}

	const totalInput = totals.input + totals.cacheRead + totals.cacheWrite;
	const cacheHitPercent = totalInput > 0 ? (totals.cacheRead / totalInput) * 100 : null;
	const elapsedMs = Math.max(0, nowMs - earliestMs);

	return {
		turns,
		input: totals.input,
		output: totals.output,
		cacheRead: totals.cacheRead,
		cacheWrite: totals.cacheWrite,
		totalInput,
		cacheHitPercent,
		costTotal: totals.costTotal,
		elapsedMs,
	};
}

export function formatElapsed(ms: number): string {
	const totalSeconds = Math.max(0, Math.floor(ms / 1000));
	if (totalSeconds < 60) {
		return `${totalSeconds}s`;
	}
	if (totalSeconds < 3600) {
		return `${(ms / 60000).toFixed(1)} min`;
	}
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	return `${hours}h ${minutes}m`;
}

export function formatCompactTokens(tokens: number): string {
	if (tokens >= 1_000_000) {
		const v = tokens / 1_000_000;
		return `${Number.isInteger(v) ? v.toString() : v.toFixed(1)}M`;
	}
	if (tokens >= 1_000) {
		const v = tokens / 1_000;
		return `${v >= 100 ? Math.round(v).toString() : v.toFixed(1)}k`;
	}
	return String(tokens);
}

export function getPressureWarning(percent: number | null): string | undefined {
	if (percent === null || !Number.isFinite(percent)) return undefined;
	if (percent >= 95) return "IMMINENT OVERFLOW — prune transcript.json immediately";
	if (percent >= 85) return "CRITICAL CONTEXT — prune transcript.json now";
	if (percent >= 70) return "HIGH CONTEXT — consider pruning transcript.json";
	return undefined;
}

export function formatMeterLine(options: MeterFormatOptions): string {
	const { stats, contextTokens, contextWindow, isEstimatedContext, transcriptPath } = options;

	const ctxPrefix = isEstimatedContext ? "~" : "";
	const ctxPercent = contextWindow > 0 ? (contextTokens / contextWindow) * 100 : null;
	const ctxPercentStr = ctxPercent !== null ? ` (${ctxPercent.toFixed(1)}%)` : "";
	const ctxWindowStr = contextWindow > 0 ? ` / ${contextWindow.toLocaleString("en-US")}` : "";

	const cachedPart =
		stats.cacheHitPercent !== null
			? ` (cached ${stats.cacheRead.toLocaleString("en-US")}, ${stats.cacheHitPercent.toFixed(1)}%)`
			: "";

	const parts = [
		`[freehand] turn ${stats.turns}`,
		`context ${ctxPrefix}${contextTokens.toLocaleString("en-US")}${ctxWindowStr}${ctxPercentStr}`,
		`session in ${stats.totalInput.toLocaleString("en-US")}${cachedPart} out ${stats.output.toLocaleString("en-US")}`,
		`$${stats.costTotal.toFixed(2)}`,
		formatElapsed(stats.elapsedMs),
		`transcript: ${transcriptPath}`,
	];

	const warning = getPressureWarning(ctxPercent);
	if (warning) {
		parts.push(warning);
	}

	if (
		ctxPercent !== null &&
		ctxPercent >= 85 &&
		options.heaviestEntries &&
		options.heaviestEntries.length > 0
	) {
		const top = options.heaviestEntries
			.slice(0, 3)
			.map((e) => `${e.id}(${formatCompactTokens(e.estTokens)})`)
			.join(", ");
		parts.push(`heaviest: ${top}`);
	}

	return parts.join(" | ");
}
