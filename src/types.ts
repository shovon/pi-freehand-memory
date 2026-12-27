import type { AgentMessage } from "@earendil-works/pi-agent-core";
import type { ImageContent, ToolCall } from "@earendil-works/pi-ai";
import type { ContextEditEntryDraft } from "@earendil-works/pi-coding-agent";

export type OverflowPolicy = "strict" | "fallback";

export type TranscriptRole =
	| "user"
	| "assistant"
	| "toolResult"
	| "custom"
	| "bashExecution"
	| "branchSummary"
	| "compactionSummary";

export interface EditableTextBlock {
	type: "text";
	text: string;
}

export interface EditableImageRefBlock {
	type: "image_ref";
	ref: string;
	mimeType: string;
	bytes: number;
}

export interface EditableImageFileBlock {
	type: "image_file";
	path: string;
	mimeType?: string;
}

export interface EditableInlineImageBlock {
	type: "image";
	mimeType: string;
	data: string;
}

export interface EditableToolCallBlock {
	type: "toolCall";
	id: string;
	name: string;
	arguments: Record<string, unknown>;
}

export type EditableContentBlock =
	| EditableTextBlock
	| EditableImageRefBlock
	| EditableImageFileBlock
	| EditableInlineImageBlock
	| EditableToolCallBlock;

export interface TranscriptEntry {
	/** Pi SessionEntry.id — MUST be preserved unchanged when editing an entry. */
	id: string;
	/** Entry role in projected context. Read-only. */
	role: TranscriptRole;
	/**
	 * Whether `content` can be edited in place.
	 * - true:  user, assistant, toolResult, custom
	 * - false: bashExecution, branchSummary, compactionSummary
	 */
	editable: boolean;
	/**
	 * Whether deleting this entry from `entries` is allowed.
	 * Always true except `compactionSummary`, which carries Pi's system checkpoint.
	 */
	omittable: boolean;
	/** Rough chars/4 token estimate to help target the heaviest entries first. Read-only. */
	estTokens: number;
	/** Present when an assistant message originally contained thinking blocks (omitted here). */
	hasThinking?: boolean;
	/** Present for toolResult entries. Read-only. */
	toolCallId?: string;
	toolName?: string;
	isError?: boolean;
	/** Present for assistant entries that issued tool calls. Read-only summary. */
	toolCallIds?: string[];
	/** Present for custom message entries. Read-only. */
	customType?: string;
	/** Editable payload (or read-only preview when `editable === false`). */
	content: string | EditableContentBlock[];
}

export interface TranscriptStats {
	entryCount: number;
	estimatedTokens: number;
	contextWindow: number;
	updatedAt: string;
}

export interface TranscriptFile {
	version: 1;
	sessionId: string;
	stats: TranscriptStats;
	entries: TranscriptEntry[];
}

export interface SnapshotRecord {
	entry: TranscriptEntry;
	sourceEntryId: string;
	rawMessage: AgentMessage;
	imagesByRef: Map<string, ImageContent>;
	toolCallsById: Map<string, ToolCall>;
}

export interface TranscriptSnapshot {
	file: TranscriptFile;
	serialized: string;
	fileHash: string;
	/** Hash of entry data independent of `stats.updatedAt`, used to skip redundant writes. */
	projectionSignature: string;
	recordsById: Map<string, SnapshotRecord>;
	orderedIds: string[];
	imagesByRef: Map<string, ImageContent>;
	/** Maps each toolCallId in the snapshot to its parent assistant entry ID. */
	toolCallToAssistantId: Map<string, string>;
	/** Maps each toolCallId in the snapshot to its matching toolResult entry IDs. */
	toolCallToResultIds: Map<string, string[]>;
}

export interface SidecarPaths {
	dir: string;
	transcriptPath: string;
	lastGoodPath: string;
	isEphemeral: boolean;
}

export interface FreehandEditAuditData {
	timestamp: string;
	source: "model" | "external" | "undo";
	omittedIds: string[];
	editedIds: string[];
	estimatedTokensBefore: number;
	estimatedTokensAfter: number;
}

export interface ValidatedEntry {
	id: string;
	record: SnapshotRecord;
	content: string | EditableContentBlock[];
}

export interface ValidatedTranscript {
	entries: ValidatedEntry[];
}

export type ValidationOutcome =
	| { ok: true; validated: ValidatedTranscript }
	| { ok: false; errors: string[] };

export type DiffOutcome =
	| {
			ok: true;
			changed: false;
			drafts: [];
			omittedIds: [];
			editedIds: [];
			estimatedTokensBefore: number;
			estimatedTokensAfter: number;
	  }
	| {
			ok: true;
			changed: true;
			drafts: ContextEditEntryDraft[];
			omittedIds: string[];
			editedIds: string[];
			estimatedTokensBefore: number;
			estimatedTokensAfter: number;
	  }
	| {
			ok: false;
			errors: string[];
	  };

export const FREEHAND_EDIT_CUSTOM_TYPE = "pi-freehand-memory:edit";
export const FREEHAND_VALIDATION_ERROR_CUSTOM_TYPE = "pi-freehand-memory:validation-error";
