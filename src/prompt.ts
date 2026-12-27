/**
 * Build the static `freehand` system prompt section.
 *
 * IMPORTANT: This text must remain 100% static for the duration of a session (no turn counters,
 * timestamps, or token counts) so provider prompt caches and continuation state stay hot.
 */
export function buildFreehandPromptSection(transcriptPath: string): string {
	return [
		"Automatic context compaction is disabled. You own your context window.",
		"",
		`Your live conversation transcript is mirrored at: ${transcriptPath}`,
		"Use your shell or file tools (e.g. bash with python3, jq, or node) whenever you want to inspect or rewrite your transcript file.",
		"",
		"How transcript self-management works:",
		"- `transcript.json` contains `{ version: 1, sessionId, stats, entries }`. Each item in `entries` has `id`, `role`, `editable`, `omittable`, `estTokens`, and `content`.",
		"- To drop obsolete history, delete items from `entries`. To compress bulky outputs (such as large `toolResult` logs), edit their `content` in place while keeping `id` unchanged.",
		'- To attach an image (such as a screenshot) into the latest `toolResult` (or `user`) entry’s `content` array, add `{"type": "image_file", "path": "/abs/path.png"}` (or `{"type": "image", "mimeType": "image/png", "data": "<base64>"}`).',
		"- Pairing & order rules: preserve relative order, do not invent new `id`s, keep the first remaining entry as a `user` (or `custom`) message, and never orphan a `toolResult` (if you remove an `assistant` entry or a `toolCall` block, remove its matching `toolResult` entries too).",
		"- Edits take effect on the next turn. If an edit fails validation, `transcript.json` is automatically restored from `transcript.last_good.json` and the exact validation error is reported to you.",
		"- A `[freehand]` resource meter is appended to tool outputs showing context usage, cache hit rate, cost, and elapsed time. Avoid editing early turns when context pressure is low, because editing earlier history invalidates prompt caching from the first modified entry onward.",
	].join("\n");
}
