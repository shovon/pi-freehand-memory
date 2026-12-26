import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import { buildUndoDraftsFromBranch, validateAndDiffTranscript } from "../src/diff.ts";
import { estimateProjectionTokens, serializeProjection } from "../src/serializer.ts";
import { FREEHAND_EDIT_CUSTOM_TYPE } from "../src/types.ts";

async function tryLoadPiCodingAgent(): Promise<any | null> {
	const candidates: string[] = [];
	if (process.env.PI_CODING_AGENT_PATH) {
		candidates.push(process.env.PI_CODING_AGENT_PATH);
	}
	candidates.push(
		join(
			homedir(),
			".pi",
			"agent",
			"install",
			"releases",
			"1.5.2",
			"node_modules",
			"@earendil-works",
			"pi-coding-agent",
			"dist",
			"index.js",
		),
	);

	for (const candidate of candidates) {
		try {
			if (existsSync(candidate)) {
				return await import(pathToFileURL(candidate).href);
			}
		} catch {
			// Try next candidate or skip gracefully.
		}
	}
	return null;
}

describe("Pi SessionManager integration", () => {
	it("round-trips ContextEditEntry edits, /tree time-travel restoration, and undo against real SessionManager.inMemory()", async (t) => {
		const pi = await tryLoadPiCodingAgent();
		if (!pi) {
			t.skip("Local @earendil-works/pi-coding-agent runtime not accessible in this environment");
			return;
		}

		const sm = pi.SessionManager.inMemory("/tmp/pi-freehand-memory-int");
		const u1Id = sm.appendMessage({ role: "user", content: "Run full build", timestamp: 1000 });
		const a1Id = sm.appendMessage({
			role: "assistant",
			api: "anthropic-messages",
			provider: "anthropic",
			model: "claude-opus-5-5",
			stopReason: "toolUse",
			timestamp: 1001,
			usage: {
				input: 500,
				output: 100,
				cacheRead: 0,
				cacheWrite: 0,
				totalTokens: 600,
				cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
			},
			content: [
				{ type: "thinking", thinking: "plan build", thinkingSignature: "sig_1" },
				{ type: "text", text: "Running build..." },
				{ type: "toolCall", id: "call_build", name: "bash", arguments: { command: "npm run build" } },
			],
		});
		const t1Id = sm.appendMessage({
			role: "toolResult",
			toolCallId: "call_build",
			toolName: "bash",
			isError: false,
			timestamp: 1002,
			content: [{ type: "text", text: "BUILD_LINE\n".repeat(1000) }],
		});

		const beforeProj = sm.buildSessionProjection();
		const beforeTokens = estimateProjectionTokens(beforeProj);
		const snap = serializeProjection(beforeProj, { sessionId: sm.getSessionId(), contextWindow: 1_000_000 });

		// Model compresses huge build log in transcript.json
		const edited = structuredClone(snap.file);
		edited.entries.find((e) => e.id === t1Id)!.content = "[pruned: 1000 build lines, exit 0]";

		const diff = validateAndDiffTranscript(JSON.stringify(edited), snap);
		assert.equal(diff.ok, true);
		if (!diff.ok || !diff.changed) return;

		// Commit ContextEditEntry + audit entry onto SessionManager
		for (const draft of diff.drafts) {
			sm.appendContextEdit(draft.targetId, draft.replacement);
		}
		sm.appendCustomEntry(FREEHAND_EDIT_CUSTOM_TYPE, {
			timestamp: new Date().toISOString(),
			source: "model",
			omittedIds: diff.omittedIds,
			editedIds: diff.editedIds,
			estimatedTokensBefore: diff.estimatedTokensBefore,
			estimatedTokensAfter: diff.estimatedTokensAfter,
		});

		const afterProj = sm.buildSessionProjection();
		const afterTokens = estimateProjectionTokens(afterProj);
		assert.ok(afterTokens < beforeTokens / 5, `expected major token drop (${beforeTokens} -> ${afterTokens})`);

		// Verify untouched assistant entry kept its thinking block intact!
		const assistantAfter = afterProj.messages.find((m: any) => m.role === "assistant");
		assert.ok(assistantAfter.content.some((b: any) => b.type === "thinking" && b.thinkingSignature === "sig_1"));

		// Verify /tree time-travel before the edit restores original toolResult
		const leafAfterEdit = sm.getLeafId();
		sm.branch(t1Id);
		const preEditProj = sm.buildSessionProjection();
		assert.equal(estimateProjectionTokens(preEditProj), beforeTokens);

		// Jump back to post-edit leaf and verify undo restores original toolResult
		sm.branch(leafAfterEdit);
		const undo = buildUndoDraftsFromBranch(sm.getBranch());
		assert.equal(undo.found, true);
		if (!undo.found) return;
		for (const draft of undo.drafts) {
			sm.appendContextEdit(draft.targetId, draft.replacement);
		}

		const afterUndoProj = sm.buildSessionProjection();
		assert.equal(estimateProjectionTokens(afterUndoProj), beforeTokens);
		assert.equal(afterUndoProj.entries.find((e: any) => e.sourceEntry.id === u1Id)?.sourceEntry.id, u1Id);
		assert.equal(afterUndoProj.entries.find((e: any) => e.sourceEntry.id === a1Id)?.sourceEntry.id, a1Id);
	});
});
