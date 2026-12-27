import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import type { SessionEntry, SessionProjection } from "@earendil-works/pi-coding-agent";
import {
	applyDraftsToProjectedMessages,
	buildUndoDraftsFromBranch,
	validateAndDiffTranscript,
} from "../src/diff.ts";
import { serializeProjection } from "../src/serializer.ts";
import { FREEHAND_EDIT_CUSTOM_TYPE } from "../src/types.ts";

function buildSnapshot() {
	const fakeImg = Buffer.from("png-bytes-12345").toString("base64");
	const entries: SessionProjection["entries"] = [
		{
			sourceEntry: { id: "u1", parentId: null, timestamp: "2026-12-26T00:00:01Z", type: "message", message: {} } as any,
			messages: [
				{
					role: "user",
					timestamp: 1,
					content: [
						{ type: "text", text: "Analyze screenshot" },
						{ type: "image", data: fakeImg, mimeType: "image/png" },
					],
				},
			],
		},
		{
			sourceEntry: { id: "a1", parentId: "u1", timestamp: "2026-12-26T00:00:02Z", type: "message", message: {} } as any,
			messages: [
				{
					role: "assistant",
					api: "anthropic-messages",
					provider: "anthropic",
					model: "claude-opus-5-5",
					stopReason: "toolUse",
					timestamp: 2,
					usage: { input: 10, output: 10, cacheRead: 0, cacheWrite: 0, totalTokens: 20, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
					content: [
						{ type: "thinking", thinking: "deep thoughts", thinkingSignature: "sig_abc" },
						{ type: "text", text: "Verbose explanation here" },
						{
							type: "toolCall",
							id: "call_1",
							name: "bash",
							arguments: { command: "cat big.log" },
							thoughtSignature: "thought_sig_9",
							namespace: "ns_local",
						},
					],
				} as any,
			],
		},
		{
			sourceEntry: { id: "t1", parentId: "a1", timestamp: "2026-12-26T00:00:03Z", type: "message", message: {} } as any,
			messages: [
				{
					role: "toolResult",
					toolCallId: "call_1",
					toolName: "bash",
					isError: false,
					timestamp: 3,
					content: [{ type: "text", text: "A".repeat(4000) }],
				} as any,
			],
		},
	];
	const projection: SessionProjection = {
		entries,
		messages: entries.flatMap((e) => e.messages),
		thinkingLevel: "high",
		model: { provider: "anthropic", modelId: "claude-opus-5-5" },
	};
	return { fakeImg, projection, snap: serializeProjection(projection, { sessionId: "s1", contextWindow: 1_000_000 }) };
}

describe("diff engine", () => {
	it("produces zero drafts for an identical transcript", () => {
		const { snap } = buildSnapshot();
		const res = validateAndDiffTranscript(snap.serialized, snap);
		assert.equal(res.ok, true);
		if (res.ok) {
			assert.equal(res.changed, false);
			assert.equal(res.drafts.length, 0);
		}
	});

	it("emits normalized toolResult edit, drops thinking on edited assistant, preserves toolCall signatures, and rehydrates image_ref", () => {
		const { fakeImg, snap } = buildSnapshot();
		const edited = structuredClone(snap.file);

		// Edit user text while keeping image_ref
		(edited.entries[0]!.content as any)[0].text = "Analyze screenshot (short)";
		// Edit assistant text while keeping toolCall
		(edited.entries[1]!.content as any)[0].text = "Short.";
		// Compress toolResult string
		edited.entries[2]!.content = "[pruned: 4KB log, all OK]";

		const res = validateAndDiffTranscript(JSON.stringify(edited), snap);
		assert.equal(res.ok, true);
		if (!res.ok || !res.changed) return;

		assert.deepEqual(res.omittedIds, []);
		assert.deepEqual(res.editedIds, ["u1", "a1", "t1"]);
		assert.ok(res.estimatedTokensAfter < res.estimatedTokensBefore);

		const u1Draft = res.drafts.find((d) => d.targetId === "u1")!;
		assert.deepEqual(u1Draft.replacement?.content, [
			{ type: "text", text: "Analyze screenshot (short)" },
			{ type: "image", data: fakeImg, mimeType: "image/png" },
		]);

		const a1Draft = res.drafts.find((d) => d.targetId === "a1")!;
		assert.deepEqual(a1Draft.replacement?.content, [
			{ type: "text", text: "Short." },
			{
				type: "toolCall",
				id: "call_1",
				name: "bash",
				arguments: { command: "cat big.log" },
				thoughtSignature: "thought_sig_9",
				namespace: "ns_local",
			},
		]);

		const t1Draft = res.drafts.find((d) => d.targetId === "t1")!;
		assert.deepEqual(t1Draft.replacement?.content, [{ type: "text", text: "[pruned: 4KB log, all OK]" }]);
	});

	it("emits replacement: null for omitted entries and applies drafts transiently", () => {
		const { projection, snap } = buildSnapshot();
		const edited = structuredClone(snap.file);
		edited.entries = [edited.entries[0]!];

		const res = validateAndDiffTranscript(JSON.stringify(edited), snap);
		assert.equal(res.ok, true);
		if (!res.ok || !res.changed) return;

		assert.deepEqual(res.omittedIds, ["a1", "t1"]);
		assert.deepEqual(
			res.drafts.map((d) => [d.targetId, d.replacement]),
			[
				["a1", null],
				["t1", null],
			],
		);

		const patched = applyDraftsToProjectedMessages(projection.entries, res.drafts);
		assert.equal(patched.length, 1);
		assert.equal(patched[0]?.role, "user");
	});

	it("builds undo drafts restoring prior edit or raw original entry", () => {
		const branch: SessionEntry[] = [
			{
				type: "message",
				id: "u1",
				parentId: null,
				timestamp: "2026-12-26T00:00:01Z",
				message: { role: "user", content: "original user", timestamp: 1 },
			},
			{
				type: "message",
				id: "t1",
				parentId: "u1",
				timestamp: "2026-12-26T00:00:02Z",
				message: {
					role: "toolResult",
					toolCallId: "c1",
					toolName: "bash",
					isError: false,
					content: [{ type: "text", text: "raw huge output" }],
					timestamp: 2,
				} as any,
			},
			// First edit batch on t1
			{
				type: "context_edit",
				id: "ce1",
				parentId: "t1",
				timestamp: "2026-12-26T00:00:03Z",
				targetId: "t1",
				replacement: { content: [{ type: "text", text: "first trim" }] },
			},
			{
				type: "custom",
				id: "aud1",
				parentId: "ce1",
				timestamp: "2026-12-26T00:00:03Z",
				customType: FREEHAND_EDIT_CUSTOM_TYPE,
				data: {
					timestamp: "2026-12-26T00:00:03Z",
					source: "model",
					omittedIds: [],
					editedIds: ["t1"],
					estimatedTokensBefore: 100,
					estimatedTokensAfter: 10,
				},
			},
			// Second edit batch edits u1 (raw) and t1 (already edited once)
			{
				type: "context_edit",
				id: "ce2",
				parentId: "aud1",
				timestamp: "2026-12-26T00:00:04Z",
				targetId: "u1",
				replacement: { content: "trimmed user" },
			},
			{
				type: "context_edit",
				id: "ce3",
				parentId: "ce2",
				timestamp: "2026-12-26T00:00:04Z",
				targetId: "t1",
				replacement: { content: [{ type: "text", text: "second trim" }] },
			},
			{
				type: "custom",
				id: "aud2",
				parentId: "ce3",
				timestamp: "2026-12-26T00:00:04Z",
				customType: FREEHAND_EDIT_CUSTOM_TYPE,
				data: {
					timestamp: "2026-12-26T00:00:04Z",
					source: "model",
					omittedIds: [],
					editedIds: ["u1", "t1"],
					estimatedTokensBefore: 50,
					estimatedTokensAfter: 12,
				},
			},
		];

		const undo = buildUndoDraftsFromBranch(branch);
		assert.equal(undo.found, true);
		if (!undo.found) return;

		const u1Restore = undo.drafts.find((d) => d.targetId === "u1")!;
		assert.deepEqual(u1Restore.replacement, { content: "original user" });

		const t1Restore = undo.drafts.find((d) => d.targetId === "t1")!;
		assert.deepEqual(t1Restore.replacement, { content: [{ type: "text", text: "first trim" }] });
	});

	it("materializes image_file and inline image blocks into native ImageContent", () => {
		const { snap } = buildSnapshot();
		const dir = mkdtempSync(join(tmpdir(), "pi-freehand-img-test-"));
		const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01, 0x02]);
		const pngPath = join(dir, "shot.png");
		writeFileSync(pngPath, pngBytes);
		try {
			const edited = structuredClone(snap.file);
			edited.entries[2]!.content = [
				{ type: "text", text: "Captured screenshot" },
				{ type: "image_file", path: pngPath },
				{ type: "image", mimeType: "image/jpeg", data: "AAAA" },
			];
			const res = validateAndDiffTranscript(JSON.stringify(edited), snap);
			assert.equal(res.ok, true);
			if (!res.ok || !res.changed) return;
			const t1Draft = res.drafts.find((d) => d.targetId === "t1")!;
			assert.deepEqual(t1Draft.replacement?.content, [
				{ type: "text", text: "Captured screenshot" },
				{ type: "image", mimeType: "image/png", data: pngBytes.toString("base64") },
				{ type: "image", mimeType: "image/jpeg", data: "AAAA" },
			]);
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
	});
});
