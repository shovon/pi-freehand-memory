import { readFileSync } from "node:fs";
import type { AgentMessage } from "@earendil-works/pi-agent-core";
import type { AssistantMessage, ImageContent, TextContent, ToolCall, ToolResultMessage, UserMessage } from "@earendil-works/pi-ai";
import type {
	ContextEditableContent,
	ContextEditEntry,
	ContextEditEntryDraft,
	SessionEntry,
} from "@earendil-works/pi-coding-agent";
import { estimateContentTokens } from "./serializer.ts";
import type {
	DiffOutcome,
	EditableContentBlock,
	FreehandEditAuditData,
	SnapshotRecord,
	TranscriptSnapshot,
	ValidatedEntry,
} from "./types.ts";
import { FREEHAND_EDIT_CUSTOM_TYPE } from "./types.ts";
import { deepEqualJson, type ValidateOptions, validateTranscriptJson } from "./validator.ts";

function rehydrateUserOrToolContent(
	role: "user" | "custom" | "toolResult",
	content: string | EditableContentBlock[],
	snapshot: TranscriptSnapshot,
): ContextEditableContent {
	if (typeof content === "string") {
		if (role === "toolResult") {
			return [{ type: "text", text: content }];
		}
		return content;
	}
	const blocks: (TextContent | ImageContent)[] = [];
	for (const block of content) {
		if (block.type === "text") {
			blocks.push({ type: "text", text: block.text });
		} else if (block.type === "image_ref") {
			const original = snapshot.imagesByRef.get(block.ref);
			if (original) {
				blocks.push({ ...original });
			}
		} else if (block.type === "image_file") {
			const buf = readFileSync(block.path);
			blocks.push({
				type: "image",
				data: buf.toString("base64"),
				mimeType: block.mimeType ?? "image/png",
			});
		} else if (block.type === "image") {
			blocks.push({
				type: "image",
				data: block.data,
				mimeType: block.mimeType,
			});
		}
	}
	return blocks;
}

function rehydrateAssistantContent(
	record: SnapshotRecord,
	content: string | EditableContentBlock[],
): AssistantMessage["content"] {
	const list = typeof content === "string" ? [{ type: "text" as const, text: content }] : content;
	const blocks: AssistantMessage["content"] = [];
	for (const block of list) {
		if (block.type === "text") {
			blocks.push({ type: "text", text: block.text });
		} else if (block.type === "toolCall") {
			const original = record.toolCallsById.get(block.id);
			const rebuilt: ToolCall = {
				type: "toolCall",
				id: block.id,
				name: block.name,
				arguments: block.arguments as ToolCall["arguments"],
				...(original?.thoughtSignature !== undefined ? { thoughtSignature: original.thoughtSignature } : {}),
				...(original?.namespace !== undefined ? { namespace: original.namespace } : {}),
			};
			blocks.push(rebuilt);
		}
	}
	return blocks;
}

function isEntryContentUnchanged(entry: ValidatedEntry): boolean {
	return deepEqualJson(entry.content, entry.record.entry.content);
}

export function validateAndDiffTranscript(
	rawJson: string,
	snapshot: TranscriptSnapshot,
	options: ValidateOptions = {},
): DiffOutcome {
	const validation = validateTranscriptJson(rawJson, snapshot, options);
	if (!validation.ok) {
		return validation;
	}

	const keptById = new Map<string, ValidatedEntry>();
	for (const entry of validation.validated.entries) {
		keptById.set(entry.id, entry);
	}

	const drafts: ContextEditEntryDraft[] = [];
	const omittedIds: string[] = [];
	const editedIds: string[] = [];

	const estimatedTokensBefore = snapshot.file.stats.estimatedTokens;
	let estimatedTokensAfter = 0;

	for (const id of snapshot.orderedIds) {
		const record = snapshot.recordsById.get(id)!;
		const kept = keptById.get(id);

		if (!kept) {
			omittedIds.push(id);
			drafts.push({
				type: "context_edit",
				targetId: id,
				replacement: null,
			});
			continue;
		}

		estimatedTokensAfter += estimateContentTokens(kept.content);

		if (!record.entry.editable || isEntryContentUnchanged(kept)) {
			continue;
		}

		editedIds.push(id);
		const role = record.entry.role;
		let replacementContent: ContextEditableContent;

		if (role === "assistant") {
			replacementContent = rehydrateAssistantContent(record, kept.content);
		} else if (role === "user" || role === "custom" || role === "toolResult") {
			replacementContent = rehydrateUserOrToolContent(role, kept.content, snapshot);
		} else {
			continue;
		}

		drafts.push({
			type: "context_edit",
			targetId: id,
			replacement: { content: replacementContent },
		});
	}

	if (drafts.length === 0) {
		return {
			ok: true,
			changed: false,
			drafts: [],
			omittedIds: [],
			editedIds: [],
			estimatedTokensBefore,
			estimatedTokensAfter,
		};
	}

	return {
		ok: true,
		changed: true,
		drafts,
		omittedIds,
		editedIds,
		estimatedTokensBefore,
		estimatedTokensAfter,
	};
}

/**
 * Apply pending ContextEditEntryDraft[] transiently to a message list (used ONLY when the user
 * edited transcript.json while idle, bridging the gap until the next `turn_end` persists them).
 */
export function applyDraftsToProjectedMessages(
	projectionEntries: ReadonlyArray<{ sourceEntry: { id: string }; messages: AgentMessage[] }>,
	drafts: readonly ContextEditEntryDraft[],
): AgentMessage[] {
	const byTarget = new Map<string, ContextEditEntryDraft>();
	for (const draft of drafts) {
		byTarget.set(draft.targetId, draft);
	}

	const output: AgentMessage[] = [];
	for (const entry of projectionEntries) {
		const edit = byTarget.get(entry.sourceEntry.id);
		for (const msg of entry.messages) {
			if ((msg as { role?: string }).role === "system") continue;
			if (!edit) {
				output.push(msg);
				continue;
			}
			if (edit.replacement === null) {
				continue;
			}
			const role = (msg as { role?: string }).role;
			if (role === "user" || role === "assistant" || role === "toolResult" || role === "custom") {
				const rawContent = edit.replacement.content;
				const content =
					(role === "assistant" || role === "toolResult") && typeof rawContent === "string"
						? [{ type: "text" as const, text: rawContent }]
						: rawContent;
				output.push({ ...msg, content } as AgentMessage);
			} else {
				output.push(msg);
			}
		}
	}
	return output;
}

/**
 * Compute ContextEditEntryDraft[] that undo the most recent `pi-freehand-memory:edit` batch on the
 * current branch by looking up each target's effective state immediately before that batch.
 */
export function buildUndoDraftsFromBranch(branchEntries: readonly SessionEntry[]): {
	found: false;
} | {
	found: true;
	targetIds: string[];
	drafts: ContextEditEntryDraft[];
} {
	// Find the latest non-undo freehand edit audit entry.
	let auditIndex = -1;
	let auditData: FreehandEditAuditData | undefined;
	for (let i = branchEntries.length - 1; i >= 0; i--) {
		const entry = branchEntries[i];
		if (entry?.type === "custom" && entry.customType === FREEHAND_EDIT_CUSTOM_TYPE) {
			const data = entry.data as FreehandEditAuditData | undefined;
			if (data && data.source !== "undo") {
				auditIndex = i;
				auditData = data;
				break;
			}
		}
	}
	if (auditIndex < 0 || !auditData) {
		return { found: false };
	}

	const targetSet = new Set<string>([...auditData.omittedIds, ...auditData.editedIds]);
	if (targetSet.size === 0) {
		return { found: false };
	}

	// The context_edit entries from that batch sit immediately before the audit entry in turn_end.
	// Find where that contiguous batch of context_edit entries for targetSet started.
	let batchStartIndex = auditIndex;
	for (let i = auditIndex - 1; i >= 0; i--) {
		const entry = branchEntries[i];
		if (entry?.type === "context_edit" && targetSet.has(entry.targetId)) {
			batchStartIndex = i;
		} else {
			break;
		}
	}

	// Reconstruct the pre-batch effective content for every targetId.
	const rawEntryById = new Map<string, SessionEntry>();
	const priorEditByTarget = new Map<string, ContextEditEntry>();
	for (let i = 0; i < batchStartIndex; i++) {
		const entry = branchEntries[i];
		if (!entry) continue;
		rawEntryById.set(entry.id, entry);
		if (entry.type === "context_edit" && targetSet.has(entry.targetId)) {
			priorEditByTarget.set(entry.targetId, entry);
		}
	}

	const drafts: ContextEditEntryDraft[] = [];
	const targetIds: string[] = [];

	for (const targetId of targetSet) {
		const priorEdit = priorEditByTarget.get(targetId);
		if (priorEdit) {
			drafts.push({
				type: "context_edit",
				targetId,
				replacement: priorEdit.replacement,
			});
			targetIds.push(targetId);
			continue;
		}
		const raw = rawEntryById.get(targetId);
		if (!raw) continue;

		if (raw.type === "message") {
			const msg = raw.message;
			const role = (msg as { role?: string }).role;
			if (role === "user") {
				drafts.push({
					type: "context_edit",
					targetId,
					replacement: { content: (msg as UserMessage).content },
				});
				targetIds.push(targetId);
			} else if (role === "assistant") {
				drafts.push({
					type: "context_edit",
					targetId,
					replacement: { content: (msg as AssistantMessage).content },
				});
				targetIds.push(targetId);
			} else if (role === "toolResult") {
				drafts.push({
					type: "context_edit",
					targetId,
					replacement: { content: (msg as ToolResultMessage).content },
				});
				targetIds.push(targetId);
			}
		} else if (raw.type === "custom_message") {
			drafts.push({
				type: "context_edit",
				targetId,
				replacement: { content: raw.content },
			});
			targetIds.push(targetId);
		}
	}

	if (drafts.length === 0) {
		return { found: false };
	}

	return { found: true, targetIds, drafts };
}
