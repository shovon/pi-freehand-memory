# pi-freehand-memory

A **model-agnostic** [Pi](https://github.com/earendil-works/pi) (`>= 1.5.2`) extension that replicates [Freehand](https://github.com/microsoft/FreeHand)’s self-managed memory model.

Following Freehand’s core thesis (*“The Bitter Lesson Comes to Agent Harnesses”*), `pi-freehand-memory` avoids model-specific heuristics, prompt scaffolding, or automatic threshold-based compaction. Instead, it gives *any* frontier model direct read/write ownership over a live `transcript.json` file via `bash`, paired with a per-turn resource meter and provider-safe validation/rollback safeguards.

---

## Why This Exists

Traditional coding agent harnesses automatically summarize and discard conversation history once context crosses a hardcoded threshold. That often causes amnesia right when you need exact logs, error messages, or working state.

`pi-freehand-memory` replaces automatic compaction with four simple primitives:

1. **No automatic threshold compaction** — the harness never silently summarizes history behind the model’s back.
2. **Model-editable `transcript.json`** — the live conversation context is mirrored to a sidecar JSON file that the model can inspect, prune, truncate, or summarize with standard tools (`python3`, `jq`, `node`, etc.).
3. **Validation & automatic rollback (`transcript.last_good.json`)** — corrupted JSON or provider-invalid edits (like orphaned `toolResult`s) never brick a session; the file is restored automatically and the exact validation error is fed back to the model.
4. **Per-turn resource meter** — a single-line status readout on tool outputs showing context usage, cache hit rate, cost, and elapsed time so the model decides *when* and *what* to trim.

### Modular by Design

`pi-freehand-memory` manages **only memory/context** and never touches your active tool loadout:

- Use it with Pi’s default tools (`read`, `bash`, `edit`, `write`, MCP, codemode, etc.) for daily-driver work.
- Compose it with Pi’s native tool selection (`pi --tools bash` or `"defaultTools": ["bash"]` in `settings.json`) whenever you want the original bash-only Freehand setup.

Because edits are persisted using Pi `1.5.2`’s native, branch-relative `ContextEditEntry` mechanism, your raw session log, TUI scrollback, `/tree` time-travel, `/fork`, `--resume`, `/export`, and cost totals all keep working untouched.

---

## Installation

Requires **Pi `>= 1.5.2`** and **Node.js `>= 22.19.0`**.

```bash
# Install globally (all projects)
pi install git:github.com/shovon/pi-freehand-memory

# Or install project-local (writes to .pi/settings.json)
pi install -l git:github.com/shovon/pi-freehand-memory

# Or try for a single run without installing
pi -e git:github.com/shovon/pi-freehand-memory
```

### Recommended Pi Setting

Disable Pi’s built-in automatic compaction in `~/.pi/agent/settings.json` (or `<project>/.pi/settings.json`):

```json
{
  "compaction": {
    "enabled": false
  }
}
```

*(Even if you skip this setting, `pi-freehand-memory` intercepts and cancels automatic threshold compaction at runtime and notifies you once.)*

---

## Usage

Once installed, `pi-freehand-memory` runs automatically:

- The model is told the path to its session-scoped `transcript.json` in a static system prompt section (preserving provider prompt caches).
- Tool results include a one-line telemetry meter:
  ```text
  [freehand] turn 7 | context 48,210 / 1,000,000 (4.8%) | session in 142,800 (cached 118,400, 82.9%) out 9,340 | $0.42 | 3.4 min | transcript: /path/to/transcript.json
  ```
- Whenever the model (or you) removes entries or edits an entry’s `content` in `transcript.json`, the changes are validated and committed as branch-relative `context_edit` entries at the end of the turn.
- Manual `/compact` remains available as an explicit escape hatch.

### Slash Commands

| Command | Description |
|---|---|
| `/freehand` or `/freehand status` | Show overflow policy, `transcript.json` path, context usage, active edit counts, cache hit rate, and session cost |
| `/freehand path` | Print the absolute path to `transcript.json` |
| `/freehand diff` | Summarize active context edits and estimated tokens saved on the current branch |
| `/freehand sync` | Force re-materialize `transcript.json` from the current branch projection |
| `/freehand undo` | Restore entries modified in the last edit batch |

### CLI Flags

| Flag | Default | Description |
|---|---|---|
| `--freehand-overflow <strict\|fallback>` | `"strict"` | `"strict"` surfaces context overflow errors instead of auto-compacting; `"fallback"` lets Pi’s emergency compaction recover at 100% |
| `--freehand-off` | `false` | Disable `pi-freehand-memory` for a single run |

---

## Benchmarks

Evaluated across **153 isolated Docker cells** (17 terminal, desktop, compaction-stress, and context-hammer tasks × 3 frontier models: `claude-opus-5-5`, `gpt-6-astra`, `gemini-4-carbon`, all `--thinking high`) on Pi `1.5.2` *(with the 42 visual cells updated after the `latest toolResult` prompt fix in `src/prompt.ts`)*:

| Harness | Pass Rate | Total Input Tokens | Cache Hit % | Total Spend | Avg Turns | `transcript.json` Edits (ok/rev) | Avg Time |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: |
| **`pi-freehand-memory`** (default tools + extension) | **51/51 (100%)** | 3,823,563 (-21%) | 76.1% | **$8.17** (-5.7%) | 8.4 (-9%) | **2 / 0** | 58.8s (-8%) |
| **`pi-freehand-full`** (`--tools bash` + extension) | **51/51 (100%)** | **3,067,405** (-37%) | 71.0% | **$8.31** (-4.0%) | **7.1** (-23%) | **79 / 0** | **57.6s** (-10%) |
| **`pi-control`** (stock Pi `1.5.2`) | **51/51 (100%)** | 4,845,478 | **80.3%** | $8.66 | 9.2 | 0 / 0 *(1 auto-cmp)* | 64.1s |

Across all **195** executed cells (153 baseline + 42 post-fix visual follow-up), **143/143** live `transcript.json` edits applied cleanly with zero parse/schema reverts and zero provider HTTP 4xx errors across Anthropic, OpenAI, and Google; both `pi-freehand-memory` and `pi-freehand-full` hit 100% pass rate while beating stock Pi on spend, input tokens, turns, and wall time. Only 1 cell forced Pi’s built-in auto-compaction (`gemini-4-carbon` on `hammer-03`, where `pi-freehand-full` saved 26.8% spend and 33% time), so heavy multi-compaction (100k–200k+ horizon) benchmarking remains future work — see [benchmarks/RESULTS.md](benchmarks/RESULTS.md) for both the untouched baseline and post-fix follow-up tables.

---

## Development & Internals

```bash
# Run unit & lifecycle tests (Node native test runner, zero node_modules required)
npm test

# Try local checkout in Pi
pi -e ./src/index.ts

# Compose with bash-only mode
pi --tools bash -e ./src/index.ts
```

For the complete architecture, `transcript.json` schema, validation rules, and cross-provider caching/wire invariants, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
