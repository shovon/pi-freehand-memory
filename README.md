# pi-freehand-memory

A **daily-driver quality**, **model-agnostic** Pi extension that replicates [Freehand](https://github.com/microsoft/FreeHand)’s self-managed memory model inside [Pi](https://github.com/earendil-works/pi) (`@earendil-works/pi-coding-agent` `>= 1.5.2`).

Following Freehand’s core thesis (*“The Bitter Lesson Comes to Agent Harnesses”*), `pi-freehand-memory` avoids model-specific heuristics, prompt scaffolding, or automatic threshold-based compaction. Instead, it gives *any* frontier model direct read/write ownership over a live `transcript.json` file via `bash`, paired with a per-turn resource meter and provider-safe validation/rollback safeguards.

> **Purpose of this README:** This document is the complete technical specification and implementation reference for `pi-freehand-memory`. Any agent or engineer implementing or modifying the extension should cross-reference the contracts, invariants, and Pi 1.5.2 APIs documented here.

---

## Table of Contents

1. [Design Philosophy & Scope](#1-design-philosophy--scope)
2. [Target Runtime & Dependencies](#2-target-runtime--dependencies)
3. [Architecture Overview](#3-architecture-overview)
4. [Why Pi 1.5.2 `ContextEditEntry` + `turn_end` (Not Naive `context` Shadowing)](#4-why-pi-152-contexteditentry--turn_end-not-naive-context-shadowing)
5. [Lifecycle & Data Flow](#5-lifecycle--data-flow)
6. [`transcript.json` Format & Storage](#6-transcriptjson-format--storage)
7. [Diff Engine & Validation Rules](#7-diff-engine--validation-rules)
8. [Cross-Provider Wire & Caching Invariants](#8-cross-provider-wire--caching-invariants)
9. [The Resource Meter](#9-the-resource-meter)
10. [System Prompt Integration](#10-system-prompt-integration)
11. [Compaction, Overflow & Recovery Policy](#11-compaction-overflow--recovery-policy)
12. [Session Operations (`/tree`, `/fork`, `/clone`, `--resume`, `/reload`)](#12-session-operations-tree-fork-clone---resume-reload)
13. [Commands, CLI Flags, Settings & UI](#13-commands-cli-flags-settings--ui)
14. [Proposed Repository Layout](#14-proposed-repository-layout)
15. [Testing & Verification Plan](#15-testing--verification-plan)
16. [Implementation Milestones](#16-implementation-milestones)

---

## 1. Design Philosophy & Scope

Freehand (*"The Bitter Lesson Comes to Agent Harnesses"*) replaces automatic fixed-threshold compaction with four primitives:

1. **No automatic threshold compaction** — the harness never silently summarizes away working state behind the model’s back.
2. **Editable transcript on disk (`transcript.json`)** — the model inspects, truncates, summarizes, or prunes its own context using standard shell tools (`python3`, `jq`, `node`, etc.).
3. **Safety snapshot & validation (`transcript.last_good.json`)** — corrupted JSON or provider-invalid edits never brick a session; the harness reverts and tells the model exactly why.
4. **Per-turn telemetry meter** — a single-line status readout showing context fill, token usage, cache hit ratio, cost, and elapsed time so the model decides *when* and *how* to trim.

### Modularity: Memory Only (Composes With Pi’s Native Tool Selection)

`pi-freehand-memory` intentionally manages **only memory/context** and never mutates your active tool loadout. Tool surface and memory management are orthogonal:
- Use `pi-freehand-memory` with Pi’s default tools (`read`, `bash`, `edit`, `write`, MCP, codemode, etc.) for a daily-driver workflow.
- Compose with Pi’s built-in tool selection (`pi --tools bash` or `"defaultTools": ["bash"]` in `settings.json`) whenever you want the original bash-only Freehand harness.

---

## 2. Target Runtime & Dependencies

Verified against the locally installed Pi runtime:

- **Pi CLI:** `1.5.2` (`/Users/shovon/.local/bin/pi` → `/Users/shovon/.pi/agent/install/releases/1.5.2/`)
- **Model Support:** Model-agnostic across all Pi providers (`anthropic-messages`, `openai-responses`, `openai-completions`, `google-generative-ai`, `google-vertex`, `bedrock-converse-stream`, etc.). Primary local verification target: Claude Opus 5.5.
- **Node.js:** `>= 22.19.0`
- **Pi Package Dependency Contract** (from Pi’s `docs/packages.md`):
  - Host-provided packages **MUST** be declared in `peerDependencies` with `"*"` and **NEVER** in `dependencies` (physical copies can bypass Pi’s jiti ESM module mapping and duplicate registries):
    - `@earendil-works/pi-coding-agent`
    - `@earendil-works/pi-agent-core`
    - `@earendil-works/pi-ai`
    - `@earendil-works/pi-tui`
    - `typebox`
  - Prefer Node.js built-ins (`node:fs`, `node:path`, `node:crypto`, `node:os`) so runtime `dependencies` stays empty (`{}`).
  - Use `CONFIG_DIR_NAME` exported from `@earendil-works/pi-coding-agent` rather than hardcoding `".pi"` for project-local config paths.
  - Extensions are loaded via `jiti`, so TypeScript runs without a build step. Declare `"pi": { "extensions": ["./src/index.ts"] }` in `package.json`.

---

## 3. Architecture Overview

```mermaid
flowchart TD
    SM["Pi SessionManager\n(append-only tree .jsonl)"]
    Proj["buildSessionProjection()\n(applies native context_edit entries)"]
    Sync["Transcript Materializer\n(turn_start / session_start / session_tree)"]
    Disk["Sidecar Files (0600, outside git repo)\ntranscript.json + transcript.last_good.json"]
    Bash["Model executes bash\n(edits transcript.json with jq / python / node)"]
    TurnEnd["turn_end Boundary Hook\n(detect hash change → validate → diff by entry id)"]
    Valid{"Valid edit?"}
    Commit["Return ContextEditEntryDraft[]\n(persisted append-only on active branch)"]
    Revert["Restore transcript.last_good.json\n+ append CustomMessageEntryDraft error feedback"]
    LLM["Next LLM Request\n(provider prompt cache + continuation state)"]

    SM --> Proj
    Proj --> Sync
    Sync --> Disk
    Disk <--> Bash
    Bash --> TurnEnd
    TurnEnd --> Valid
    Valid -->|yes| Commit
    Valid -->|no| Revert
    Commit --> SM
    Revert --> SM
    SM --> LLM
```

### Core Rule: Never Let the Model Edit Pi’s `.jsonl` File Directly

Pi’s session file (`ctx.sessionManager.getSessionFile()`) is an append-only tree (`id` / `parentId`) loaded into memory by `SessionManager`. Direct external mutation of that file is unsupported and would corrupt TUI history, branching, and cost accounting.

Instead, `pi-freehand-memory` maintains a **session-scoped sidecar `transcript.json`** materialized from `ctx.sessionManager.buildSessionProjection()` and commits validated model edits back into Pi via **native `ContextEditEntry` drafts** at `turn_end`.

---

## 4. Why Pi 1.5.2 `ContextEditEntry` + `turn_end` (Not Naive `context` Shadowing)

Pi 1.5.2 includes first-class primitives that map almost 1-to-1 onto Freehand:

1. **`ContextEditEntry` (`type: "context_edit"`)** in `session-manager.ts`:
   ```typescript
   export interface ContextEditEntry extends SessionEntryBase {
     type: "context_edit";
     targetId: string;
     /** Null omits the target from model context. A value replaces only its content. */
     replacement: { content: ContextEditableContent } | null;
   }
   ```
   - `replacement: null` omits **any** context-producing entry from model context.
   - `replacement: { content }` replaces **only `content`** on `user`, `assistant`, `toolResult`, and `custom` (`custom_message`) entries, preserving role, `toolCallId`, `toolName`, `isError`, timestamps, and metadata.
   - Raw history, TUI scrollback, `/export`, and session cost/usage totals remain completely untouched.
   - Edits are **branch-relative**: navigating `/tree` to an entry before an edit automatically restores the original messages.

2. **Actionable `turn_end` Boundary (`TurnEndEvent` → `BoundaryResult`)**:
   - Fires after the assistant response and all tool results of the turn have been persisted, **before** the next LLM turn begins.
   - Provides `event.entries`, `event.context.contextEntries`, `event.messageEntryId`, `event.toolResultEntryIds`, and `event.outcome`.
   - Returning `{ entries: [...event.entries, ...drafts] }` appends `ContextEditEntryDraft`, `CompactionEntryDraft`, `CustomMessageEntryDraft`, and `CustomEntryDraft` directly onto the active branch, validated by Pi’s `emitBoundary()`.

3. **Accurate Token Accounting (`estimateProjectedContextTokens`)**:
   - Pi’s `ctx.getContextUsage()` and `estimateProjectedContextTokens(projection, branchEntries)` natively understand `context_edit` entries and avoid trusting stale pre-edit API token counts.

4. **Zero Mid-Turn Edit Race**:
   - Because `transcript.json` is written at `turn_start` (containing committed entries up through the previous turn), the current turn’s in-flight assistant `toolCall` (`event.messageEntryId`) and its `toolResult`s (`event.toolResultEntryIds`) are **not** in the pre-turn snapshot.
   - When `turn_end` diffs `transcript.json` against the pre-turn snapshot by `id`, the in-flight turn is never accidentally dropped or orphaned.

### What `ContextEditEntry` Cannot Do (Intentional Scope Boundary)

`ContextEditEntry` cannot reorder entries or insert brand-new arbitrary-role messages in the middle of history. By design, `pi-freehand-memory`’s `transcript.json` contract reflects this cleanly:
- **Delete** any entry from `entries[]` to omit it from future model context.
- **Edit** any editable entry’s `content` in place to truncate, compress, or summarize it (keeping its `id` unchanged).
- **Collapse a span** by writing the summary into one entry’s `content` and deleting the other entries in that span.

*(Optional future enhancement: if a user or model writes a top-level `compactTo` / prefix-replacement directive, it can emit a native `CompactionEntryDraft` `{ type: "compaction", summary, firstKeptEntryId }` at `turn_end`.)*

---

## 5. Lifecycle & Data Flow

Exact hook order in Pi 1.5.2 and what `pi-freehand-memory` does at each stage:

| Hook | Responsibility in `pi-freehand-memory` |
|---|---|
| Factory `(pi)` | Register flags (`--freehand-overflow`, `--freehand-off`), commands (`/freehand`), and event handlers. **Do not** start timers, watchers, or create files in the factory (per Pi’s lifecycle rules). |
| `session_start` | Initialize session state (`sessionId`, sidecar directory, turn counter, start timestamp). Materialize initial `transcript.json` + `transcript.last_good.json` from `ctx.sessionManager.buildSessionProjection()`. Update footer status (`ctx.ui.setStatus`). |
| `before_agent_start` | Mutate `event.systemPromptOptions.sections["freehand"]` (preferred over returning `systemPrompt` so Pi diffs/caches sections cleanly). Never put changing counters/timestamps here. If `transcript.json` was edited externally while idle (e.g., via `!` `user_bash` or user editor), record a pending-edit flag so it is reconciled cleanly (see [External Edits While Idle](#external-edits-while-idle)). |
| `turn_start` | Materialize the latest `ctx.sessionManager.buildSessionProjection()` to `transcript.json` + `transcript.last_good.json` (atomic write) **only if the projection changed** since the last write. Record `snapshotEntries`, `snapshotHash`, and reset per-turn tool batch tracking. |
| `message_end` | When `event.message.role === "assistant"`, record expected `toolCallCount` for the turn (number of `toolCall` blocks) so `tool_result` knows which result is the last one in a parallel batch. |
| `tool_result` | Track completed tool count for the current turn. On the **final** tool result of the turn (or every `bash` result if sequential), append the one-line resource meter to `content` while **preserving `event.structuredContent`** (omitting `structuredContent` when returning `content` causes Pi to drop it!). |
| `turn_end` | 1. Only inspect `transcript.json` if `event.outcome === "completed"` and `event.toolResults.length > 0` (the model could only have edited the file if a tool ran).<br>2. Compare current file hash against `snapshotHash`. If unchanged, do nothing.<br>3. Parse & validate edited `transcript.json` against `snapshotEntries` + provider invariants.<br>4. **If valid:** Diff against `snapshotEntries`, build `ContextEditEntryDraft[]`, update `transcript.last_good.json`, append an audit `CustomEntryDraft` (`customType: "pi-freehand-memory:edit"`), and return `{ entries: [...event.entries, ...drafts] }`.<br>5. **If invalid:** Restore `transcript.last_good.json` → `transcript.json`, and return a `CustomMessageEntryDraft` (`display: false`) explaining the exact validation failure so the model can fix its edit on the next turn. |
| `session_before_compact` | Enforce Freehand compaction policy (cancel `"threshold"` compactions; handle `"manual"` and `"overflow"` per config). |
| `session_tree` | Re-materialize `transcript.json` + `transcript.last_good.json` from the new branch’s `buildSessionProjection()` and refresh footer status. |
| `session_shutdown` | Clean up in-memory state. Remove ephemeral sidecar directory **only** if the session was ephemeral (`ctx.sessionManager.getSessionFile() === undefined`); otherwise keep or leave clean for `--resume` (it will always be re-materialized from `buildSessionProjection()` on resume). |

### External Edits While Idle

If the user edits `transcript.json` manually (via `!` `user_bash` or an external editor) between turns:
- `turn_end` only fires after an assistant turn completes, so `before_agent_start` cannot directly emit `ContextEditEntryDraft`s.
- Handling strategy:
  1. Provide `/freehand apply` (or detect the pre-turn external edit in `before_agent_start` before `turn_start` overwrites `transcript.json`!).
  2. **Crucial safeguard:** In `turn_start`, before overwriting `transcript.json`, check whether `transcript.json` still matches `lastWrittenHash`. If it differs (user edited it while idle), **do not clobber it** — hold it as a validated pending edit, apply it transiently in `context` for that single turn so the model immediately sees it, and commit the exact `ContextEditEntryDraft[]` in `turn_end` (then clear the pending state).

---

## 6. `transcript.json` Format & Storage

### Storage Path & Permissions

Never place `transcript.json` inside the project working directory (it risks polluting `git status`, search results, and commits).

- **Persisted sessions:** Store next to Pi’s session file or under a dedicated directory derived from `ctx.sessionManager.getSessionDir()` and `ctx.sessionManager.getSessionId()`:
  ```text
  <sessionDir>/.freehand/<sessionId>/transcript.json
  <sessionDir>/.freehand/<sessionId>/transcript.last_good.json
  ```
- **Ephemeral sessions (`--no-session`):**
  ```text
  <os.tmpdir()>/pi-freehand-memory-<sessionId>/transcript.json
  <os.tmpdir()>/pi-freehand-memory-<sessionId>/transcript.last_good.json
  ```
- Create directories with mode `0o700` and files with mode `0o600` (transcripts can contain secrets, source code, and command output).
- Always write **atomically**: write to `transcript.json.tmp.<pid>` and `fs.renameSync()` into place so the model or external tools never observe half-written JSON.

### Editable Schema

The file must be easy for any frontier model to parse and mutate cleanly with a 5-line `python3` or `jq` script while preventing accidental corruption of opaque provider fields.

```typescript
export interface TranscriptFile {
  version: 1;
  sessionId: string;
  /** Informational only (ignored on reload). */
  stats: {
    entryCount: number;
    estimatedTokens: number;
    contextWindow: number;
    updatedAt: string; // ISO-8601
  };
  entries: TranscriptEntry[];
}

export interface TranscriptEntry {
  /** Pi SessionEntry.id — MUST be preserved unchanged when editing an entry. */
  id: string;
  /** Entry role in projected context. Read-only. */
  role: "user" | "assistant" | "toolResult" | "custom" | "bashExecution" | "branchSummary" | "compactionSummary";
  /**
   * Whether `content` can be edited in place.
   * - true:  user, assistant, toolResult, custom
   * - false: bashExecution, branchSummary, compactionSummary (may still be omitted by deleting the entry)
   */
  editable: boolean;
  /** Rough chars/4 token estimate to help the model target the heaviest entries first. Read-only. */
  estTokens: number;
  /** Present for toolResult entries. Read-only (preserved by Pi automatically). */
  toolCallId?: string;
  toolName?: string;
  isError?: boolean;
  /** Present for assistant entries that issued tool calls. Read-only summary of toolCall IDs. */
  toolCallIds?: string[];
  /** Present for custom entries. Read-only. */
  customType?: string;
  /**
   * Editable payload:
   * - user / custom: string | EditableUserBlock[]
   * - toolResult:    string | EditableToolResultBlock[]
   * - assistant:     EditableAssistantBlock[] (text + toolCall blocks; thinking blocks omitted from editable view)
   * - read-only roles: string (informational preview; deleting entry omits it)
   */
  content: string | EditableContentBlock[];
}

export type EditableContentBlock =
  | { type: "text"; text: string }
  | { type: "image_ref"; ref: string; mimeType: string; bytes: number }
  | { type: "toolCall"; id: string; name: string; arguments: Record<string, unknown> };
```

### Why `image_ref` and Omitted `thinking` Blocks Matter

1. **Images (`image_ref`):** Base64 screenshots can be 1–5 MB each. Dumping raw base64 into `transcript.json` makes `jq`/Python inspection slow and error-prone. Instead:
   - Materialize each `ImageContent` block as `{ "type": "image_ref", "ref": "<entryId>:<blockIndex>", "mimeType": "...", "bytes": 123456 }`.
   - On reload, if the model keeps that `image_ref` object, transparently rehydrate the original `ImageContent` from the pre-turn snapshot.
   - If the model deletes the `image_ref` object (or replaces it with a text description like `"[screenshot showed 404 modal]"`), the image is cleanly pruned!
2. **Thinking / Reasoning Blocks (`ThinkingContent`):**
   - Reasoning blocks across providers carry opaque cryptographic/replay signatures (`thinkingSignature`, `redacted` payloads on Anthropic; encrypted reasoning on OpenAI Responses; thought signatures on Gemini). Editing a thinking block invalidates its signature and triggers provider HTTP 400 errors.
   - Therefore, `thinking` blocks are **not** serialized into `transcript.json`’s `content` array (optional read-only metadata `hasThinking?: boolean` may be shown).
   - If an assistant entry is **unchanged** in `transcript.json`, we emit **no `context_edit`** — its original `thinking` blocks and signatures remain 100% intact in Pi’s projection.
   - If an assistant entry **is edited**, the emitted `context_edit` replacement contains only the edited `text` and intact `toolCall` blocks (dropping stale `thinking` blocks cleanly).

---

## 7. Diff Engine & Validation Rules

All validation runs in `turn_end` **before** returning any `ContextEditEntryDraft[]`. Validation is all-or-nothing: if any check fails, **zero** edits are emitted, `transcript.last_good.json` is copied back over `transcript.json`, and an actionable diagnostic is returned to the model.

### Diff Semantics

Given `snapshotEntries` (pre-turn materialized entries, indexed by `id`) and `edited.entries` (parsed from `transcript.json`):

1. **Unchanged entry** (canonical JSON equality of `content` after normalizing `image_ref`s): emit nothing.
2. **Removed entry** (`id` in `snapshotEntries`, absent from `edited.entries`): emit:
   ```typescript
   { type: "context_edit", targetId: id, replacement: null }
   ```
3. **Modified entry** (`id` in both, `content` differs):
   - Rehydrate any retained `image_ref` blocks from the snapshot’s raw `AgentMessage`.
   - Normalize `toolResult` / `assistant` string shorthand into `[{ type: "text", text }]` (Pi also normalizes strings, doing it explicitly keeps validation strict).
   - Emit:
     ```typescript
     { type: "context_edit", targetId: id, replacement: { content: resolvedContent } }
     ```

### Strict Validation Checklist

Reject the entire edit and restore `transcript.last_good.json` if any of these fail:

1. **JSON & Top-Level Shape:** Must parse as valid JSON object with `version === 1` and `Array.isArray(entries)`.
2. **Known, Unique, Order-Preserving IDs:**
   - Every entry must have a string `id` that existed in `snapshotEntries` (reject unknown/fabricated IDs with guidance: *"Edit an existing entry's `content` or remove entries instead of creating new IDs"*).
   - No duplicate `id`s.
   - Remaining entries must preserve their original relative order (reordering is not representable by `ContextEditEntry`).
3. **Read-Only Entry Protection:**
   - Entries with `editable: false` (`bashExecution`, `branchSummary`, `compactionSummary`) may be **deleted** (omitted via `replacement: null`), but their `content` cannot be modified in place.
4. **Content Schema Validation:**
   - `user` / `custom`: `string` or non-empty array of `{ type: "text", text: string }` / valid `{ type: "image_ref", ref }`.
   - `toolResult`: `string` or non-empty array of `{ type: "text", text: string }` / valid `{ type: "image_ref", ref }`.
   - `assistant`: non-empty array of `{ type: "text", text: string }` and/or `{ type: "toolCall", id: string, name: string, arguments: object }` (or non-empty string if it had no remaining paired tool calls). Empty assistant messages (0 blocks or only whitespace text with no tool calls) are rejected unless the entry is omitted completely.
   - Every `image_ref.ref` must match a real image block from the snapshot.
5. **Tool Call ↔ Tool Result Pairing Integrity (Required Across All Providers):**
   - **No orphaned `toolResult`:** Every remaining `toolResult` entry’s `toolCallId` MUST exist in an immediately preceding remaining `assistant` entry’s `toolCall` blocks (allowing multiple consecutive `toolResult` entries for the same assistant turn).
   - **No dangling `toolCall`:** Every `toolCall.id` remaining in an `assistant` entry MUST have its matching `toolResult` entry still present (unless the `toolCall` block itself was also removed from that assistant entry).
   - **Immutable `toolCall.id` / `toolCall.name`:** Reject edits that mutate a retained `toolCall`’s `id` or `name` (only removing the `toolCall` along with its `toolResult`, or pruning `toolResult.content`, is allowed).
   - **Clear remediation hint in error messages:** e.g.:
     > `Validation failed: toolResult entry "e4f5a6b7" (toolCallId "call_01...") is orphaned because its parent assistant entry "a1b2c3d4" was removed. Delete both the assistant entry and all of its toolResult entries, or keep the assistant entry and shorten the toolResult content instead.`
6. **Leading Message Rule:**
   - Strict providers (Anthropic, Google) require conversations to begin with a `user`-role message (Pi converts `custom` and `compactionSummary` messages to `user` role on the wire). If omitting entries would leave an `assistant` message as the very first entry in the resulting projected context, reject with: *"The first remaining entry in the transcript must be a `user` (or `custom`) message."*
7. **Text Signature Preservation (when editing selectively):**
   - For untouched blocks within an edited assistant entry (e.g., an unchanged `toolCall`), preserve any provider metadata (`thoughtSignature`, `namespace`, `textSignature`) from the original block when matching by `toolCall.id`.

---

## 8. Cross-Provider Wire & Caching Invariants

`pi-freehand-memory` does **not** tailor prompts, thresholds, or editing strategies to any specific model. Instead, it upholds the **strictest common wire-protocol invariants** across Pi’s provider adapters (`@earendil-works/pi-ai` `1.5.2`) so the same extension works seamlessly whether you run Anthropic, OpenAI, Google, or local models:

### 1. Prefix Prompt Caching — Never Bust Cache on Non-Edit Turns

All major providers (Anthropic `cache_control`, OpenAI automatic prefix caching, Google implicit/explicit caching) depend on an **immutable message prefix**:

- **Never put dynamic counters (turn number, tokens, elapsed time) into the system prompt.** The `freehand` system prompt section must remain 100% static for the entire session (only containing the static file path and editing rules).
- **Never ephemerally inject and later strip the meter in `context`.** Removing a previous turn’s meter mutates an earlier message and causes a **100% prefix cache miss on every turn**. Instead, persist the meter once on the turn’s final `tool_result` (via the `tool_result` hook) so it stays immutable in the prefix until the model itself prunes old turns.
- **Never emit no-op `context_edit` entries.** Only emit `context_edit` when `transcript.json` actually changed.

### 2. Server-Side Continuation State (Anthropic Message Threads & OpenAI WebSocket/Responses)

Providers that continue from previous server-side state (e.g., Pi’s `anthropic-messages` Message Threads beta via `hashThreadPrefix`, or OpenAI Codex WebSocket continuations) hash the sent message prefix and only send incremental deltas when the prefix is unchanged:
- On **non-edit turns**, keeping prior messages immutable preserves both server-side continuation and KV prompt caches.
- On **edit turns**, the edited prefix intentionally changes the prefix hash, so Pi’s provider adapters automatically fall back to sending the full rewritten transcript (e.g., starting a new Anthropic thread with `thread: { type: "create" }`). No provider-specific reset code is needed in the extension.

### 3. Opaque Reasoning / Thinking & Tool Metadata

- **Thinking / reasoning signatures:** Untouched assistant entries emit no `context_edit`, keeping `thinkingSignature`, `redacted` thinking blocks, `providerThinkingLevel`, and `thinkingLevel` intact. Edited assistant entries drop stale `thinking` blocks cleanly so no provider rejects a mismatched signature.
- **Tool & text signatures:** When selectively editing an assistant entry, preserve opaque provider metadata (`thoughtSignature`, `namespace`, `textSignature`) on untouched `toolCall` / `text` blocks matched by ID.
- **Cross-model mid-session switching:** Pi’s `transformMessages()` already drops incompatible reasoning blocks and normalizes tool call IDs when switching models mid-session; `pi-freehand-memory` stays completely transparent to `/model` switches.

### 4. Error Tool Results With Images

Some providers (Anthropic, Claude on Bedrock) reject images inside `is_error: true` tool results. Pi’s `splitErrorToolResultImages()` already handles this on the wire, and `image_ref` keeps `transcript.json` compact and corruption-free across all providers.

### 5. Pi’s Idle Cache Warmer (`cacheWarming: "idle"`)

Pi 1.5.2 warms eligible provider prompt caches during idle gaps and records those refreshes as `UsageEntry` (`kind: "cache_warm"`). These do not enter LLM context, but **do** contribute to session dollar cost — include `UsageEntry` rows when summing cumulative session cost in the meter so it matches `/session`.

---

## 9. The Resource Meter

### Format

Single-line telemetry appended to the end of the turn’s final tool result:

```text
[freehand] turn 7 | context 48,210 / 1,000,000 (4.8%) | session in 142,800 (cached 118,400, 82.9%) out 9,340 | $0.42 | 3.4 min | transcript: /path/to/transcript.json
```

When context usage exceeds configurable pressure thresholds, append a terse status tag:
- `>= 70%`: `| HIGH CONTEXT — consider pruning transcript.json`
- `>= 85%`: `| CRITICAL CONTEXT — prune transcript.json now`
- `>= 95%`: `| IMMINENT OVERFLOW — prune transcript.json immediately`

### Exact Data Sources in Pi 1.5.2

| Field | Source | Edge Cases |
|---|---|---|
| `turn` | Count of assistant turns on the current branch (`ctx.sessionManager.getBranch()`) | Recomputed on `session_start` / `session_tree` so `--resume` and `/tree` stay accurate. |
| `context` (`tokens / window`) | `ctx.getContextUsage()` | Right after a `context_edit` or compaction, `usage.tokens` can be `null` until the next LLM reply. Fall back to `estimateProjectedContextTokens(projection, branchEntries).tokens` prefixed with `~` (e.g., `~14,200`). |
| `session in / cached / out` | Sum across `ctx.sessionManager.getEntries()` for `SessionMessageEntry` (`role === "assistant"`), `ToolResultMessage.usage`, and `UsageEntry` | `usage.reasoning` is **already included** in `usage.output` (do not add it twice). Total input tokens = `input + cacheRead + cacheWrite`; cache hit rate = `cacheRead / (input + cacheRead + cacheWrite)`. |
| `$cost` | Sum of `usage.cost.total` across the same entries | Uses Pi’s `total` directly (provider-billed when available, catalog estimate otherwise). |
| `elapsed` | Wall-clock time since `session_start` (or first entry timestamp on resume) | Format as `<N>s` under 1 min, `<M.m> min` under 1 hr, `<H>h <M>m` above 1 hr. |

### Injection Rules (Parallel Tool-Call Safe!)

In Pi 1.5.2, tools execute in **parallel** by default, and `tool_result` fires in completion order:
- In `message_end` (for `role === "assistant"`), record `pendingToolCalls = message.content.filter(b => b.type === "toolCall").length`.
- In `tool_result` (ignoring nested tool calls where `event.parentToolCallId !== undefined`):
  - Increment `completedToolCalls`.
  - Only append the meter when `completedToolCalls >= pendingToolCalls` (or if `pendingToolCalls === 0`, defensively append once).
  - Return:
    ```typescript
    return {
      content: [...event.content, { type: "text", text: `\n\n${meterLine}` }],
      ...(event.structuredContent !== undefined ? { structuredContent: event.structuredContent } : {}),
    };
    ```
  - **Always forward `event.structuredContent` when present** (Pi drops `structuredContent` if a `tool_result` handler returns `content` without `structuredContent`).

---

## 10. System Prompt Integration

Inject a **static** XML-tagged section in `before_agent_start` via `event.systemPromptOptions.sections`:

```typescript
pi.on("before_agent_start", async (event, ctx) => {
  event.systemPromptOptions.sections["freehand"] = buildFreehandPromptSection(transcriptPath);
});
```

### Prompt Guidelines (~150–200 words, Static per Session)

Keep it crisp and Freehand-authentic:
- State the exact absolute path to `transcript.json`.
- State clearly: **Automatic compaction is disabled. You own your context window.**
- Explain the schema in 4 bullets:
  1. `entries` is the ordered array of messages currently in your context (each with `id`, `role`, `editable`, `estTokens`, `content`).
  2. To drop obsolete history, delete entries from `entries`. To compress bulky outputs (e.g., large `toolResult` logs), edit their `content` in place while keeping `id` unchanged.
  3. Pairing rule: never orphan a `toolResult` (if you remove an `assistant` entry with `toolCallIds`, remove all of its matching `toolResult` entries too). Keep the first remaining entry as `user` (or `custom`). Do not invent new `id`s or reorder entries.
  4. Edits take effect on the next turn. If an edit fails validation, `transcript.json` is automatically restored from `transcript.last_good.json` and the exact validation error is reported to you.
- Mention that the `[freehand]` meter shows live context usage and cache hit rate — avoid unnecessary edits to early turns when context is low, since editing early history invalidates prompt cache from the first modified entry onward.

---

## 11. Compaction, Overflow & Recovery Policy

### Recommended User Setting

Set in `~/.pi/agent/settings.json` or `<project>/.pi/settings.json`:

```json
{
  "compaction": {
    "enabled": false
  }
}
```

### Runtime Hook (`session_before_compact`)

Even if the user forgets to flip `compaction.enabled` in `settings.json`, `pi-freehand-memory` enforces the policy via `session_before_compact`:

| `event.reason` | Default Behavior (`--freehand-overflow=strict`) | With `--freehand-overflow=fallback` |
|---|---|---|
| `"threshold"` | Return `{ cancel: true }` (notify once if `compaction.enabled` is still `true` in settings) | Return `{ cancel: true }` |
| `"overflow"` | Return `{ cancel: true }` — surfaces the overflow cleanly (Pi keeps its `context_edit` omission of the failed attempt and does not auto-retry) | Allow Pi’s emergency compaction to recover the session |
| `"manual"` (`/compact`) | Allow manual `/compact` to work as an explicit user escape hatch (and re-materialize `transcript.json` in `session_compact`) | Same |

Listen to `session_compact` as well: if a manual or fallback compaction ever completes, immediately re-materialize `transcript.json` + `transcript.last_good.json` from the new projection.

---

## 12. Session Operations (`/tree`, `/fork`, `/clone`, `--resume`, `/reload`)

Because every committed edit is stored as a standard Pi `ContextEditEntry` on the session tree:

| Operation | What Pi Does | What `pi-freehand-memory` Must Do |
|---|---|---|
| `--resume` / `/resume` | Emits `session_shutdown` (old) → reloads runtime → emits `session_start` (`reason: "resume"`) | Re-materialize `transcript.json` from `ctx.sessionManager.buildSessionProjection()` (automatically reflects all prior `context_edit`s!). |
| `/fork` / `/clone` | Emits `session_shutdown` → creates new session file with new `sessionId` → emits `session_start` (`reason: "fork"`) | Creates a fresh sidecar path keyed by the new `sessionId` and materializes from the forked branch projection. Old session’s sidecar is untouched. |
| `/tree` | Moves leaf pointer in-place and emits `session_tree` (does **not** reload runtime) | In `session_tree`, immediately re-materialize `transcript.json` + `transcript.last_good.json` from the new leaf’s `buildSessionProjection()` and refresh footer status. |
| `/new` | Emits `session_shutdown` → `session_start` (`reason: "new"`) | Fresh `sessionId`, fresh empty `transcript.json`, reset turn/elapsed counters. |
| `/reload` | Emits `session_shutdown` (`reason: "reload"`) → `session_start` (`reason: "reload"`) | Re-materialize `transcript.json` from `buildSessionProjection()`. |

---

## 13. Commands, CLI Flags, Settings & UI

### CLI Flags (`pi.registerFlag`)

| Flag | Type | Default | Description |
|---|---|---|---|
| `--freehand-overflow` | `string` | `"strict"` | Overflow policy: `"strict"` or `"fallback"` |
| `--freehand-off` | `boolean` | `false` | Disable `pi-freehand-memory` hooks for this run |

### Slash Commands (`pi.registerCommand("freehand", ...)`)

| Command | Behavior |
|---|---|
| `/freehand` or `/freehand status` | Show overflow policy, transcript path, raw vs. projected entry/token counts, number of active `context_edit`s on current branch, and cache hit rate. |
| `/freehand path` | Print/notify the exact absolute path to `transcript.json`. |
| `/freehand sync` | Force re-materialize `transcript.json` from `ctx.sessionManager.buildSessionProjection()`. |
| `/freehand diff` | Summarize active `context_edit` entries on the current branch (omitted count, edited count, estimated tokens saved). |
| `/freehand undo` | Restore all entries modified in the last `pi-freehand-memory:edit` batch (staged immediately via `context` and persisted as `ContextEditEntryDraft`s at `turn_end`). |

### UI Integration (Mode-Safe)

- Always guard UI calls with `if (ctx.hasUI)` (and `if (ctx.mode === "tui")` for any custom TUI components) so `-p` (print), `--mode json`, and `--mode rpc` work cleanly without crashing.
- Footer status key `"freehand"` via `ctx.ui.setStatus("freehand", ...)`:
  - Example: `freehand: 48k/1M (4.8%) · 3 edits`.

---

## 14. Repository Layout & Quick Install

### Try or Install Locally

```bash
# Try for a single run (uses your configured Pi tools)
pi -e ./src/index.ts

# Compose with Pi's native --tools flag for a pure bash-only Freehand harness
pi --tools bash -e ./src/index.ts

# Install permanently from this repo (or via git)
pi install .
pi install git:github.com/shovon/pi-freehand-memory
```

### Layout

```text
pi-freehand-memory/
├── package.json                 # Pi package manifest ("pi": { "extensions": ["./src/index.ts"] }, peerDependencies)
├── tsconfig.json                # TypeScript strict config (erasableSyntaxOnly, zero runtime deps)
├── README.md                    # Design & implementation reference
├── CHANGELOG.md                 # Semver changelog (surfaced by Pi on package updates)
├── src/
│   ├── index.ts                 # Extension factory: registers flags, commands, and lifecycle hooks
│   ├── types.ts                 # TranscriptFile, TranscriptEntry, FreehandConfig, AuditData types
│   ├── paths.ts                 # Sidecar directory/path resolution, 0600 atomic writes, cleanup
│   ├── serializer.ts            # SessionProjection → TranscriptFile (image_ref, estTokens, stripping thinking)
│   ├── validator.ts             # Strict schema, order, role, image_ref, and toolCall/toolResult pairing validator
│   ├── diff.ts                  # Snapshot vs. edited TranscriptFile → ContextEditEntryDraft[] + undo builder
│   ├── meter.ts                 # Token/cost/cache/elapsed aggregation and meter formatting
│   ├── prompt.ts                # Static Freehand system prompt section builder
│   └── commands.ts              # /freehand subcommands and footer status formatting
└── test/
    ├── serializer.test.ts          # Projection serialization, image_ref round-trip, thinking handling
    ├── validator.test.ts           # Invalid edit cases + cross-provider pairing & leading-user rules
    ├── diff.test.ts                # Unchanged/omit/edit diffing, signature/image rehydration, undo
    ├── meter.test.ts               # Usage/cost/cache math, reasoning non-double-count, ~estimated fallback
    ├── extension-lifecycle.test.ts # Full mock ExtensionAPI lifecycle, parallel tool batching, rollback
    └── session-integration.test.ts # End-to-end tests with real Pi SessionManager.inMemory()
```

---

## 15. Testing & Verification Plan

### Automated Tests (`npm test` — Node native `node --test`, zero `node_modules` required)

1. **Serializer (`serializer.test.ts`):**
   - `user`, `assistant` (with `text`, `thinking`, `redacted`, `toolCall`), `toolResult` (with `text`, `image`), `custom`, `bashExecution`, `branchSummary`, `compactionSummary`.
   - Verifies `thinking` blocks are omitted from `transcript.json` while `toolCall`s are kept.
   - Verifies `ImageContent` converts to `image_ref` and rehydrates losslessly when kept.
2. **Validator (`validator.test.ts`):**
   - Malformed JSON, missing `version`, duplicate `id`, unknown `id`, reordered `entries`.
   - Modifying `content` of `editable: false` entries (rejected) vs. omitting them (allowed).
   - Orphaned `toolResult`, dangling `toolCall`, mutated `toolCall.id` / `toolCall.name`.
   - Removing all leading `user` entries so `assistant` becomes first (rejected).
   - Invalid `image_ref` reference (rejected).
3. **Diff Engine (`diff.test.ts`):**
   - Identical file produces `0` drafts (critical for prompt-cache stability).
   - Omitted entry produces `{ type: "context_edit", targetId, replacement: null }`.
   - Edited `toolResult` string normalizes cleanly to `[{ type: "text", text }]`.
   - Edited `assistant` entry drops stale `thinking` blocks and preserves `thoughtSignature`/`namespace` on unchanged `toolCall`s.
   - `buildUndoDraftsFromBranch()` restores prior edits or raw original entries.
4. **Meter (`meter.test.ts`):**
   - Sums assistant `usage`, `ToolResultMessage.usage`, and `UsageEntry` (`cache_warm`).
   - Verifies `usage.reasoning` is **not** double-counted on top of `usage.output`.
   - Verifies `ctx.getContextUsage().tokens === null` falls back to `~estimateProjectionTokens`.
5. **Extension Lifecycle (`extension-lifecycle.test.ts`):**
   - Drives the full `piFreehandExtension` factory through `session_start`, `before_agent_start`, `turn_start`, parallel `tool_result` batching (preserving `structuredContent`), `turn_end` commit & corruption rollback, `session_before_compact` policies, and ephemeral `session_shutdown` cleanup.
6. **Pi Session Integration (`session-integration.test.ts`):**
   - Uses `SessionManager.inMemory()`, `appendMessage()`, `appendContextEdit()`, and `buildSessionProjection()` directly from the installed `@earendil-works/pi-coding-agent` runtime to verify round-trip edits, `/tree` time-travel restoration, thinking-block preservation on untouched turns, and undo.

### Manual Live Verification Checklist

Run with `pi -e ./src/index.ts` (e.g., against your default model, Claude Opus 5.5, plus optionally a second provider like OpenAI/Google) with `"showCacheMissNotices": true` in `~/.pi/agent/settings.json`:

- [ ] **Cache stability:** Run 5 normal turns *without* editing `transcript.json`; verify high `cacheRead` hit rate and zero unexpected cache-miss notices.
- [ ] **Tool result pruning:** Generate a large stdout output via `bash`, instruct the model to trim that `toolResult` in `transcript.json` via `bash`, verify next turn’s context tokens drop and TUI scrollback still shows the original output.
- [ ] **Full turn pruning:** Have the model remove an earlier exploration turn (`assistant` + all paired `toolResult`s) from `transcript.json`; verify the provider accepts the next request with HTTP 200.
- [ ] **Corruption rollback:** Force a broken JSON write and an orphaned `toolResult` into `transcript.json`; verify automatic rollback from `transcript.last_good.json`, zero crash, and clear error feedback on the next turn.
- [ ] **Branching & resume:** Run `/tree` to jump before an edit (verify `transcript.json` restores original entries), then `--resume` (verify edits persist across restarts).
- [ ] **Non-TUI mode:** Run `pi -e ./src/index.ts -p "inspect transcript.json and report entry count"` to verify print mode works without UI errors.

---

## 16. Implementation Milestones

1. **Phase 1 — Core Engine (Pure Functions + Unit Tests):**
   - Scaffold `package.json`, `tsconfig.json`, `src/types.ts`, `src/paths.ts`, `src/serializer.ts`, `src/validator.ts`, `src/diff.ts`, `src/meter.ts`.
   - Pass full Vitest unit + `SessionManager.inMemory()` integration suite.
2. **Phase 2 — Extension Wiring:**
   - Implement `src/prompt.ts` and `src/index.ts` connecting `session_start`, `before_agent_start`, `turn_start`, `message_end`, `tool_result`, `turn_end`, `context` (idle external-edit bridge only), `session_before_compact`, `session_compact`, `session_tree`, and `session_shutdown`.
3. **Phase 3 — Daily-Driver Polish:**
   - Implement `src/commands.ts` (`/freehand status|path|sync|diff|undo`), CLI flags, and footer status widget.
4. **Phase 4 — Live Validation:**
   - Execute the full manual verification checklist above against local Pi `1.5.2` (starting with Claude Opus 5.5), verify prompt-cache behavior and recovery flows in real sessions, and lock in `CHANGELOG.md`.
