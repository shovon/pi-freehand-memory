import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export type ProviderId = "anthropic" | "openai" | "google";
export type HarnessId = "pi-control" | "pi-freehand-memory" | "pi-freehand-full";

export const ALL_HARNESSES: readonly HarnessId[] = [
	"pi-control",
	"pi-freehand-memory",
	"pi-freehand-full",
];

export interface ModelPrice {
	/** USD per 1M uncached input tokens. */
	input: number;
	/** USD per 1M cache-read input tokens. */
	cached: number;
	/** USD per 1M cache-write input tokens (0 if vendor does not bill writes separately). */
	caching: number;
	/** USD per 1M output tokens (including thinking/reasoning tokens). */
	output: number;
}

export interface ModelSpec {
	provider: ProviderId;
	model: string;
	price: ModelPrice;
	label: string;
	/** True when this model must be declared in Pi's models.json (not in Pi 1.5.2 static catalog). */
	requiresCustomModelEntry?: boolean;
}

/**
 * Frontier models matching ai-agent-library/benchmarks/freehand-vs-vercel (aligned with
 * microsoft/FreeHand PRICING table) so spend numbers are directly comparable.
 */
export const MODEL_PRESETS: Record<string, ModelSpec> = {
	"claude-opus-5-5": {
		provider: "anthropic",
		model: "claude-opus-5-5",
		price: { input: 4, cached: 0.2, caching: 5, output: 20 },
		label: "Claude Opus 5.5",
	},
	"gpt-6-astra": {
		provider: "openai",
		model: "gpt-6-astra",
		price: { input: 10, cached: 1.0, caching: 12.5, output: 50 },
		label: "GPT-6-astra",
	},
	"gemini-4-carbon": {
		provider: "google",
		model: "gemini-4-carbon",
		price: { input: 2.0, cached: 0.1, caching: 2.0, output: 10.0 },
		label: "Gemini 4 Carbon",
		requiresCustomModelEntry: true,
	},
	"gpt-5.4-mini": {
		provider: "openai",
		model: "gpt-5.4-mini",
		price: { input: 0.6, cached: 0.06, caching: 0.6, output: 2.4 },
		label: "GPT-5.4-mini (smoke)",
	},
	"gemini-3.8-flash": {
		provider: "google",
		model: "gemini-3.8-flash",
		price: { input: 0.5, cached: 0.05, caching: 0.5, output: 3.0 },
		label: "Gemini 3.8 Flash (smoke)",
	},
};

export function normalizeProvider(raw: string): ProviderId {
	const lower = raw.trim().toLowerCase();
	if (lower === "gemini" || lower === "google") return "google";
	if (lower === "anthropic") return "anthropic";
	if (lower === "openai") return "openai";
	throw new Error(`Unsupported provider "${raw}". Expected: anthropic, openai, or google.`);
}

export function resolveModelSpec(spec: string): ModelSpec {
	const trimmed = spec.trim();
	if (trimmed.includes("/")) {
		const [rawProvider, ...rest] = trimmed.split("/");
		const provider = normalizeProvider(rawProvider!);
		const modelName = rest.join("/");
		if (MODEL_PRESETS[modelName]) {
			return { ...MODEL_PRESETS[modelName]!, provider };
		}
		const fallbackPreset = Object.values(MODEL_PRESETS).find((p) => p.provider === provider)!;
		return {
			provider,
			model: modelName,
			price: fallbackPreset.price,
			label: modelName,
		};
	}
	if (MODEL_PRESETS[trimmed]) {
		return MODEL_PRESETS[trimmed]!;
	}
	throw new Error(
		`Unknown model "${spec}". Pass a preset (${Object.keys(MODEL_PRESETS).join(", ")}) or "<provider>/<model>".`,
	);
}

/** Load key=value pairs from .env without overriding existing process.env variables. */
export function loadDotEnv(candidates: string[] = [".env", "../.env", "../../ai-agent-library/.env"]): void {
	for (const rel of candidates) {
		const full = resolve(rel);
		if (!existsSync(full)) continue;
		const text = readFileSync(full, "utf8");
		for (const rawLine of text.split(/\r?\n/)) {
			const line = rawLine.trim();
			if (!line || line.startsWith("#")) continue;
			const eq = line.indexOf("=");
			if (eq <= 0) continue;
			const key = line.slice(0, eq).trim();
			let val = line.slice(eq + 1).trim();
			if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
				val = val.slice(1, -1);
			}
			if (!(key in process.env)) {
				process.env[key] = val;
			}
		}
	}
}
