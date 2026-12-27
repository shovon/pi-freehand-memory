import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SessionEntry } from "@earendil-works/pi-coding-agent";
import {
	computeSessionUsageStats,
	formatCompactTokens,
	formatElapsed,
	formatMeterLine,
	getPressureWarning,
} from "../src/meter.ts";

describe("meter", () => {
	it("aggregates assistant, toolResult, and cache_warm UsageEntry without double-counting reasoning", () => {
		const entries: SessionEntry[] = [
			{
				type: "message",
				id: "a1",
				parentId: null,
				timestamp: "2026-12-26T10:00:00.000Z",
				message: {
					role: "assistant",
					api: "anthropic-messages",
					provider: "anthropic",
					model: "claude-opus-5-5",
					stopReason: "toolUse",
					content: [],
					timestamp: Date.parse("2026-12-26T10:00:00.000Z"),
					usage: {
						input: 1000,
						output: 500, // already includes reasoning: 300
						reasoning: 300,
						cacheRead: 8000,
						cacheWrite: 1000,
						totalTokens: 10500,
						cost: { input: 0.01, output: 0.02, cacheRead: 0.01, cacheWrite: 0.02, total: 0.06 },
					},
				} as any,
			},
			{
				type: "message",
				id: "t1",
				parentId: "a1",
				timestamp: "2026-12-26T10:01:00.000Z",
				message: {
					role: "toolResult",
					toolCallId: "c1",
					toolName: "custom",
					isError: false,
					content: [{ type: "text", text: "ok" }],
					timestamp: Date.parse("2026-12-26T10:01:00.000Z"),
					usage: {
						input: 200,
						output: 100,
						cacheRead: 0,
						cacheWrite: 0,
						totalTokens: 300,
						cost: { input: 0.001, output: 0.001, cacheRead: 0, cacheWrite: 0, total: 0.002 },
					},
				} as any,
			},
			{
				type: "usage",
				id: "u_warm",
				parentId: "t1",
				timestamp: "2026-12-26T10:02:00.000Z",
				kind: "cache_warm",
				provider: "anthropic",
				model: "claude-opus-5-5",
				usage: {
					input: 0,
					output: 0,
					cacheRead: 9800,
					cacheWrite: 0,
					totalTokens: 9800,
					cost: { input: 0, output: 0, cacheRead: 0.018, cacheWrite: 0, total: 0.018 },
				},
			},
		];

		const stats = computeSessionUsageStats(
			entries,
			entries,
			Date.parse("2026-12-26T10:00:30.000Z"),
			Date.parse("2026-12-26T10:03:24.000Z"),
		);

		assert.equal(stats.turns, 1);
		assert.equal(stats.output, 600); // NOT 900
		assert.equal(stats.cacheRead, 17800);
		assert.equal(stats.totalInput, 20000);
		assert.equal(Number(stats.cacheHitPercent!.toFixed(1)), 89.0);
		assert.equal(Number(stats.costTotal.toFixed(3)), 0.08);
		assert.equal(formatElapsed(stats.elapsedMs), "3.4 min");

		const line = formatMeterLine({
			stats,
			contextTokens: 48210,
			contextWindow: 1_000_000,
			isEstimatedContext: false,
			transcriptPath: "/tmp/t.json",
		});
		assert.equal(
			line,
			"[freehand] turn 1 | context 48,210 / 1,000,000 (4.8%) | session in 20,000 (cached 17,800, 89.0%) out 600 | $0.08 | 3.4 min | transcript: /tmp/t.json",
		);
	});

	it("prefixes estimated context with ~ and appends pressure warnings at 70%, 85%, 95%", () => {
		const stats = computeSessionUsageStats([], [], 0, 45_000);
		const line = formatMeterLine({
			stats,
			contextTokens: 860_000,
			contextWindow: 1_000_000,
			isEstimatedContext: true,
			transcriptPath: "/tmp/t.json",
			heaviestEntries: [
				{ id: "u1", estTokens: 4800 },
				{ id: "t4", estTokens: 3200 },
				{ id: "u3", estTokens: 2100 },
				{ id: "t1", estTokens: 900 },
			],
		});
		assert.match(line, /context ~860,000 \/ 1,000,000 \(86\.0%\)/);
		assert.match(line, /CRITICAL CONTEXT/);
		assert.match(line, /heaviest: u1\(4\.8k\), t4\(3\.2k\), u3\(2\.1k\)/);
		assert.doesNotMatch(line, /t1\(/);

		const lineBelowCritical = formatMeterLine({
			stats,
			contextTokens: 750_000,
			contextWindow: 1_000_000,
			isEstimatedContext: false,
			transcriptPath: "/tmp/t.json",
			heaviestEntries: [{ id: "u1", estTokens: 4800 }],
		});
		assert.match(lineBelowCritical, /HIGH CONTEXT/);
		assert.doesNotMatch(lineBelowCritical, /heaviest:/);

		assert.equal(getPressureWarning(69.9), undefined);
		assert.match(getPressureWarning(70)!, /HIGH CONTEXT/);
		assert.match(getPressureWarning(85)!, /CRITICAL CONTEXT/);
		assert.match(getPressureWarning(95)!, /IMMINENT OVERFLOW/);
		assert.equal(formatCompactTokens(48200), "48.2k");
		assert.equal(formatCompactTokens(1_000_000), "1M");
		assert.equal(formatElapsed(7_320_000), "2h 2m");
	});
});
