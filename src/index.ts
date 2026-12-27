import type {
	ContextEditEntryDraft,
	ExtensionAPI,
	ExtensionCommandContext,
	ExtensionContext,
	SessionBoundaryDraft,
} from "@earendil-works/pi-coding-agent";
import { formatFooterStatus, type FreehandController, registerFreehandCommand } from "./commands.ts";
import { applyDraftsToProjectedMessages, validateAndDiffTranscript } from "./diff.ts";
import { computeSessionUsageStats, formatMeterLine } from "./meter.ts";
import { cleanupEphemeralDir, readFileWithHash, resolveSidecarPaths, writeFileAtomic } from "./paths.ts";
import { buildFreehandPromptSection } from "./prompt.ts";
import { estimateProjectionTokens, serializeProjection } from "./serializer.ts";
import type {
	FreehandEditAuditData,
	OverflowPolicy,
	SidecarPaths,
	TranscriptSnapshot,
} from "./types.ts";
import {
	FREEHAND_EDIT_CUSTOM_TYPE,
	FREEHAND_VALIDATION_ERROR_CUSTOM_TYPE,
} from "./types.ts";

interface PendingEditBatch {
	drafts: ContextEditEntryDraft[];
	audit: FreehandEditAuditData;
}

interface RuntimeState {
	disabled: boolean;
	overflow: OverflowPolicy;
	paths: SidecarPaths | null;
	snapshot: TranscriptSnapshot | null;
	sessionStartMs: number;
	expectedToolCalls: number;
	completedToolCalls: number;
	meterInjectedThisTurn: boolean;
	pendingExternalEdit: PendingEditBatch | null;
	warnedCompactionSetting: boolean;
}

function resolveOverflowFlag(raw: boolean | string | undefined): OverflowPolicy {
	return raw === "fallback" ? "fallback" : "strict";
}

function buildValidationErrorMessage(errors: string[], transcriptPath: string): string {
	return [
		`[freehand] Validation failed for your edit to ${transcriptPath}.`,
		"Your edit was rejected and transcript.json was restored from transcript.last_good.json.",
		"",
		"Errors:",
		...errors.map((e) => `- ${e}`),
		"",
		"Fix the issue(s) above if you still want to edit transcript.json.",
	].join("\n");
}

export default function piFreehandExtension(pi: ExtensionAPI): void {
	pi.registerFlag("freehand-overflow", {
		description: 'Overflow recovery policy: "strict" (default) or "fallback"',
		type: "string",
		default: "strict",
	});

	pi.registerFlag("freehand-off", {
		description: "Disable pi-freehand-memory hooks for this run",
		type: "boolean",
		default: false,
	});

	const state: RuntimeState = {
		disabled: false,
		overflow: "strict",
		paths: null,
		snapshot: null,
		sessionStartMs: Date.now(),
		expectedToolCalls: 0,
		completedToolCalls: 0,
		meterInjectedThisTurn: false,
		pendingExternalEdit: null,
		warnedCompactionSetting: false,
	};

	const refreshFooter = (ctx: ExtensionContext) => {
		if (!ctx.hasUI || state.disabled) return;
		const pendingCount = state.pendingExternalEdit?.drafts.length ?? 0;
		ctx.ui.setStatus("freehand", formatFooterStatus(ctx, pendingCount));
	};

	const materializeTranscript = (ctx: ExtensionContext, force: boolean): TranscriptSnapshot | null => {
		if (!state.paths) return null;
		const projection = ctx.sessionManager.buildSessionProjection();
		const contextWindow = ctx.getContextUsage()?.contextWindow ?? ctx.model?.contextWindow ?? 0;
		const nextSnapshot = serializeProjection(projection, {
			sessionId: ctx.sessionManager.getSessionId(),
			contextWindow,
		});

		const unchanged =
			!force &&
			state.snapshot !== null &&
			state.snapshot.projectionSignature === nextSnapshot.projectionSignature;

		if (unchanged) {
			return state.snapshot;
		}

		writeFileAtomic(state.paths.transcriptPath, nextSnapshot.serialized);
		writeFileAtomic(state.paths.lastGoodPath, nextSnapshot.serialized);
		state.snapshot = nextSnapshot;
		return nextSnapshot;
	};

	const detectExternalIdleEdit = (ctx: ExtensionContext): void => {
		if (!state.paths || !state.snapshot || state.pendingExternalEdit) return;
		const disk = readFileWithHash(state.paths.transcriptPath);
		if (!disk.exists || disk.hash === state.snapshot.fileHash) return;

		const outcome = validateAndDiffTranscript(disk.content, state.snapshot);
		if (!outcome.ok) {
			writeFileAtomic(state.paths.transcriptPath, state.snapshot.serialized);
			if (ctx.hasUI) {
				ctx.ui.notify(
					`Freehand: reverted invalid external edit to transcript.json (${outcome.errors[0] ?? "validation error"}).`,
					"warning",
				);
			}
			return;
		}

		if (!outcome.changed) {
			// Whitespace/metadata-only change; refresh stored hash to avoid re-parsing.
			state.snapshot = { ...state.snapshot, fileHash: disk.hash };
			return;
		}

		state.pendingExternalEdit = {
			drafts: outcome.drafts,
			audit: {
				timestamp: new Date().toISOString(),
				source: "external",
				omittedIds: outcome.omittedIds,
				editedIds: outcome.editedIds,
				estimatedTokensBefore: outcome.estimatedTokensBefore,
				estimatedTokensAfter: outcome.estimatedTokensAfter,
			},
		};
		writeFileAtomic(state.paths.lastGoodPath, disk.content);
		if (ctx.hasUI) {
			ctx.ui.notify(
				`Freehand: staged external edit (${outcome.omittedIds.length} omitted, ${outcome.editedIds.length} edited).`,
				"info",
			);
		}
		refreshFooter(ctx);
	};

	const controller: FreehandController = {
		getOverflowPolicy: () => state.overflow,
		getPaths: () => state.paths,
		getSnapshot: () => state.snapshot,
		getSessionStartMs: () => state.sessionStartMs,
		forceSync(ctx: ExtensionContext) {
			state.pendingExternalEdit = null;
			const snap = materializeTranscript(ctx, true);
			refreshFooter(ctx);
			return snap;
		},
		queueUndo(undo, ctx: ExtensionCommandContext) {
			const before = estimateProjectionTokens(ctx.sessionManager.buildSessionProjection());
			state.pendingExternalEdit = {
				drafts: undo.drafts,
				audit: {
					timestamp: new Date().toISOString(),
					source: "undo",
					omittedIds: [],
					editedIds: undo.targetIds,
					estimatedTokensBefore: before,
					estimatedTokensAfter: before,
				},
			};
			refreshFooter(ctx);
		},
		refreshFooter,
	};

	registerFreehandCommand(pi, controller);

	pi.on("session_start", (_event, ctx) => {
		state.disabled = pi.getFlag("freehand-off") === true;
		if (state.disabled) {
			if (ctx.hasUI) ctx.ui.setStatus("freehand", undefined);
			return;
		}

		state.sessionStartMs = Date.now();
		state.expectedToolCalls = 0;
		state.completedToolCalls = 0;
		state.meterInjectedThisTurn = false;
		state.pendingExternalEdit = null;
		state.snapshot = null;
		state.warnedCompactionSetting = false;
		state.overflow = resolveOverflowFlag(pi.getFlag("freehand-overflow"));

		state.paths = resolveSidecarPaths(
			ctx.sessionManager.getSessionDir(),
			ctx.sessionManager.getSessionId(),
			ctx.sessionManager.getSessionFile() !== undefined,
		);

		materializeTranscript(ctx, true);
		refreshFooter(ctx);
	});

	pi.on("before_agent_start", (event, ctx) => {
		if (state.disabled || !state.paths) return;

		// Check if the user edited transcript.json while idle (before turn_start runs).
		detectExternalIdleEdit(ctx);

		// Inject a 100% static prompt section so Pi diffs/caches it cleanly once.
		event.systemPromptOptions.sections["freehand"] = buildFreehandPromptSection(state.paths.transcriptPath);
	});

	pi.on("turn_start", (_event, ctx) => {
		if (state.disabled || !state.paths) return;

		state.expectedToolCalls = 0;
		state.completedToolCalls = 0;
		state.meterInjectedThisTurn = false;

		// If an idle external edit / undo is staged, preserve it until turn_end commits it.
		if (!state.pendingExternalEdit) {
			// Also guard against an external edit made right before turn_start (e.g., via ! user_bash).
			detectExternalIdleEdit(ctx);
		}
		if (!state.pendingExternalEdit) {
			materializeTranscript(ctx, false);
		}
		refreshFooter(ctx);
	});

	pi.on("context", (event, ctx) => {
		if (state.disabled || !state.pendingExternalEdit) {
			// Return undefined on all normal turns so Pi keeps its exact cached prefix untouched.
			return;
		}
		const projection = ctx.sessionManager.buildSessionProjection();
		const patched = applyDraftsToProjectedMessages(projection.entries, state.pendingExternalEdit.drafts);

		// Preserve any trailing messages that are in event.messages but not yet in projection
		// (defensive guard; Pi normally persists user messages before invoking context).
		const projNonSystemCount = projection.messages.filter((m) => (m as { role?: string }).role !== "system").length;
		if (event.messages.length > projNonSystemCount) {
			patched.push(...event.messages.slice(projNonSystemCount));
		}

		return { messages: patched };
	});

	pi.on("message_end", (event) => {
		if (state.disabled) return;
		if (event.message.role === "assistant") {
			const content = event.message.content ?? [];
			state.expectedToolCalls = content.filter((b) => b.type === "toolCall").length;
			state.completedToolCalls = 0;
			state.meterInjectedThisTurn = false;
		}
	});

	pi.on("tool_result", (event, ctx) => {
		if (state.disabled || !state.paths) return;
		// Skip nested tool calls (e.g., codemode sub-calls) which never enter the main transcript.
		if (event.parentToolCallId !== undefined) return;

		state.completedToolCalls++;
		const isFinalInBatch = state.expectedToolCalls <= 1 || state.completedToolCalls >= state.expectedToolCalls;
		if (state.meterInjectedThisTurn || !isFinalInBatch) return;

		state.meterInjectedThisTurn = true;

		const usage = ctx.getContextUsage();
		const projection = ctx.sessionManager.buildSessionProjection();
		const contextWindow = usage?.contextWindow ?? ctx.model?.contextWindow ?? 0;
		const isEstimatedContext = usage?.tokens == null;
		const contextTokens = usage?.tokens ?? estimateProjectionTokens(projection);

		const stats = computeSessionUsageStats(
			ctx.sessionManager.getEntries(),
			ctx.sessionManager.getBranch(),
			state.sessionStartMs,
		);

		const ctxPercent = contextWindow > 0 ? (contextTokens / contextWindow) * 100 : null;
		const heaviestEntries =
			ctxPercent !== null && ctxPercent >= 85 && state.snapshot
				? [...state.snapshot.file.entries]
						.filter((e) => e.estTokens > 0)
						.sort((a, b) => b.estTokens - a.estTokens)
						.slice(0, 3)
						.map((e) => ({ id: e.id, estTokens: e.estTokens }))
				: undefined;

		const meterLine = formatMeterLine({
			stats,
			contextTokens,
			contextWindow,
			isEstimatedContext,
			transcriptPath: state.paths.transcriptPath,
			heaviestEntries,
		});

		return {
			content: [...event.content, { type: "text", text: `\n\n${meterLine}` }],
			...(event.structuredContent !== undefined ? { structuredContent: event.structuredContent } : {}),
		};
	});

	pi.on("turn_end", (event, ctx) => {
		if (state.disabled || !state.paths) return;

		const additions: SessionBoundaryDraft[] = [];

		// 1. Commit any staged idle external edit or /freehand undo batch first.
		if (state.pendingExternalEdit) {
			const batch = state.pendingExternalEdit;
			state.pendingExternalEdit = null;
			additions.push(...batch.drafts, {
				type: "custom",
				customType: FREEHAND_EDIT_CUSTOM_TYPE,
				data: batch.audit,
			});
			// Force re-materialization on the next turn_start so transcript.json matches the new branch.
			state.snapshot = null;
		}

		// 2. Check if the model edited transcript.json during this turn's tool execution.
		if (
			state.snapshot !== null &&
			event.outcome === "completed" &&
			event.toolResults.length > 0
		) {
			const disk = readFileWithHash(state.paths.transcriptPath);
			if (disk.exists && disk.hash !== state.snapshot.fileHash) {
				const outcome = validateAndDiffTranscript(disk.content, state.snapshot);
				if (!outcome.ok) {
					writeFileAtomic(state.paths.transcriptPath, state.snapshot.serialized);
					additions.push({
						type: "custom_message",
						customType: FREEHAND_VALIDATION_ERROR_CUSTOM_TYPE,
						content: buildValidationErrorMessage(outcome.errors, state.paths.transcriptPath),
						display: false,
						details: { errors: outcome.errors },
					});
					if (ctx.hasUI) {
						ctx.ui.notify(
							`Freehand: rejected invalid transcript.json edit (${outcome.errors.length} error${outcome.errors.length === 1 ? "" : "s"}), restored last_good.`,
							"warning",
						);
					}
				} else if (outcome.changed) {
					const audit: FreehandEditAuditData = {
						timestamp: new Date().toISOString(),
						source: "model",
						omittedIds: outcome.omittedIds,
						editedIds: outcome.editedIds,
						estimatedTokensBefore: outcome.estimatedTokensBefore,
						estimatedTokensAfter: outcome.estimatedTokensAfter,
					};
					additions.push(...outcome.drafts, {
						type: "custom",
						customType: FREEHAND_EDIT_CUSTOM_TYPE,
						data: audit,
					});
					writeFileAtomic(state.paths.lastGoodPath, disk.content);
					state.snapshot = null;

					if (ctx.hasUI) {
						ctx.ui.notify(
							`Freehand: applied edit (${outcome.omittedIds.length} omitted, ${outcome.editedIds.length} edited; ~${outcome.estimatedTokensBefore.toLocaleString("en-US")} -> ~${outcome.estimatedTokensAfter.toLocaleString("en-US")} est. tokens).`,
							"info",
						);
					}
				} else {
					state.snapshot = { ...state.snapshot, fileHash: disk.hash };
				}
			}
		}

		refreshFooter(ctx);

		if (additions.length === 0) return;
		return {
			entries: [...event.entries, ...additions],
		};
	});

	pi.on("agent_settled", (_event, ctx) => {
		if (state.disabled || !state.paths) return;
		if (!state.pendingExternalEdit) {
			materializeTranscript(ctx, false);
		}
		refreshFooter(ctx);
	});

	pi.on("session_before_compact", (event, ctx) => {
		if (state.disabled) return;

		if (event.reason === "threshold") {
			if (!state.warnedCompactionSetting && pi.getSettings().compaction?.enabled !== false) {
				state.warnedCompactionSetting = true;
				if (ctx.hasUI) {
					ctx.ui.notify(
						'Freehand: blocked automatic threshold compaction. Tip: set "compaction": { "enabled": false } in settings.json.',
						"info",
					);
				}
			}
			return { cancel: true };
		}

		if (event.reason === "overflow") {
			if (state.overflow === "strict") {
				if (ctx.hasUI) {
					ctx.ui.notify(
						"Freehand: context overflow reached under strict policy. Prune transcript.json or run /compact manually.",
						"warning",
					);
				}
				return { cancel: true };
			}
			// Fallback policy: allow Pi's emergency compaction to recover.
			return;
		}

		// Manual /compact stays available as an explicit user escape hatch.
		return;
	});

	pi.on("session_compact", (_event, ctx) => {
		if (state.disabled || !state.paths) return;
		state.pendingExternalEdit = null;
		materializeTranscript(ctx, true);
		refreshFooter(ctx);
	});

	pi.on("session_tree", (_event, ctx) => {
		if (state.disabled || !state.paths) return;
		state.pendingExternalEdit = null;
		materializeTranscript(ctx, true);
		refreshFooter(ctx);
	});

	pi.on("session_shutdown", () => {
		if (state.paths) {
			cleanupEphemeralDir(state.paths);
		}
		state.paths = null;
		state.snapshot = null;
		state.pendingExternalEdit = null;
	});
}
