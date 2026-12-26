import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import type { ExtensionAPI, SessionEntry, SessionProjection } from "@earendil-works/pi-coding-agent";
import piFreehandExtension from "../src/index.ts";
import { FREEHAND_EDIT_CUSTOM_TYPE, FREEHAND_VALIDATION_ERROR_CUSTOM_TYPE } from "../src/types.ts";

function createHarness(options: {
	sessionId?: string;
	persisted?: boolean;
	flags?: Record<string, boolean | string>;
	initialEntries?: SessionProjection["entries"];
}) {
	const tempRoot = mkdtempSync(join(tmpdir(), "pi-freehand-memory-test-"));
	const sessionId = options.sessionId ?? "test-session-1";
	const handlers = new Map<string, Array<(...args: any[]) => any>>();
	const flags = new Map<string, boolean | string>();
	const commands = new Map<string, any>();
	const notifications: Array<{ msg: string; type?: string }> = [];
	const statuses = new Map<string, string | undefined>();
	let activeTools = ["read", "bash", "edit", "write"];
	const appendedCustomEntries: Array<{ customType: string; data: unknown }> = [];

	const projEntries: SessionProjection["entries"] = options.initialEntries ?? [
		{
			sourceEntry: { id: "u1", parentId: null, timestamp: "2026-12-26T00:00:01Z", type: "message", message: { role: "user", content: "Inspect logs", timestamp: 1 } } as any,
			messages: [{ role: "user", content: "Inspect logs", timestamp: 1 }],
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
					usage: { input: 100, output: 50, cacheRead: 400, cacheWrite: 0, totalTokens: 550, cost: { input: 0.01, output: 0.01, cacheRead: 0.001, cacheWrite: 0, total: 0.021 } },
					content: [
						{ type: "text", text: "Reading log" },
						{ type: "toolCall", id: "call_1", name: "bash", arguments: { command: "cat log" } },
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
					content: [{ type: "text", text: "X".repeat(8000) }],
				} as any,
			],
		},
	];

	const pi = {
		on(event: string, handler: (...args: any[]) => any) {
			const list = handlers.get(event) ?? [];
			list.push(handler);
			handlers.set(event, list);
			return () => {};
		},
		registerFlag(name: string, opts: { default?: boolean | string }) {
			if (options.flags && name in options.flags) {
				flags.set(name, options.flags[name]!);
			} else if (opts.default !== undefined) {
				flags.set(name, opts.default);
			}
		},
		getFlag(name: string) {
			return flags.get(name);
		},
		registerCommand(name: string, opts: any) {
			commands.set(name, opts);
		},
		getActiveTools: () => [...activeTools],
		setActiveTools: (tools: string[]) => {
			activeTools = [...tools];
		},
		getSettings: () => ({ compaction: { enabled: true } }),
		appendEntry(customType: string, data?: unknown) {
			appendedCustomEntries.push({ customType, data });
		},
	} as unknown as ExtensionAPI;

	piFreehandExtension(pi);

	const branchEntries: SessionEntry[] = projEntries.map((e) => e.sourceEntry);
	const ctx: any = {
		hasUI: true,
		mode: "tui",
		cwd: tempRoot,
		model: { provider: "anthropic", id: "claude-opus-5-5", contextWindow: 1_000_000 },
		ui: {
			notify(msg: string, type?: string) {
				notifications.push({ msg, type });
			},
			setStatus(key: string, text: string | undefined) {
				statuses.set(key, text);
			},
		},
		getContextUsage: () => ({ tokens: 2500, contextWindow: 1_000_000, percent: 0.25 }),
		sessionManager: {
			getSessionDir: () => tempRoot,
			getSessionId: () => sessionId,
			getSessionFile: () => (options.persisted === false ? undefined : join(tempRoot, `${sessionId}.jsonl`)),
			getEntries: () => branchEntries,
			getBranch: () => branchEntries,
			buildContextEntries: () => branchEntries,
			buildSessionProjection: (): SessionProjection => ({
				entries: projEntries,
				messages: projEntries.flatMap((e) => e.messages),
				thinkingLevel: "high",
				model: { provider: "anthropic", modelId: "claude-opus-5-5" },
			}),
		},
	};

	const emit = async (eventName: string, event: any) => {
		const list = handlers.get(eventName) ?? [];
		let lastResult: any;
		for (const fn of list) {
			const res = await fn(event, ctx);
			if (res !== undefined) lastResult = res;
		}
		return lastResult;
	};

	return {
		tempRoot,
		sessionId,
		pi,
		ctx,
		emit,
		commands,
		notifications,
		statuses,
		appendedCustomEntries,
		getActiveTools: () => activeTools,
		cleanup: () => rmSync(tempRoot, { recursive: true, force: true }),
	};
}

describe("extension lifecycle", () => {
	it("materializes transcript, injects static prompt section, attaches meter once per parallel tool batch while preserving structuredContent, and commits model edits at turn_end", async () => {
		const h = createHarness({ persisted: true });
		try {
			await h.emit("session_start", { type: "session_start", reason: "startup" });

			const transcriptPath = join(h.tempRoot, ".freehand", h.sessionId, "transcript.json");
			assert.equal(existsSync(transcriptPath), true);

			// Static system prompt section
			const beforeEvent: any = {
				type: "before_agent_start",
				messageType: "user",
				prompt: "Trim logs",
				systemPrompt: "",
				systemPromptOptions: { sections: {} },
			};
			await h.emit("before_agent_start", beforeEvent);
			assert.ok(beforeEvent.systemPromptOptions.sections["freehand"].includes(transcriptPath));

			await h.emit("turn_start", { type: "turn_start", turnIndex: 0, timestamp: Date.now() });

			// Simulate parallel batch of 2 tool calls
			await h.emit("message_end", {
				type: "message_end",
				message: {
					role: "assistant",
					content: [
						{ type: "toolCall", id: "c_a", name: "bash", arguments: {} },
						{ type: "toolCall", id: "c_b", name: "bash", arguments: {} },
					],
				},
			});

			// First tool result in batch -> no meter yet
			const r1 = await h.emit("tool_result", {
				type: "tool_result",
				toolCallId: "c_a",
				toolName: "bash",
				input: {},
				content: [{ type: "text", text: "out1" }],
				isError: false,
			});
			assert.equal(r1, undefined);

			// Nested tool result -> ignored
			const rNested = await h.emit("tool_result", {
				type: "tool_result",
				toolCallId: "c_b/0",
				parentToolCallId: "c_b",
				toolName: "read",
				input: {},
				content: [{ type: "text", text: "nested" }],
				isError: false,
			});
			assert.equal(rNested, undefined);

			// Final tool result in batch -> meter appended & structuredContent preserved
			const r2 = await h.emit("tool_result", {
				type: "tool_result",
				toolCallId: "c_b",
				toolName: "bash",
				input: {},
				content: [{ type: "text", text: "edited transcript" }],
				structuredContent: { ok: true },
				isError: false,
			});
			assert.equal(r2.content.length, 2);
			assert.match(r2.content[1].text, /\[freehand\] turn /);
			assert.deepEqual(r2.structuredContent, { ok: true });

			// Simulate model editing transcript.json during bash
			const raw = JSON.parse(readFileSync(transcriptPath, "utf8"));
			raw.entries.find((e: any) => e.id === "t1").content = "[pruned: 8KB log]";
			writeFileSync(transcriptPath, JSON.stringify(raw, null, 2));

			const turnEndRes = await h.emit("turn_end", {
				type: "turn_end",
				turnIndex: 0,
				outcome: "completed",
				entries: [],
				continue: false,
				message: {},
				toolResults: [{ role: "toolResult" }],
				messageEntryId: "a2",
				toolResultEntryIds: ["t2"],
				context: { contextEntries: [], contextMessages: [], llmMessages: [], pendingMessages: [], canContinue: true },
			});

			assert.ok(turnEndRes);
			assert.equal(turnEndRes.entries.length, 2);
			assert.deepEqual(turnEndRes.entries[0], {
				type: "context_edit",
				targetId: "t1",
				replacement: { content: [{ type: "text", text: "[pruned: 8KB log]" }] },
			});
			assert.equal(turnEndRes.entries[1].type, "custom");
			assert.equal(turnEndRes.entries[1].customType, FREEHAND_EDIT_CUSTOM_TYPE);
		} finally {
			h.cleanup();
		}
	});

	it("restores transcript.last_good.json and returns validation error CustomMessageEntryDraft on corrupted edit", async () => {
		const h = createHarness({ persisted: true });
		try {
			await h.emit("session_start", { type: "session_start", reason: "startup" });
			const transcriptPath = join(h.tempRoot, ".freehand", h.sessionId, "transcript.json");
			const original = readFileSync(transcriptPath, "utf8");

			await h.emit("turn_start", { type: "turn_start", turnIndex: 0, timestamp: Date.now() });
			writeFileSync(transcriptPath, "{ broken json !!!");

			const res = await h.emit("turn_end", {
				type: "turn_end",
				turnIndex: 0,
				outcome: "completed",
				entries: [],
				continue: false,
				message: {},
				toolResults: [{ role: "toolResult" }],
				messageEntryId: "a2",
				toolResultEntryIds: ["t2"],
				context: { contextEntries: [], contextMessages: [], llmMessages: [], pendingMessages: [], canContinue: true },
			});

			// Rolled back on disk
			assert.equal(readFileSync(transcriptPath, "utf8"), original);
			// Validation feedback message injected
			assert.equal(res.entries.length, 1);
			assert.equal(res.entries[0].type, "custom_message");
			assert.equal(res.entries[0].customType, FREEHAND_VALIDATION_ERROR_CUSTOM_TYPE);
			assert.equal(res.entries[0].display, false);
			assert.match(res.entries[0].content, /Invalid JSON syntax/);
		} finally {
			h.cleanup();
		}
	});

	it("enforces compaction policies and cleans up ephemeral sidecar on shutdown", async () => {
		const h = createHarness({
			persisted: false,
			sessionId: "ephemeral-test-cleanup",
			flags: { "freehand-overflow": "strict" },
		});
		try {
			await h.emit("session_start", { type: "session_start", reason: "startup" });
			assert.deepEqual(h.getActiveTools(), ["read", "bash", "edit", "write"]);

			const thresholdRes = await h.emit("session_before_compact", {
				type: "session_before_compact",
				reason: "threshold",
			});
			assert.deepEqual(thresholdRes, { cancel: true });

			const overflowRes = await h.emit("session_before_compact", {
				type: "session_before_compact",
				reason: "overflow",
			});
			assert.deepEqual(overflowRes, { cancel: true });

			const manualRes = await h.emit("session_before_compact", {
				type: "session_before_compact",
				reason: "manual",
			});
			assert.equal(manualRes, undefined);

			const ephemeralDir = join(tmpdir(), "pi-freehand-memory-ephemeral-test-cleanup");
			assert.equal(existsSync(ephemeralDir), true);

			await h.emit("session_shutdown", { type: "session_shutdown", reason: "quit" });
			assert.equal(existsSync(ephemeralDir), false);
		} finally {
			h.cleanup();
		}
	});
});
