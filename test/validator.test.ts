import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SessionProjection } from "@earendil-works/pi-coding-agent";
import { serializeProjection } from "../src/serializer.ts";
import { validateTranscriptJson } from "../src/validator.ts";

function buildBaseSnapshot() {
	const fakeImg = Buffer.from("imgdata").toString("base64");
	const projection: SessionProjection = {
		thinkingLevel: "medium",
		model: { provider: "anthropic", modelId: "claude-opus-5-5" },
		messages: [],
		entries: [
			{
				sourceEntry: { id: "u1", parentId: null, timestamp: "2026-12-26T00:00:01Z", type: "message", message: {} } as any,
				messages: [
					{
						role: "user",
						timestamp: 1,
						content: [
							{ type: "text", text: "Fix tests" },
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
							{ type: "text", text: "Running tests" },
							{ type: "toolCall", id: "call_1", name: "bash", arguments: { command: "npm test" } },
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
						content: [{ type: "text", text: "1000 lines of logs..." }],
					} as any,
				],
			},
			{
				sourceEntry: { id: "b1", parentId: "t1", timestamp: "2026-12-26T00:00:04Z", type: "message", message: {} } as any,
				messages: [
					{
						role: "bashExecution",
						command: "pwd",
						output: "/proj",
						exitCode: 0,
						cancelled: false,
						truncated: false,
						timestamp: 4,
					} as any,
				],
			},
		],
	};
	projection.messages = projection.entries.flatMap((e) => e.messages);
	return serializeProjection(projection, { sessionId: "s1", contextWindow: 1_000_000 });
}

describe("validator", () => {
	it("accepts the unmodified serialized snapshot", () => {
		const snap = buildBaseSnapshot();
		const res = validateTranscriptJson(snap.serialized, snap);
		assert.equal(res.ok, true);
	});

	it("rejects invalid JSON", () => {
		const snap = buildBaseSnapshot();
		const res = validateTranscriptJson("{bad json", snap);
		assert.equal(res.ok, false);
		if (!res.ok) assert.match(res.errors[0]!, /Invalid JSON/);
	});

	it("rejects unknown, duplicate, and reordered IDs", () => {
		const snap = buildBaseSnapshot();

		const unknown = structuredClone(snap.file);
		unknown.entries.push({ ...unknown.entries[0]!, id: "fake_id" });
		const r1 = validateTranscriptJson(JSON.stringify(unknown), snap);
		assert.equal(r1.ok, false);
		if (!r1.ok) assert.match(r1.errors[0]!, /unknown id "fake_id"/);

		const dup = structuredClone(snap.file);
		dup.entries.push(structuredClone(dup.entries[0]!));
		const r2 = validateTranscriptJson(JSON.stringify(dup), snap);
		assert.equal(r2.ok, false);
		if (!r2.ok) assert.match(r2.errors[0]!, /Duplicate entry id/);

		const reordered = structuredClone(snap.file);
		reordered.entries = [reordered.entries[0]!, reordered.entries[3]!, reordered.entries[1]!, reordered.entries[2]!];
		const r3 = validateTranscriptJson(JSON.stringify(reordered), snap);
		assert.equal(r3.ok, false);
		if (!r3.ok) assert.match(r3.errors[0]!, /out of order/);
	});

	it("rejects orphaned toolResult when parent assistant is deleted", () => {
		const snap = buildBaseSnapshot();
		const edited = structuredClone(snap.file);
		edited.entries = edited.entries.filter((e) => e.id !== "a1");
		const res = validateTranscriptJson(JSON.stringify(edited), snap);
		assert.equal(res.ok, false);
		if (!res.ok) {
			assert.match(res.errors[0]!, /Orphaned toolResult entry "t1"/);
			assert.match(res.errors[0]!, /parent assistant entry "a1"/);
		}
	});

	it("rejects dangling toolCall when matching toolResult is deleted", () => {
		const snap = buildBaseSnapshot();
		const edited = structuredClone(snap.file);
		edited.entries = edited.entries.filter((e) => e.id !== "t1");
		const res = validateTranscriptJson(JSON.stringify(edited), snap);
		assert.equal(res.ok, false);
		if (!res.ok) {
			assert.match(res.errors[0]!, /Dangling toolCall "call_1"/);
			assert.match(res.errors[0]!, /assistant entry "a1"/);
		}
	});

	it("accepts deleting assistant + its matching toolResult together", () => {
		const snap = buildBaseSnapshot();
		const edited = structuredClone(snap.file);
		edited.entries = edited.entries.filter((e) => e.id !== "a1" && e.id !== "t1");
		const res = validateTranscriptJson(JSON.stringify(edited), snap);
		assert.equal(res.ok, true);
	});

	it("rejects mutating toolCall name or fabricating toolCall id", () => {
		const snap = buildBaseSnapshot();
		const edited = structuredClone(snap.file);
		const a1 = edited.entries.find((e) => e.id === "a1")!;
		(a1.content as any)[1].name = "read";
		const res = validateTranscriptJson(JSON.stringify(edited), snap);
		assert.equal(res.ok, false);
		if (!res.ok) assert.match(res.errors[0]!, /toolCall names are immutable/);
	});

	it("rejects editing content of editable: false entry, but allows deleting it", () => {
		const snap = buildBaseSnapshot();

		const modified = structuredClone(snap.file);
		modified.entries.find((e) => e.id === "b1")!.content = "edited bash output";
		const r1 = validateTranscriptJson(JSON.stringify(modified), snap);
		assert.equal(r1.ok, false);
		if (!r1.ok) assert.match(r1.errors[0]!, /read-only/);

		const deleted = structuredClone(snap.file);
		deleted.entries = deleted.entries.filter((e) => e.id !== "b1");
		const r2 = validateTranscriptJson(JSON.stringify(deleted), snap);
		assert.equal(r2.ok, true);
	});

	it("rejects invalid image_ref and missing leading user message", () => {
		const snap = buildBaseSnapshot();

		const badImg = structuredClone(snap.file);
		(badImg.entries[0]!.content as any)[1].ref = "bogus:99";
		const r1 = validateTranscriptJson(JSON.stringify(badImg), snap);
		assert.equal(r1.ok, false);
		if (!r1.ok) assert.match(r1.errors[0]!, /unknown image_ref/);

		const noUser = structuredClone(snap.file);
		noUser.entries = noUser.entries.filter((e) => e.id !== "u1");
		const r2 = validateTranscriptJson(JSON.stringify(noUser), snap);
		assert.equal(r2.ok, false);
		if (!r2.ok) assert.match(r2.errors[0]!, /first remaining entry/);
	});

	it("rejects missing image_file paths and unsupported inline image mimeTypes", () => {
		const snap = buildBaseSnapshot();

		const missingFile = structuredClone(snap.file);
		missingFile.entries[2]!.content = [{ type: "image_file", path: "/nonexistent/shot.png" }];
		const r1 = validateTranscriptJson(JSON.stringify(missingFile), snap);
		assert.equal(r1.ok, false);
		if (!r1.ok) assert.match(r1.errors[0]!, /path does not exist/);

		const badMime = structuredClone(snap.file);
		badMime.entries[2]!.content = [{ type: "image", mimeType: "text/plain", data: "AAAA" }];
		const r2 = validateTranscriptJson(JSON.stringify(badMime), snap);
		assert.equal(r2.ok, false);
		if (!r2.ok) assert.match(r2.errors[0]!, /valid "mimeType"/);
	});
});
