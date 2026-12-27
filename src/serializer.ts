import type { AgentMessage } from "@earendil-works/pi-agent-core";
import type { AssistantMessage, ImageContent, TextContent, ToolCall, ToolResultMessage, UserMessage } from "@earendil-works/pi-ai";
import type { SessionProjection } from "@earendil-works/pi-coding-agent";
import { sha256 } from "./paths.ts";
import type {
	EditableContentBlock,
	SnapshotRecord,
	TranscriptEntry,
	TranscriptFile,
	TranscriptSnapshot,
} from "./types.ts";

const IMAGE_ESTIMATED_TOKENS = 1200;

export function estimateBase64Bytes(base64: string): number {
	const trimmed = base64.trim();
	if (trimmed.length === 0) return 0;
	let padding = 0;
	if (trimmed.endsWith("==")) padding = 2;
	else if (trimmed.endsWith("=")) padding = 1;
	return Math.max(0, Math.floor((trimmed.length * 3) / 4) - padding);
}

export function estimateContentTokens(content: string | readonly EditableContentBlock[]): number {
	if (typeof content === "string") {
		return Math.ceil(content.length / 4);
	}
	let chars = 0;
	let imageTokens = 0;
	for (const block of content) {
		if (block.type === "text") {
			chars += block.text.length;
		} else if (block.type === "image_ref" || block.type === "image_file" || block.type === "image") {
			imageTokens += IMAGE_ESTIMATED_TOKENS;
		} else if (block.type === "toolCall") {
			chars += block.name.length + JSON.stringify(block.arguments ?? {}).length + 16;
		}
	}
	return Math.ceil(chars / 4) + imageTokens;
}

export function estimateAgentMessageTokens(message: AgentMessage): number {
	const role = (message as { role?: string }).role;
	if (role === "user" || role === "custom") {
		const content = (message as UserMessage).content;
		if (typeof content === "string") return Math.ceil(content.length / 4);
		if (!Array.isArray(content)) return 0;
		let chars = 0;
		let imageTokens = 0;
		for (const block of content) {
			if (block.type === "text") chars += block.text.length;
			else if (block.type === "image") imageTokens += IMAGE_ESTIMATED_TOKENS;
		}
		return Math.ceil(chars / 4) + imageTokens;
	}
	if (role === "assistant") {
		const assistant = message as AssistantMessage;
		let chars = 0;
		for (const block of assistant.content ?? []) {
			if (block.type === "text") chars += block.text.length;
			else if (block.type === "thinking") chars += block.thinking.length;
			else if (block.type === "toolCall") {
				chars += block.name.length + JSON.stringify(block.arguments ?? {}).length + 16;
			}
		}
		return Math.ceil(chars / 4);
	}
	if (role === "toolResult") {
		const toolResult = message as ToolResultMessage;
		let chars = 0;
		let imageTokens = 0;
		for (const block of toolResult.content ?? []) {
			if (block.type === "text") chars += block.text.length;
			else if (block.type === "image") imageTokens += IMAGE_ESTIMATED_TOKENS;
		}
		return Math.ceil(chars / 4) + imageTokens;
	}
	if (role === "bashExecution") {
		const bash = message as { command?: string; output?: string };
		return Math.ceil(((bash.command?.length ?? 0) + (bash.output?.length ?? 0)) / 4);
	}
	if (role === "branchSummary" || role === "compactionSummary") {
		const summary = (message as { summary?: string }).summary ?? "";
		return Math.ceil(summary.length / 4);
	}
	return 0;
}

export function estimateProjectionTokens(projection: SessionProjection): number {
	let total = 0;
	for (const msg of projection.messages) {
		if ((msg as { role?: string }).role === "system") continue;
		total += estimateAgentMessageTokens(msg);
	}
	return total;
}

function serializeTextOrImageBlocks(
	entryId: string,
	content: string | readonly (TextContent | ImageContent)[],
	imagesByRef: Map<string, ImageContent>,
	collapseSingleText: boolean,
): string | EditableContentBlock[] {
	if (typeof content === "string") {
		return content;
	}
	if (!Array.isArray(content)) {
		return "";
	}
	if (collapseSingleText && content.length === 1 && content[0]?.type === "text") {
		return content[0].text;
	}
	const blocks: EditableContentBlock[] = [];
	for (let i = 0; i < content.length; i++) {
		const block = content[i];
		if (!block) continue;
		if (block.type === "text") {
			blocks.push({ type: "text", text: block.text });
		} else if (block.type === "image") {
			const ref = `${entryId}:${i}`;
			imagesByRef.set(ref, {
				type: "image",
				data: block.data,
				mimeType: block.mimeType,
			});
			blocks.push({
				type: "image_ref",
				ref,
				mimeType: block.mimeType,
				bytes: estimateBase64Bytes(block.data),
			});
		}
	}
	return blocks;
}

function formatBashExecutionPreview(msg: {
	command: string;
	output: string;
	exitCode: number | undefined;
	cancelled: boolean;
	truncated: boolean;
}): string {
	const header = `$ ${msg.command}`;
	const statusParts: string[] = [];
	if (msg.cancelled) statusParts.push("cancelled");
	else if (msg.exitCode !== undefined && msg.exitCode !== 0) statusParts.push(`exit ${msg.exitCode}`);
	if (msg.truncated) statusParts.push("truncated");
	const suffix = statusParts.length > 0 ? `\n[${statusParts.join(", ")}]` : "";
	return msg.output ? `${header}\n${msg.output}${suffix}` : `${header}${suffix}`;
}

export interface SerializeProjectionOptions {
	sessionId: string;
	contextWindow: number;
	now?: () => string;
}

export function serializeProjection(
	projection: SessionProjection,
	options: SerializeProjectionOptions,
): TranscriptSnapshot {
	const entries: TranscriptEntry[] = [];
	const recordsById = new Map<string, SnapshotRecord>();
	const orderedIds: string[] = [];
	const allImagesByRef = new Map<string, ImageContent>();
	const toolCallToAssistantId = new Map<string, string>();
	const toolCallToResultIds = new Map<string, string[]>();

	for (const projected of projection.entries) {
		const entryId = projected.sourceEntry.id;
		if (projected.messages.length === 0) continue;

		// Find the primary non-system message produced by this entry.
		// (A CompactionEntry projects [systemMessage, compactionSummary]; we keep the summary.)
		const msg = projected.messages.find((m) => (m as { role?: string }).role !== "system");
		if (!msg) continue;

		const role = (msg as { role?: string }).role;
		const entryImages = new Map<string, ImageContent>();
		const toolCallsById = new Map<string, ToolCall>();

		let transcriptEntry: TranscriptEntry | null = null;

		if (role === "user") {
			const userMsg = msg as UserMessage;
			const content = serializeTextOrImageBlocks(entryId, userMsg.content, entryImages, false);
			transcriptEntry = {
				id: entryId,
				role: "user",
				editable: true,
				omittable: true,
				estTokens: estimateContentTokens(content),
				content,
			};
		} else if (role === "custom") {
			const customMsg = msg as {
				role: "custom";
				customType: string;
				content: string | (TextContent | ImageContent)[];
			};
			const content = serializeTextOrImageBlocks(entryId, customMsg.content, entryImages, false);
			transcriptEntry = {
				id: entryId,
				role: "custom",
				editable: true,
				omittable: true,
				estTokens: estimateContentTokens(content),
				customType: customMsg.customType,
				content,
			};
		} else if (role === "toolResult") {
			const toolMsg = msg as ToolResultMessage;
			const content = serializeTextOrImageBlocks(entryId, toolMsg.content, entryImages, true);
			const existing = toolCallToResultIds.get(toolMsg.toolCallId) ?? [];
			existing.push(entryId);
			toolCallToResultIds.set(toolMsg.toolCallId, existing);

			transcriptEntry = {
				id: entryId,
				role: "toolResult",
				editable: true,
				omittable: true,
				estTokens: estimateContentTokens(content),
				toolCallId: toolMsg.toolCallId,
				toolName: toolMsg.toolName,
				isError: toolMsg.isError,
				content,
			};
		} else if (role === "assistant") {
			const assistantMsg = msg as AssistantMessage;
			const blocks: EditableContentBlock[] = [];
			const toolCallIds: string[] = [];
			let hasThinking = false;

			for (const block of assistantMsg.content ?? []) {
				if (block.type === "thinking") {
					hasThinking = true;
					continue;
				}
				if (block.type === "text") {
					blocks.push({ type: "text", text: block.text });
				} else if (block.type === "toolCall") {
					toolCallsById.set(block.id, block);
					toolCallIds.push(block.id);
					toolCallToAssistantId.set(block.id, entryId);
					blocks.push({
						type: "toolCall",
						id: block.id,
						name: block.name,
						arguments: (block.arguments ?? {}) as Record<string, unknown>,
					});
				}
			}

			transcriptEntry = {
				id: entryId,
				role: "assistant",
				editable: true,
				omittable: true,
				estTokens: estimateContentTokens(blocks),
				...(hasThinking ? { hasThinking: true } : {}),
				...(toolCallIds.length > 0 ? { toolCallIds } : {}),
				content: blocks,
			};
		} else if (role === "bashExecution") {
			const bashMsg = msg as {
				role: "bashExecution";
				command: string;
				output: string;
				exitCode: number | undefined;
				cancelled: boolean;
				truncated: boolean;
				excludeFromContext?: boolean;
			};
			if (bashMsg.excludeFromContext) continue;
			const preview = formatBashExecutionPreview(bashMsg);
			transcriptEntry = {
				id: entryId,
				role: "bashExecution",
				editable: false,
				omittable: true,
				estTokens: estimateContentTokens(preview),
				content: preview,
			};
		} else if (role === "branchSummary") {
			const branchMsg = msg as { role: "branchSummary"; summary: string };
			transcriptEntry = {
				id: entryId,
				role: "branchSummary",
				editable: false,
				omittable: true,
				estTokens: estimateContentTokens(branchMsg.summary),
				content: branchMsg.summary,
			};
		} else if (role === "compactionSummary") {
			const cmpMsg = msg as { role: "compactionSummary"; summary: string };
			transcriptEntry = {
				id: entryId,
				role: "compactionSummary",
				editable: false,
				// Omitting a CompactionEntry drops its systemMessage checkpoint in Pi.
				omittable: false,
				estTokens: estimateContentTokens(cmpMsg.summary),
				content: cmpMsg.summary,
			};
		}

		if (!transcriptEntry) continue;

		entries.push(transcriptEntry);
		orderedIds.push(entryId);
		for (const [ref, img] of entryImages) {
			allImagesByRef.set(ref, img);
		}
		recordsById.set(entryId, {
			entry: transcriptEntry,
			sourceEntryId: entryId,
			rawMessage: msg,
			imagesByRef: entryImages,
			toolCallsById,
		});
	}

	const estimatedTokens = entries.reduce((sum, e) => sum + e.estTokens, 0);
	const updatedAt = (options.now ?? (() => new Date().toISOString()))();

	const file: TranscriptFile = {
		version: 1,
		sessionId: options.sessionId,
		stats: {
			entryCount: entries.length,
			estimatedTokens,
			contextWindow: options.contextWindow,
			updatedAt,
		},
		entries,
	};

	const projectionSignature = sha256(
		JSON.stringify({
			sessionId: options.sessionId,
			entries,
		}),
	);
	const serialized = `${JSON.stringify(file, null, 2)}\n`;
	const fileHash = sha256(serialized);

	return {
		file,
		serialized,
		fileHash,
		projectionSignature,
		recordsById,
		orderedIds,
		imagesByRef: allImagesByRef,
		toolCallToAssistantId,
		toolCallToResultIds,
	};
}
