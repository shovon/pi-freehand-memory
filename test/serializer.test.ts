import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SessionProjection } from "@earendil-works/pi-coding-agent";
import { estimateBase64Bytes, serializeProjection } from "../src/serializer.ts";

function makeProjection(entries: SessionProjection["entries"]): SessionProjection {
	return {
		entries,
		messages: entries.flatMap((e) => e.messages),
		thinkingLevel: "high",
		model: { provider: "anthropic", modelId: "claude-opus-5-5" },
	};
}

describe("serializer", () => {
	it("serializes user, assistant (stripping thinking), toolResult, custom, bashExecution, branchSummary, compactionSummary", () => {
		const fakePng = Buffer.from("fake-png-bytes").toString("base64");
		const projection = makeProjection([
			{
				sourceEntry: { id: "sys0", parentId: null, timestamp: "2026-12-26T00:00:00Z", type: "message", message: { role: "system", content: "sys", timestamp: 1 } } as any,
				messages: [{ role: "system", content: "sys", timestamp: 1 } as any],
			},
			{
				sourceEntry: { id: "u1", parentId: "sys0", timestamp: "2026-12-26T00:00:01Z", type: "message", message: { role: "user", content: "hello", timestamp: 2 } } as any,
				messages: [{ role: "user", content: "hello", timestamp: 2 }],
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
						timestamp: 3,
						usage: { input: 10, output: 20, cacheRead: 0, cacheWrite: 0, totalTokens: 30, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
						content: [
							{ type: "thinking", thinking: "secret reasoning", thinkingSignature: "sig_123" },
							{ type: "thinking", thinking: "", thinkingSignature: "enc_456", redacted: true },
							{ type: "text", text: "Let me check." },
							{ type: "toolCall", id: "call_1", name: "bash", arguments: { command: "ls" }, thoughtSignature: "tsig" },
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
						timestamp: 4,
						content: [{ type: "text", text: "file1.ts\nfile2.ts" }],
					} as any,
				],
			},
			{
				sourceEntry: { id: "u2", parentId: "t1", timestamp: "2026-12-26T00:00:04Z", type: "message", message: {} } as any,
				messages: [
					{
						role: "user",
						timestamp: 5,
						content: [
							{ type: "text", text: "See screenshot" },
							{ type: "image", data: fakePng, mimeType: "image/png" },
						],
					},
				],
			},
			{
				sourceEntry: { id: "b_excluded", parentId: "u2", timestamp: "2026-12-26T00:00:05Z", type: "message", message: {} } as any,
				messages: [
					{
						role: "bashExecution",
						command: "echo secret",
						output: "secret",
						exitCode: 0,
						cancelled: false,
						truncated: false,
						excludeFromContext: true,
						timestamp: 6,
					} as any,
				],
			},
			{
				sourceEntry: { id: "b_included", parentId: "b_excluded", timestamp: "2026-12-26T00:00:06Z", type: "message", message: {} } as any,
				messages: [
					{
						role: "bashExecution",
						command: "git status",
						output: "clean",
						exitCode: 0,
						cancelled: false,
						truncated: false,
						timestamp: 7,
					} as any,
				],
			},
			{
				sourceEntry: { id: "cmp1", parentId: "b_included", timestamp: "2026-12-26T00:00:07Z", type: "compaction", summary: "old summary", firstKeptEntryId: "u1", tokensBefore: 5000 } as any,
				messages: [
					{ role: "system", content: "checkpoint", timestamp: 8 } as any,
					{ role: "compactionSummary", summary: "old summary", tokensBefore: 5000, timestamp: 8 } as any,
				],
			},
		]);

		const snap = serializeProjection(projection, {
			sessionId: "sess-1",
			contextWindow: 1_000_000,
			now: () => "2026-12-26T12:00:00.000Z",
		});

		assert.equal(snap.file.version, 1);
		assert.equal(snap.file.sessionId, "sess-1");
		// System message and excludeFromContext bashExecution are skipped
		assert.deepEqual(snap.orderedIds, ["u1", "a1", "t1", "u2", "b_included", "cmp1"]);

		// Assistant strips thinking blocks, sets hasThinking, preserves toolCall
		const a1 = snap.recordsById.get("a1")!.entry;
		assert.equal(a1.hasThinking, true);
		assert.deepEqual(a1.toolCallIds, ["call_1"]);
		assert.deepEqual(a1.content, [
			{ type: "text", text: "Let me check." },
			{ type: "toolCall", id: "call_1", name: "bash", arguments: { command: "ls" } },
		]);

		// Single-text toolResult collapses cleanly to string
		const t1 = snap.recordsById.get("t1")!.entry;
		assert.equal(t1.content, "file1.ts\nfile2.ts");
		assert.equal(t1.toolCallId, "call_1");
		assert.equal(t1.toolName, "bash");

		// Image replaced with compact image_ref and stored in imagesByRef
		const u2 = snap.recordsById.get("u2")!.entry;
		assert.deepEqual(u2.content, [
			{ type: "text", text: "See screenshot" },
			{ type: "image_ref", ref: "u2:1", mimeType: "image/png", bytes: estimateBase64Bytes(fakePng) },
		]);
		assert.equal(snap.imagesByRef.get("u2:1")?.data, fakePng);

		// Read-only roles
		assert.equal(snap.recordsById.get("b_included")!.entry.editable, false);
		assert.equal(snap.recordsById.get("b_included")!.entry.omittable, true);
		assert.equal(snap.recordsById.get("cmp1")!.entry.editable, false);
		assert.equal(snap.recordsById.get("cmp1")!.entry.omittable, false);
	});

	it("keeps projectionSignature stable across different updatedAt timestamps", () => {
		const projection = makeProjection([
			{
				sourceEntry: { id: "u1", parentId: null, timestamp: "2026-12-26T00:00:01Z", type: "message", message: { role: "user", content: "hi", timestamp: 1 } } as any,
				messages: [{ role: "user", content: "hi", timestamp: 1 }],
			},
		]);

		const s1 = serializeProjection(projection, {
			sessionId: "sess-1",
			contextWindow: 200_000,
			now: () => "2026-12-26T12:00:00.000Z",
		});
		const s2 = serializeProjection(projection, {
			sessionId: "sess-1",
			contextWindow: 200_000,
			now: () => "2026-12-26T12:05:00.000Z",
		});

		assert.equal(s1.projectionSignature, s2.projectionSignature);
		assert.notEqual(s1.fileHash, s2.fileHash);
	});
});
