import type {
	ContextEditEntry,
	ExtensionAPI,
	ExtensionCommandContext,
	ExtensionContext,
	SessionEntry,
} from "@earendil-works/pi-coding-agent";
import { buildUndoDraftsFromBranch } from "./diff.ts";
import { computeSessionUsageStats, formatCompactTokens } from "./meter.ts";
import { estimateAgentMessageTokens, estimateProjectionTokens } from "./serializer.ts";
import type {
	FreehandEditAuditData,
	OverflowPolicy,
	SidecarPaths,
	TranscriptSnapshot,
} from "./types.ts";
import { FREEHAND_EDIT_CUSTOM_TYPE } from "./types.ts";

export interface FreehandController {
	getOverflowPolicy(): OverflowPolicy;
	getPaths(): SidecarPaths | null;
	getSnapshot(): TranscriptSnapshot | null;
	getSessionStartMs(): number;
	forceSync(ctx: ExtensionContext): TranscriptSnapshot | null;
	queueUndo(
		drafts: ReturnType<typeof buildUndoDraftsFromBranch> & { found: true },
		ctx: ExtensionCommandContext,
	): void;
	refreshFooter(ctx: ExtensionContext): void;
}

export interface ActiveEditSummary {
	totalActiveEdits: number;
	omittedCount: number;
	editedCount: number;
	rawTokens: number;
	projectedTokens: number;
	savedTokens: number;
}

export function summarizeActiveEdits(ctx: ExtensionContext): ActiveEditSummary {
	const contextEntries = ctx.sessionManager.buildContextEntries();
	const projection = ctx.sessionManager.buildSessionProjection();

	const latestByTarget = new Map<string, ContextEditEntry>();
	for (const entry of contextEntries) {
		if (entry.type === "context_edit") {
			latestByTarget.set(entry.targetId, entry);
		}
	}

	let omittedCount = 0;
	let editedCount = 0;
	for (const edit of latestByTarget.values()) {
		if (edit.replacement === null) omittedCount++;
		else editedCount++;
	}

	let rawTokens = 0;
	for (const entry of contextEntries) {
		if (entry.type === "message") {
			if ((entry.message as { role?: string }).role === "system") continue;
			rawTokens += estimateAgentMessageTokens(entry.message);
		} else if (entry.type === "custom_message") {
			const content = entry.content;
			if (typeof content === "string") rawTokens += Math.ceil(content.length / 4);
			else if (Array.isArray(content)) {
				for (const block of content) {
					if (block.type === "text") rawTokens += Math.ceil(block.text.length / 4);
					else rawTokens += 1200;
				}
			}
		}
	}

	const projectedTokens = estimateProjectionTokens(projection);
	const savedTokens = Math.max(0, rawTokens - projectedTokens);

	return {
		totalActiveEdits: latestByTarget.size,
		omittedCount,
		editedCount,
		rawTokens,
		projectedTokens,
		savedTokens,
	};
}

export function formatFooterStatus(ctx: ExtensionContext, pendingCount: number): string {
	const summary = summarizeActiveEdits(ctx);
	const usage = ctx.getContextUsage();
	const contextWindow = usage?.contextWindow ?? ctx.model?.contextWindow ?? 0;
	const tokens = usage?.tokens ?? summary.projectedTokens;
	const prefix = usage?.tokens == null ? "~" : "";

	const tokenPart =
		contextWindow > 0
			? `${prefix}${formatCompactTokens(tokens)}/${formatCompactTokens(contextWindow)} (${((tokens / contextWindow) * 100).toFixed(1)}%)`
			: `${prefix}${formatCompactTokens(tokens)}`;

	const parts = [`freehand: ${tokenPart}`];
	if (summary.totalActiveEdits > 0) {
		parts.push(`${summary.totalActiveEdits} edit${summary.totalActiveEdits === 1 ? "" : "s"}`);
	}
	if (pendingCount > 0) {
		parts.push(`${pendingCount} pending`);
	}
	return parts.join(" · ");
}

export function getLatestAuditEntries(branchEntries: readonly SessionEntry[]): FreehandEditAuditData[] {
	const audits: FreehandEditAuditData[] = [];
	for (const entry of branchEntries) {
		if (entry.type === "custom" && entry.customType === FREEHAND_EDIT_CUSTOM_TYPE && entry.data) {
			audits.push(entry.data as FreehandEditAuditData);
		}
	}
	return audits;
}

export function registerFreehandCommand(pi: ExtensionAPI, controller: FreehandController): void {
	pi.registerCommand("freehand", {
		description: "Manage pi-freehand-memory self-managed context (status | path | sync | diff | undo)",
		getArgumentCompletions(prefix) {
			const trimmed = prefix.trimStart();
			const subcommands = [
				{ value: "status", label: "status", description: "Show transcript path, context stats, and active edits" },
				{ value: "path", label: "path", description: "Print the absolute path to transcript.json" },
				{ value: "sync", label: "sync", description: "Force re-materialize transcript.json from current branch" },
				{ value: "diff", label: "diff", description: "Summarize active context edits on current branch" },
				{ value: "undo", label: "undo", description: "Restore entries modified in the last freehand edit batch" },
			];
			return subcommands.filter((item) => item.value.startsWith(trimmed));
		},
		async handler(args, ctx) {
			const tokens = args.trim().split(/\s+/).filter(Boolean);
			const sub = (tokens[0] ?? "status").toLowerCase();

			const emit = (message: string, level: "info" | "warning" | "error" = "info") => {
				if (ctx.hasUI) {
					ctx.ui.notify(message, level);
				}
			};

			if (sub === "path") {
				const paths = controller.getPaths();
				emit(paths ? `transcript.json: ${paths.transcriptPath}` : "No active freehand transcript path.");
				return;
			}

			if (sub === "sync") {
				const snap = controller.forceSync(ctx);
				if (snap) {
					emit(
						`Synced transcript.json (${snap.file.stats.entryCount} entries, ~${snap.file.stats.estimatedTokens.toLocaleString("en-US")} tokens).`,
					);
				} else {
					emit("Unable to sync transcript.json (no active session).", "warning");
				}
				return;
			}

			if (sub === "diff") {
				const summary = summarizeActiveEdits(ctx);
				const audits = getLatestAuditEntries(ctx.sessionManager.getBranch());
				if (summary.totalActiveEdits === 0) {
					emit("No active context edits on the current branch.");
					return;
				}
				const lines = [
					`Active edits on branch: ${summary.totalActiveEdits} (${summary.omittedCount} omitted, ${summary.editedCount} edited)`,
					`Estimated tokens: ~${summary.rawTokens.toLocaleString("en-US")} raw -> ~${summary.projectedTokens.toLocaleString("en-US")} projected (saved ~${summary.savedTokens.toLocaleString("en-US")})`,
					`Edit batches recorded on branch: ${audits.length}`,
				];
				emit(lines.join("\n"));
				return;
			}

			if (sub === "undo") {
				const undo = buildUndoDraftsFromBranch(ctx.sessionManager.getBranch());
				if (!undo.found) {
					emit("No freehand edit batch found on the current branch to undo.", "warning");
					return;
				}
				controller.queueUndo(undo, ctx);
				emit(
					`Queued undo for ${undo.targetIds.length} entr${undo.targetIds.length === 1 ? "y" : "ies"}. Applied immediately on the next request and persisted at turn end.`,
				);
				return;
			}

			if (sub === "status") {
				const paths = controller.getPaths();
				const summary = summarizeActiveEdits(ctx);
				const usage = ctx.getContextUsage();
				const stats = computeSessionUsageStats(
					ctx.sessionManager.getEntries(),
					ctx.sessionManager.getBranch(),
					controller.getSessionStartMs(),
				);
				const contextWindow = usage?.contextWindow ?? ctx.model?.contextWindow ?? 0;
				const contextTokens = usage?.tokens ?? summary.projectedTokens;
				const isEst = usage?.tokens == null;
				const cacheStr =
					stats.cacheHitPercent !== null
						? `${stats.cacheHitPercent.toFixed(1)}% (${stats.cacheRead.toLocaleString("en-US")} / ${stats.totalInput.toLocaleString("en-US")})`
						: "n/a";

				const lines = [
					`pi-freehand-memory status`,
					`  overflow policy: ${controller.getOverflowPolicy()}`,
					`  transcript: ${paths?.transcriptPath ?? "(none)"}`,
					`  context: ${isEst ? "~" : ""}${contextTokens.toLocaleString("en-US")}${contextWindow > 0 ? ` / ${contextWindow.toLocaleString("en-US")}` : ""} tokens`,
					`  active edits: ${summary.totalActiveEdits} (${summary.omittedCount} omitted, ${summary.editedCount} edited, ~${summary.savedTokens.toLocaleString("en-US")} tokens saved)`,
					`  cache hit rate: ${cacheStr} | session cost: $${stats.costTotal.toFixed(2)}`,
				];
				emit(lines.join("\n"));
				return;
			}

			emit(`Unknown subcommand "${sub}". Use: status | path | sync | diff | undo`, "warning");
		},
	});
}
