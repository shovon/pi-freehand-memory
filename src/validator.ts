import { existsSync, readFileSync, statSync } from "node:fs";
import type {
	EditableContentBlock,
	EditableToolCallBlock,
	SnapshotRecord,
	TranscriptRole,
	TranscriptSnapshot,
	ValidatedEntry,
	ValidationOutcome,
} from "./types.ts";

const MAX_IMAGE_FILE_BYTES = 15 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

export function detectImageMimeTypeFromBuffer(buf: Buffer): string | undefined {
	if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
		return "image/png";
	}
	if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
		return "image/jpeg";
	}
	if (buf.length >= 6 && buf.subarray(0, 6).toString("ascii").startsWith("GIF8")) {
		return "image/gif";
	}
	if (
		buf.length >= 12 &&
		buf.subarray(0, 4).toString("ascii") === "RIFF" &&
		buf.subarray(8, 12).toString("ascii") === "WEBP"
	) {
		return "image/webp";
	}
	return undefined;
}

const USER_EQUIVALENT_ROLES = new Set<TranscriptRole>([
	"user",
	"custom",
	"bashExecution",
	"branchSummary",
	"compactionSummary",
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function deepEqualJson(a: unknown, b: unknown): boolean {
	if (Object.is(a, b)) return true;
	if (typeof a !== typeof b || a === null || b === null) return false;
	if (Array.isArray(a) || Array.isArray(b)) {
		if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
		for (let i = 0; i < a.length; i++) {
			if (!deepEqualJson(a[i], b[i])) return false;
		}
		return true;
	}
	if (typeof a === "object" && typeof b === "object") {
		const objA = a as Record<string, unknown>;
		const objB = b as Record<string, unknown>;
		const keysA = Object.keys(objA).filter((k) => objA[k] !== undefined);
		const keysB = Object.keys(objB).filter((k) => objB[k] !== undefined);
		if (keysA.length !== keysB.length) return false;
		for (const key of keysA) {
			if (!Object.prototype.hasOwnProperty.call(objB, key)) return false;
			if (!deepEqualJson(objA[key], objB[key])) return false;
		}
		return true;
	}
	return false;
}

function validateUserOrToolBlocks(
	entryId: string,
	role: "user" | "custom" | "toolResult",
	rawContent: unknown,
	snapshot: TranscriptSnapshot,
	errors: string[],
): string | EditableContentBlock[] | null {
	if (typeof rawContent === "string") {
		if ((role === "user" || role === "custom") && rawContent.trim().length === 0) {
			errors.push(
				`Entry "${entryId}" (${role}) has empty text content. Either provide non-empty text or delete the entry from entries[].`,
			);
			return null;
		}
		return rawContent;
	}
	if (!Array.isArray(rawContent)) {
		errors.push(`Entry "${entryId}" (${role}) content must be a string or an array of content blocks.`);
		return null;
	}
	if (rawContent.length === 0) {
		errors.push(
			`Entry "${entryId}" (${role}) content array cannot be empty. Provide at least one block or delete the entry from entries[].`,
		);
		return null;
	}

	const normalized: EditableContentBlock[] = [];
	let hasNonEmptyContent = false;

	for (let i = 0; i < rawContent.length; i++) {
		const block = rawContent[i];
		if (!isPlainObject(block) || typeof block.type !== "string") {
			errors.push(`Entry "${entryId}" content[${i}] must be an object with a string "type".`);
			return null;
		}
		if (block.type === "text") {
			if (typeof block.text !== "string") {
				errors.push(`Entry "${entryId}" content[${i}] (text) must have a string "text" field.`);
				return null;
			}
			if (block.text.trim().length > 0) hasNonEmptyContent = true;
			normalized.push({ type: "text", text: block.text });
		} else if (block.type === "image_ref") {
			if (typeof block.ref !== "string" || !snapshot.imagesByRef.has(block.ref)) {
				errors.push(
					`Entry "${entryId}" content[${i}] references unknown image_ref "${String(block.ref)}". Keep existing image_ref values verbatim or remove the block.`,
				);
				return null;
			}
			const img = snapshot.imagesByRef.get(block.ref)!;
			hasNonEmptyContent = true;
			normalized.push({
				type: "image_ref",
				ref: block.ref,
				mimeType: typeof block.mimeType === "string" ? block.mimeType : img.mimeType,
				bytes: typeof block.bytes === "number" ? block.bytes : Math.floor((img.data.length * 3) / 4),
			});
		} else if (block.type === "image_file") {
			if (typeof block.path !== "string" || block.path.trim().length === 0) {
				errors.push(`Entry "${entryId}" content[${i}] (image_file) requires a non-empty string "path".`);
				return null;
			}
			const filePath = block.path.trim();
			if (!existsSync(filePath)) {
				errors.push(`Entry "${entryId}" content[${i}] (image_file) path does not exist: "${filePath}".`);
				return null;
			}
			let stat;
			try {
				stat = statSync(filePath);
			} catch (err) {
				errors.push(
					`Entry "${entryId}" content[${i}] (image_file) cannot stat "${filePath}": ${err instanceof Error ? err.message : String(err)}`,
				);
				return null;
			}
			if (!stat.isFile() || stat.size === 0 || stat.size > MAX_IMAGE_FILE_BYTES) {
				errors.push(
					`Entry "${entryId}" content[${i}] (image_file) "${filePath}" must be a non-empty file <= ${MAX_IMAGE_FILE_BYTES} bytes.`,
				);
				return null;
			}
			let header: Buffer;
			try {
				header = readFileSync(filePath).subarray(0, 16);
			} catch (err) {
				errors.push(
					`Entry "${entryId}" content[${i}] (image_file) cannot read "${filePath}": ${err instanceof Error ? err.message : String(err)}`,
				);
				return null;
			}
			const detectedMime = detectImageMimeTypeFromBuffer(header);
			const explicitMime = typeof block.mimeType === "string" ? block.mimeType.trim().toLowerCase() : undefined;
			const mimeType = detectedMime ?? explicitMime;
			if (!mimeType || !ALLOWED_IMAGE_MIMES.has(mimeType)) {
				errors.push(
					`Entry "${entryId}" content[${i}] (image_file) "${filePath}" is not a supported image format (png, jpeg, webp, gif).`,
				);
				return null;
			}
			hasNonEmptyContent = true;
			normalized.push({
				type: "image_file",
				path: filePath,
				mimeType,
			});
		} else if (block.type === "image") {
			const mimeType =
				typeof block.mimeType === "string"
					? block.mimeType.trim().toLowerCase()
					: typeof block.media_type === "string"
						? block.media_type.trim().toLowerCase()
						: "";
			const data = typeof block.data === "string" ? block.data.trim() : "";
			if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
				errors.push(
					`Entry "${entryId}" content[${i}] (image) requires a valid "mimeType" (image/png, image/jpeg, image/webp, image/gif).`,
				);
				return null;
			}
			if (data.length === 0) {
				errors.push(`Entry "${entryId}" content[${i}] (image) requires non-empty base64 "data".`);
				return null;
			}
			hasNonEmptyContent = true;
			normalized.push({
				type: "image",
				mimeType,
				data,
			});
		} else {
			errors.push(
				`Entry "${entryId}" (${role}) content[${i}] has unsupported block type "${block.type}". Allowed: "text", "image_ref", "image_file", "image".`,
			);
			return null;
		}
	}

	if ((role === "user" || role === "custom") && !hasNonEmptyContent) {
		errors.push(
			`Entry "${entryId}" (${role}) contains only whitespace text blocks. Provide non-empty text or delete the entry.`,
		);
		return null;
	}

	return normalized;
}

function validateAssistantBlocks(
	entryId: string,
	record: SnapshotRecord,
	rawContent: unknown,
	errors: string[],
): EditableContentBlock[] | null {
	// Allow string shorthand for edited assistant content (normalized to [{ type: "text", text }]).
	if (typeof rawContent === "string") {
		if (rawContent.trim().length === 0) {
			errors.push(
				`Entry "${entryId}" (assistant) has empty string content. Provide non-empty text or delete the entry from entries[].`,
			);
			return null;
		}
		return [{ type: "text", text: rawContent }];
	}
	if (!Array.isArray(rawContent)) {
		errors.push(`Entry "${entryId}" (assistant) content must be an array of text/toolCall blocks (or a non-empty string).`);
		return null;
	}

	// If unchanged from original (e.g., an assistant turn that originally had only thinking blocks),
	// allow it through without forcing edits.
	if (deepEqualJson(rawContent, record.entry.content)) {
		return record.entry.content as EditableContentBlock[];
	}

	if (rawContent.length === 0) {
		errors.push(
			`Entry "${entryId}" (assistant) content array cannot be empty after editing. Delete the entry from entries[] instead.`,
		);
		return null;
	}

	const normalized: EditableContentBlock[] = [];
	const seenToolCallIds = new Set<string>();
	let hasUsableBlock = false;

	for (let i = 0; i < rawContent.length; i++) {
		const block = rawContent[i];
		if (!isPlainObject(block) || typeof block.type !== "string") {
			errors.push(`Entry "${entryId}" (assistant) content[${i}] must be an object with a string "type".`);
			return null;
		}
		if (block.type === "text") {
			if (typeof block.text !== "string") {
				errors.push(`Entry "${entryId}" (assistant) content[${i}] (text) must have a string "text" field.`);
				return null;
			}
			if (block.text.trim().length > 0) hasUsableBlock = true;
			normalized.push({ type: "text", text: block.text });
		} else if (block.type === "toolCall") {
			if (typeof block.id !== "string" || typeof block.name !== "string") {
				errors.push(`Entry "${entryId}" (assistant) content[${i}] (toolCall) requires string "id" and "name".`);
				return null;
			}
			const originalCall = record.toolCallsById.get(block.id);
			if (!originalCall) {
				errors.push(
					`Entry "${entryId}" (assistant) content[${i}] has unknown toolCall id "${block.id}". Do not fabricate or rename toolCall IDs; only keep existing toolCall blocks or remove them along with their matching toolResult entries.`,
				);
				return null;
			}
			if (block.name !== originalCall.name) {
				errors.push(
					`Entry "${entryId}" (assistant) toolCall "${block.id}" changed name from "${originalCall.name}" to "${block.name}". toolCall names are immutable.`,
				);
				return null;
			}
			if (seenToolCallIds.has(block.id)) {
				errors.push(`Entry "${entryId}" (assistant) has duplicate toolCall id "${block.id}".`);
				return null;
			}
			if (!isPlainObject(block.arguments)) {
				errors.push(`Entry "${entryId}" (assistant) toolCall "${block.id}" must have an object "arguments" field.`);
				return null;
			}
			seenToolCallIds.add(block.id);
			hasUsableBlock = true;
			normalized.push({
				type: "toolCall",
				id: block.id,
				name: block.name,
				arguments: block.arguments,
			});
		} else {
			errors.push(
				`Entry "${entryId}" (assistant) content[${i}] has unsupported block type "${block.type}". Allowed: "text", "toolCall".`,
			);
			return null;
		}
	}

	if (!hasUsableBlock) {
		errors.push(
			`Entry "${entryId}" (assistant) contains no non-empty text or toolCall blocks. Delete the entry from entries[] instead.`,
		);
		return null;
	}

	return normalized;
}

function getToolCallsFromContent(content: string | EditableContentBlock[]): EditableToolCallBlock[] {
	if (!Array.isArray(content)) return [];
	return content.filter((b): b is EditableToolCallBlock => b.type === "toolCall");
}

export interface ValidateOptions {
	/**
	 * When true (default), require the first remaining entry to be a user-equivalent message
	 * (when the snapshot had at least one entry).
	 */
	requireLeadingUser?: boolean;
}

export function validateTranscriptJson(
	rawJson: string,
	snapshot: TranscriptSnapshot,
	options: ValidateOptions = {},
): ValidationOutcome {
	const errors: string[] = [];

	let parsed: unknown;
	try {
		parsed = JSON.parse(rawJson);
	} catch (err) {
		const msg = err instanceof Error ? err.message : String(err);
		return { ok: false, errors: [`Invalid JSON syntax in transcript.json: ${msg}`] };
	}

	if (!isPlainObject(parsed)) {
		return { ok: false, errors: ["transcript.json root must be a JSON object."] };
	}
	if (parsed.version !== 1) {
		errors.push(`transcript.json "version" must be 1 (got ${JSON.stringify(parsed.version)}).`);
	}
	if (!Array.isArray(parsed.entries)) {
		errors.push('transcript.json must contain an "entries" array.');
		return { ok: false, errors };
	}

	const indexById = new Map<string, number>();
	for (let i = 0; i < snapshot.orderedIds.length; i++) {
		indexById.set(snapshot.orderedIds[i]!, i);
	}

	const seenIds = new Set<string>();
	let lastOrderIndex = -1;
	const validatedEntries: ValidatedEntry[] = [];

	for (let i = 0; i < parsed.entries.length; i++) {
		const item = parsed.entries[i];
		if (!isPlainObject(item) || typeof item.id !== "string") {
			errors.push(`entries[${i}] must be an object with a string "id".`);
			continue;
		}
		const id = item.id;
		const record = snapshot.recordsById.get(id);
		if (!record) {
			errors.push(
				`entries[${i}] has unknown id "${id}". Do not invent new entry IDs; edit an existing entry's "content" or delete entries instead.`,
			);
			continue;
		}
		if (seenIds.has(id)) {
			errors.push(`Duplicate entry id "${id}" at entries[${i}].`);
			continue;
		}
		seenIds.add(id);

		const orderIndex = indexById.get(id)!;
		if (orderIndex < lastOrderIndex) {
			errors.push(
				`Entry "${id}" at entries[${i}] is out of order. Preserve the relative order of remaining entries.`,
			);
			continue;
		}
		lastOrderIndex = orderIndex;

		if (!record.entry.editable) {
			if (!deepEqualJson(item.content, record.entry.content)) {
				errors.push(
					`Entry "${id}" (${record.entry.role}) is read-only (editable: false). You may delete the entry to omit it (if omittable), but cannot modify its content in place.`,
				);
				continue;
			}
			validatedEntries.push({ id, record, content: record.entry.content });
			continue;
		}

		let validatedContent: string | EditableContentBlock[] | null = null;
		const role = record.entry.role;
		if (role === "user" || role === "custom" || role === "toolResult") {
			validatedContent = validateUserOrToolBlocks(id, role, item.content, snapshot, errors);
		} else if (role === "assistant") {
			validatedContent = validateAssistantBlocks(id, record, item.content, errors);
		}

		if (validatedContent !== null) {
			validatedEntries.push({ id, record, content: validatedContent });
		}
	}

	// Ensure non-omittable entries (e.g., compactionSummary) were not dropped.
	for (const id of snapshot.orderedIds) {
		const record = snapshot.recordsById.get(id)!;
		if (!record.entry.omittable && !seenIds.has(id)) {
			errors.push(
				`Entry "${id}" (${record.entry.role}) cannot be deleted because it carries Pi's session system checkpoint.`,
			);
		}
	}

	if (errors.length > 0) {
		return { ok: false, errors };
	}

	// Cross-provider toolCall <-> toolResult pairing check.
	let openAssistantId: string | null = null;
	let openToolCalls = new Map<string, string>(); // toolCallId -> toolName
	let satisfiedToolCalls = new Set<string>();

	const closeOpenToolCalls = () => {
		if (openAssistantId === null) return;
		for (const [toolCallId, toolName] of openToolCalls) {
			if (!satisfiedToolCalls.has(toolCallId)) {
				const originalResultIds = snapshot.toolCallToResultIds.get(toolCallId) ?? [];
				const resultHint =
					originalResultIds.length > 0
						? ` (previously answered by toolResult ${originalResultIds.map((r) => `"${r}"`).join(", ")})`
						: "";
				errors.push(
					`Dangling toolCall "${toolCallId}" (${toolName}) in assistant entry "${openAssistantId}" has no matching toolResult${resultHint}. Either remove that toolCall block (or the entire assistant entry) together with its toolResult, or keep the toolResult and shorten its content.`,
				);
			}
		}
		openAssistantId = null;
		openToolCalls = new Map();
		satisfiedToolCalls = new Set();
	};

	for (const entry of validatedEntries) {
		const role = entry.record.entry.role;
		if (role === "assistant") {
			closeOpenToolCalls();
			const calls = getToolCallsFromContent(entry.content);
			if (calls.length > 0) {
				openAssistantId = entry.id;
				openToolCalls = new Map(calls.map((c) => [c.id, c.name]));
				satisfiedToolCalls = new Set();
			}
		} else if (role === "toolResult") {
			const callId = entry.record.entry.toolCallId ?? "";
			if (openAssistantId === null || !openToolCalls.has(callId)) {
				const parentId = snapshot.toolCallToAssistantId.get(callId);
				const parentHint = parentId ? ` because its parent assistant entry "${parentId}" (or that toolCall block) was removed` : "";
				errors.push(
					`Orphaned toolResult entry "${entry.id}" (toolCallId "${callId}") has no immediately preceding matching assistant toolCall${parentHint}. Delete both the assistant entry and all of its toolResult entries, or keep the assistant entry and shorten the toolResult content instead.`,
				);
			} else if (satisfiedToolCalls.has(callId)) {
				errors.push(
					`Duplicate toolResult for toolCallId "${callId}" at entry "${entry.id}".`,
				);
			} else {
				satisfiedToolCalls.add(callId);
			}
		} else {
			closeOpenToolCalls();
		}
	}
	closeOpenToolCalls();

	// Leading user-role rule (required by Anthropic and Google; safe everywhere).
	const requireLeadingUser = options.requireLeadingUser ?? true;
	if (requireLeadingUser && snapshot.orderedIds.length > 0) {
		const first = validatedEntries[0];
		if (!first || !USER_EQUIVALENT_ROLES.has(first.record.entry.role)) {
			errors.push(
				`The first remaining entry in transcript.json must be a "user" (or "custom") message. Keep at least one leading user message (you may edit its content into a handoff summary).`,
			);
		}
	}

	if (errors.length > 0) {
		return { ok: false, errors };
	}

	return { ok: true, validated: { entries: validatedEntries } };
}
