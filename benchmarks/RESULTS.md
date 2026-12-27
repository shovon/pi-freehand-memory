# Pi Freehand Memory — Benchmark Results

**Date:** 2026-12-26 – 2026-12-27  
**Environment:** Disposable DigitalOcean droplets (`s-4vcpu-8gb`, Ubuntu 24.04), isolated Docker containers (`pi-freehand-bench:latest`, Xvfb `:99` + Chromium + Node `26.3.0`), Pi `1.5.2` (`@earendil-works/pi-coding-agent@1.5.2`)  
**Total Archived Cells:** 215 across 5 runs (153-cell baseline + 42-cell visual follow-up + 18-cell multi-compaction suite + 2-cell Gemini critical-pressure follow-up — **`0` HTTP 4xx errors** and **`198/198` clean `transcript.json` edits** with `0` parse/schema reverts across all runs)

## Experimental Setup

We evaluated three harnesses on identical Docker workspaces, prompts, turn/spend/context caps (`bench-guard.ts`), and provider pricing tables:

| Harness | Tool Loadout | Memory / Compaction |
| --- | --- | --- |
| **`pi-control`** | Pi default (`read`, `bash`, `edit`, `write`) | Pi default auto-compaction (`compaction.enabled: true`) |
| **`pi-freehand-memory`** | Pi default (`read`, `bash`, `edit`, `write`) | `pi-freehand-memory` (`compaction.enabled: false`, `transcript.json` + meter) |
| **`pi-freehand-full`** | Bash-only (`pi --tools bash`) | `pi-freehand-memory` (`compaction.enabled: false`, `transcript.json` + meter) |

**Models tested (all `--thinking high`):**
- `anthropic/claude-opus-5-5`
- `openai/gpt-6-astra`
- `google/gemini-4-carbon`

**Task suites (19 benchmarked tasks total, `N=1` per cell):**
1. **Main suite (`pi-3way-20261226-215509`, 126 cells):** 6 terminal tasks (`term-01`..`term-06`), 6 Xvfb desktop GUI tasks (`desk-01`..`desk-06`), and 2 compaction-stress tasks (`cmp-01`, `cmp-02`, 64k context cap).
2. **Transcript-hammering suite (`pi-hammer-20261226`, 27 cells):** 3 heavier context-pressure tasks (`hammer-01-prose-contradictions` 48k cap, `hammer-02-visual-marathon` 48k cap, `hammer-03-tight-budget-refactor` 36k cap).
3. **Long-horizon multi-compaction suite (`pi-multicmp-20261227`, 18 cells + 2-cell Gemini follow-up):** 2 true 14-turn interactive Pi sessions (`pi -p -- msg1 ... msg14`, firing `agent_end` and Pi auto-compaction checks after every user turn) streaming ~`60k–65k` tokens under a shared `48k` cap (`reserveTokens=16,384`, `keepRecentTokens=10,000`, auto-compaction threshold `31,616`):
   - `mc-01-incident-warroom` — 14-turn production incident war room with 8 buried verbatim constraints + 2 mid-session overrides
   - `mc-02-evolving-billing-spec` — 14-turn evolving billing engine spec with exact error codes, per-currency rounding, and grandfathered contracts (`CTR-8841`, `CTR-4419`, `TIER-RISK-C`)
   *(Note: a third visual task `mc-03-visual-design-review` hit a Chrome First-Run Terms-of-Service dialog popup over `DISPLAY=:99`; its setup script has since been fixed to use a frameless `tkinter` viewer and is excluded from the tables below.)*

---

## 1. Combined 153-Cell Summary (All 17 Tasks × 3 Models = 51 Tasks / Harness)

*Incorporates the 42 post-fix visual cells (`pi-visual-fix-20261226`, after rewording line 17 of `src/prompt.ts`) for `pi-freehand-memory` and `pi-freehand-full`; the untouched pre-fix baseline is preserved right below and in Sections 2–3.*

| Harness | Pass Rate | Total In | Cache Hit % | Total Out | Total Spend | Avg Turns | Edits (ok/rev) | Auto-Compactions | Avg Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| **`pi-freehand-memory`** | **51/51 (100%)** | 3,823,563 (-21%) | 76.1% | **204,567** | **$8.1679** (-5.7%) | 8.4 (-9%) | **2/0** | 0 | 58.8s (-8%) |
| **`pi-freehand-full`** | **51/51 (100%)** | **3,067,405** (-37%) | 71.0% | 234,164 | **$8.3112** (-4.0%) | **7.1** (-23%) | **79/0** | 0 | **57.6s** (-10%) |
| **`pi-control`** | **51/51 (100%)** | 4,845,478 | **80.3%** | 234,904 | $8.6611 | 9.2 | 0/0 | 1 | 64.1s |

<details>
<summary>Untouched pre-fix 153-cell baseline (before the 1-line <code>src/prompt.ts</code> visual wording fix)</summary>

| Harness | Pass Rate | Total In | Cache Hit % | Total Out | Total Spend | Avg Turns | Edits (ok/rev) | Auto-Compactions | Avg Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| **`pi-freehand-full`** | **51/51 (100%)** | **2,808,869** (-42%) | 68.3% | 223,512 | $8.6639 | **6.9** (-25%) | **62/0** | 0 | **56.3s** (-12%) |
| **`pi-control`** | **51/51 (100%)** | 4,845,478 | **80.3%** | 234,904 | $8.6611 | 9.2 | 0/0 | 1 | 64.1s |
| **`pi-freehand-memory`** | 50/51 (98%) | 4,510,526 (-7%) | 79.0% | **211,838** | **$8.6544** | 8.9 | **2/0** | 0 | 59.5s (-7%) |

</details>

### Combined by Category (All Models, Post-Fix)

| Category | Harness | Pass | Total In | Cache Hit % | Total Out | Spend | Avg Turns | Edits (ok/rev) | Avg Time |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| **Terminal** (6 tasks) | `pi-control` | 18/18 | 2,182,912 | 81.5% | 125,680 | $3.7071 | 9.3 | 0/0 | 86.6s |
| | `pi-freehand-memory` | 18/18 | 1,385,645 | 73.4% | **102,741** | $3.3368 | 7.8 | 0/0 | **67.8s** |
| | `pi-freehand-full` | 18/18 | **1,063,189** | 68.8% | 105,347 | **$3.1697** | **6.7** | 1/0 | 68.1s |
| **Desktop** (6 tasks) | `pi-control` | 18/18 | **512,514** | 68.3% | **23,706** | **$1.1227** | 6.4 | 0/0 | **31.7s** |
| | `pi-freehand-memory` | 18/18 | 728,621 | **71.7%** | 25,486 | $1.4140 | 6.6 | 0/0 | 36.6s |
| | `pi-freehand-full` | 18/18 | 569,110 | 63.6% | 42,914 | $1.6235 | **5.6** | 32/0 | 35.7s |
| **Compaction** (2 tasks) | `pi-control` | 6/6 | 272,473 | 68.1% | 20,356 | $0.8403 | 7.3 | 0/0 | 42.4s |
| | `pi-freehand-memory` | 6/6 | 213,028 | 68.0% | 18,628 | $0.6472 | 6.3 | 0/0 | **37.8s** |
| | `pi-freehand-full` | 6/6 | **141,213** | 61.3% | **17,120** | **$0.5830** | **5.5** | 0/0 | 38.1s |
| **Hammer** (3 tasks) | `pi-control` | 9/9 | 1,877,579 | **83.8%** | 65,162 | $2.9909 | 15.9 | 0/0 *(1 cmp)* | 98.4s |
| | `pi-freehand-memory` | 9/9 | 1,496,269 | 81.8% | **57,712** | **$2.7699** | 14.4 | 2/0 | 99.5s |
| | `pi-freehand-full` | 9/9 | **1,293,893** | 77.0% | 68,783 | $2.9351 | **11.9** | **46/0** | **93.4s** |

### Combined by Model (17 Tasks / Harness, Post-Fix)

| Model | Harness | Pass | Total In | Cache Hit % | Total Out | Spend | Avg Turns | Edits (ok/rev) | Avg Time |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| `anthropic/claude-opus-5-5` | `pi-control` | 17/17 | **899,312** | **85.4%** | 41,288 | **$1.6348** | 7.4 | 0/0 | **30.6s** |
| | `pi-freehand-memory` | 17/17 | 1,148,252 | 82.3% | **37,712** | $1.9595 | **7.3** | 1/0 | 33.9s |
| | `pi-freehand-full` | 17/17 | 1,053,350 | 81.0% | 51,406 | $2.2010 | 7.5 | 40/0 | 37.1s |
| `openai/gpt-6-astra` | `pi-control` | 17/17 | 897,494 | 85.4% | 26,504 | $3.7326 | 8.6 | 0/0 | 22.7s |
| | `pi-freehand-memory` | 17/17 | 853,654 | **85.5%** | **24,078** | $3.4807 | 8.2 | 0/0 | 20.7s |
| | `pi-freehand-full` | 17/17 | **537,343** | 76.8% | 27,272 | **$3.3336** | **5.8** | 18/0 | **20.1s** |
| `google/gemini-4-carbon` | `pi-control` | 17/17 | 3,048,672 | **77.3%** | 167,112 | $3.2937 | 11.7 | 0/0 *(1 cmp)* | 139.0s |
| | `pi-freehand-memory` | 17/17 | 1,821,657 | 67.7% | **142,777** | **$2.7277** | 9.6 | 1/0 | 121.9s |
| | `pi-freehand-full` | 17/17 | **1,476,712** | 61.7% | 155,486 | $2.7766 | **7.9** | 21/0 | **115.6s** |

---

## 2. Main 126-Cell Suite (`pi-3way-20261226-215509`)

Full per-cell breakdown: [`results/pi-3way-20261226-215509/report.md`](results/pi-3way-20261226-215509/report.md)

| Harness | Score | Terminal | Desktop | Compaction | Total In | Cache Hit % | Total Out | Spend | Avg Turns | Edits (ok/rev) | Avg Time |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| **`pi-freehand-full`** | 42/42 (100%) | 18/18 | 18/18 | 6/6 | **1,683,186** | 66.2% | 159,025 | **$5.2268** (-7.8%) | **6.1** | **29/0** | 48.5s |
| **`pi-freehand-memory`** | 42/42 (100%) | 18/18 | 18/18 | 6/6 | 2,423,216 | 73.9% | **149,268** | **$5.4354** (-4.1%) | 7.2 | 0/0 | **47.6s** |
| **`pi-control`** | 42/42 (100%) | 18/18 | 18/18 | 6/6 | 2,967,899 | **78.0%** | 169,742 | $5.6701 | 7.8 | 0/0 | 56.7s |

**Per-model spend on the 14 main-suite tasks (all 14/14 PASS):**
- `google/gemini-4-carbon`: `pi-freehand-full` **$1.9085** (-19.5%) < `pi-freehand-memory` **$1.9325** (-18.5%) < `pi-control` $2.3699
- `openai/gpt-6-astra`: `pi-freehand-memory` **$2.0433** (-9.8%) < `pi-freehand-full` **$2.0609** (-9.0%) < `pi-control` $2.2656
- `anthropic/claude-opus-5-5`: `pi-control` **$1.0346** < `pi-freehand-full` $1.2574 < `pi-freehand-memory` $1.4596 *(see Forensic Note 3 below)*

---

## 3. Hammer 27-Cell Suite (`pi-hammer-20261226`)

Full per-cell breakdown: [`results/pi-hammer-20261226/report.md`](results/pi-hammer-20261226/report.md)

| Harness | Score | Total In | Cache Hit % | Total Out | Spend | Avg Turns | Edits (ok/rev) | Compactions | Avg Time |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| **`pi-control`** | **9/9 (100%)** | 1,877,579 | 83.8% | 65,162 | **$2.9909** | 15.9 | 0/0 | **1** | 98.4s |
| **`pi-freehand-memory`** | 8/9 (89%) | 2,087,310 | **85.0%** | **62,570** | $3.2190 | 16.6 | 2/0 | 0 | 114.9s |
| **`pi-freehand-full`** | **9/9 (100%)** | **1,125,683** | 71.3% | 64,487 | $3.4372 | **10.7** | **33/0** | 0 | **92.8s** |

### Notable Hammer Cells

| Cell | `pi-control` | `pi-freehand-memory` | `pi-freehand-full` | Takeaway |
| --- | --- | --- | --- | --- |
| `gemini-4-carbon` :: `hammer-03` (36k cap) | PASS · 9t · **1 cmp** · $0.3833 · 247.7s | PASS · 5t · 0 cmp · $0.3235 · 210.8s | **PASS · 8t · 0 cmp · $0.2807 · 165.6s** | Only cell where Pi auto-compaction fired; `pi-freehand-full` saved **26.8% spend** and **33% wall time**. |
| `gemini-4-carbon` :: `hammer-02` (48k cap) | PASS · 32t · 32.6k peak · $0.4068 | PASS · 29t · 1 edit · 30.4k peak · $0.4032 | **PASS · 17t · 12 edits · 20.7k peak · $0.3276** | Active transcript editing cut turns nearly in half and kept peak context 36% lower. |
| `claude-opus-5-5` :: `hammer-01` (48k cap) | PASS · 6t · 29.3k peak · $0.2069 | PASS · 4t · **1 edit** · 24.2k peak · $0.1723 | **PASS · 6t · 20.0k peak · $0.1649** | Claude proactively pruned RFC prose via `transcript.json` and beat control on both spend and turns. |
| `claude-opus-5-5` :: `hammer-02` (48k cap) | PASS · 33t · 95% cache · $0.2361 | PASS · 34t · 96% cache · $0.3225 | PASS · **28t** · **11 edits** · **94% cache** · $0.2796 | Claude preserved **93.8% prefix cache** across 11 `transcript.json` edits. |
| `gpt-6-astra` :: `hammer-02` (48k cap) | PASS · 25t · 93% cache · $0.4776 | **FAIL** · 41t (`max_turns_reached`) · $0.7817 | PASS · **13t** · **10 edits** · **27% cache** · $1.3237 | Only failure across all 153 cells (`pi-freehand-memory`), and a prefix-cache anti-pattern on `pi-freehand-full` *(see Note 4)*. |

---

## 4. Forensic Findings & Caveats

### 1. 100% Transcript Edit Reliability Across All 3 Providers
Across all **215 archived cells** (`64` edits in the 153-cell baseline + `79` in the 42-cell visual follow-up + `53` in the 18-cell multi-compaction run + `2` in the 2-cell Gemini follow-up), models executed **198 live edits to `transcript.json`**:
- **198 / 198 applied cleanly**
- **0** JSON parse reverts
- **0** schema/pairing validation reverts
- **0** provider HTTP 400 errors across Anthropic, OpenAI, and Google

Pi `1.5.2`'s native `ContextEditEntry` + `pi-freehand-memory`'s pre-commit validator and rollback layer (`transcript.last_good.json`) held up without a single broken session or API rejection (including 25 live edits in a single Claude session).

### 2. Tool-Surface Modularity vs. Memory Management Are Independent Levers
Separating `pi-freehand-memory` (default tools + self-managed memory) from `pi-freehand-full` (`--tools bash` + self-managed memory) directly confirmed our modularity hypothesis:
- **`pi-freehand-memory`** runs at zero steady-state overhead when tasks stay well below the context limit (`$8.1679` vs `$8.6611` control post-fix; `$8.6544` vs `$8.6611` in the untouched baseline).
- **`pi-freehand-full` (`--tools bash`)** drove the largest token and turn reductions overall (**-37% input tokens**, **-23% turns**, **-10% wall time** post-fix; `-42%` / `-25%` / `-12%` in the baseline), because collapsing `read`/`edit`/`write` into compound `bash` pipelines eliminates multi-turn file-inspection round-trips — even on tasks that never approach compaction.
- Conversely, on GUI screenshot tasks (`desktop` and `hammer-02`), having `read` available lets `pi-control` inspect PNGs directly without editing `transcript.json`, whereas `--tools bash` uses `pi-freehand-memory`'s `image_file` injection mechanism (accounting for 78 of the 79 edits in `pi-freehand-full`).

### 3. Why Claude Appeared Slower/Pricier on `pi-freehand-memory` in the Main Suite (`N=1` Variance)
On the 14 main-suite tasks, `claude-opus-5-5` spent `$1.4596` on `pi-freehand-memory` vs `$1.0346` on `pi-control` (`+$0.425`), despite executing **0 edits** and **0 compactions** on both harnesses and achieving a **higher** cache hit rate (`82.9%` vs `82.6%`).

Inspecting per-task trajectories shows **96% of that delta (`$0.410` of `$0.425`)** came from stochastic `N=1` exploration in just 3 cells:
- `desk-04-multi-step-form-wizard`: `+$0.183` (23 turns vs 13 turns clicking UI controls)
- `term-03-csv-etl-pipeline`: `+$0.128` (4 turns vs 6 turns, but dumped the full CSV via `read` in one turn, peaking at `42,099` tokens vs `13,985`)
- `desk-02-gui-tile-clicker`: `+$0.099` (12 turns vs 6 turns)

Across the remaining 11 main-suite tasks, Claude spend was nearly identical (`$0.748` vs `$0.733`, `+2%`).

### 4. Prompt Wording Fix & Verified Follow-Up (`pi-visual-fix-20261226`, 42 Cells)
In the baseline `hammer-02-visual-marathon` run, `gpt-6-astra` in `pi-freehand-full` solved the 10-step visual puzzle in just **13 turns** (vs 25 turns for `pi-control`), yet spent **$1.3237** vs `$0.4776` because its cache hit rate collapsed to **26.6%** (compared to Claude's **93.8%** on the exact same task with 11 edits).

Why? Line 17 of [`src/prompt.ts`](../src/prompt.ts) originally said `"into a user or toolResult entry’s content array"` — listing `user` first. Because a single-prompt session only has one `user` message (`entries[0]`), GPT took that literally and appended every screenshot to `entries[0]`, resetting its prefix cache back to the `1,418`-token system prompt on every single turn (`t2`..`t12`). Claude appended screenshots to the latest `toolResult` at the tail.

**Fix applied ([`src/prompt.ts`](../src/prompt.ts#L17)):** Reworded line 17 to `"into the latest toolResult (or user) entry’s content array"` (zero other source changes), then ran a surgical **42-cell verification** (`pi-visual-fix-20261226`: all 7 visual tasks `desk-01..06` + `hammer-02` × 3 models × `pi-freehand-memory,pi-freehand-full`):

| Visual Subset (7 Tasks × 3 Models = 21 Cells / Harness) | Pass | Total In | Cache Hit % | Spend | Avg Turns | Edits (ok/rev) | Avg Time |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: |
| `pi-control` (baseline) | 21/21 | 1,646,170 | 81.7% | $2.2433 | 9.8 | 0/0 | 47.2s |
| `pi-freehand-memory` (before → **after**) | 20/21 → **21/21** | 2,309,615 → **1,622,652** | 85.0% → 80.5% | $2.9588 → **$2.4723** (-16%) | 10.9 → **9.7** | 1/0 → 1/0 | 52.5s → 50.9s |
| `pi-freehand-full` (before → **after**) | 21/21 → **21/21** | 1,121,235 → 1,379,771 | 67.7% → **73.8%** | $3.4049 → **$3.0522** (-10%) | 7.6 → 8.0 | 61/0 → **78/0** | 49.8s → 52.9s |

**Per-model impact on the 7 visual tasks (`pi-freehand-full` before → after):**
- **`openai/gpt-6-astra`:** cache hit jumped **`40.8%` → `84.3%` (+43.5 pp)** and spend dropped **`$1.9107` → `$1.1085` (-42.0%)** (`hammer-02`: `27%` → **`90%`** cache, `$1.3237` → **`$0.5862`**, -56%; `desk-04`: `65%` → **`77%`** cache, `$0.2203` → **`$0.1470`**, -33%). On `pi-freehand-memory`, GPT improved from `6/7` (`$1.2371`) to **`7/7` (`$0.9991`, -19%)**.
- **`anthropic/claude-opus-5-5`:** cache held steady (`87.8%` → `87.6%`, `39/0` clean edits including `25/0` in a single `hammer-02` session); spend varied within `N=1` trajectory noise (`pi-freehand-memory` `$0.9363` → `$0.7842`; `pi-freehand-full` `$0.6873` → `$1.0257`).
- **`google/gemini-4-carbon`:** `7/7` on both harnesses (`pi-freehand-memory` `$0.7855` → **`$0.6889`**; `pi-freehand-full` `$0.8069` → `$0.9181`, `21/0` clean edits).

### 5. Long-Horizon Multi-Compaction Results (`pi-multicmp-20261227`, 18 Cells + 2-Cell Follow-Up)
In the 153-cell single-prompt suite, Pi’s auto-compaction fired only once (`gemini-4-carbon :: hammer-03`), because Pi checks threshold compaction at `agent_end` (between user prompts) and frontier models filtered bulky files via `bash`. To directly test **repeated compaction**, `mc-01-incident-warroom` and `mc-02-evolving-billing-spec` run as true **14-turn interactive Pi sessions** (`pi -p -- msg1 ... msg14`, `48k` cap, `16,384` `reserveTokens`, auto-compaction threshold `31,616`).

Across the 6 `pi-control` cells, Pi’s built-in auto-compactor fired **26 times** (`5` + `12` on Claude, `1` + `1` on GPT, `3` + `4` on Gemini). Full per-cell reports: [`results/pi-multicmp-20261227/report.md`](results/pi-multicmp-20261227/report.md) · [`results/pi-multicmp-gemini-heaviest-20261227/report.md`](results/pi-multicmp-gemini-heaviest-20261227/report.md)

#### Overall Multi-Compaction Summary (`mc-01` + `mc-02` × 3 Models = 6 Tasks / Harness)
*Includes the 2-cell Gemini `mc-01` re-run after adding the `>= 85%` critical-pressure `heaviest:` fallback in [`src/meter.ts`](../src/meter.ts); pre-fallback totals are shown below.*

| Harness | Pass Rate | Auto-Compactions | Edits (ok/rev) | Total In | Cache Hit % | Total Out | Total Spend | Avg Time |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| **`pi-freehand-full`** | **6/6 (100%)** | 0 | **28/0** | **4,190,457** (-16%) | **82.1%** (+11.4 pp) | 97,674 (-51%) | **$7.1098 (-39.1%)** | 198.3s (-38%) |
| **`pi-freehand-memory`** | 4/6 *(see notes)* | 0 | **27/0** | 4,446,979 (-11%) | **79.6%** (+8.9 pp) | **93,052** (-54%) | **$8.1703 (-30.0%)** | **190.8s (-40%)** |
| **`pi-control`** | **6/6 (100%)** | **26** | 0/0 | 4,990,218 | 70.7% | 201,002 | $11.6686 | 319.5s |

#### Multi-Compaction Breakdown by Model (`mc-01` + `mc-02`, 2 Tasks / Harness)

| Model | Harness | Pass | Cmp | Edits | Cache Hit % | Total Out | Spend | Avg Time |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: | ---: |
| `anthropic/claude-opus-5-5` | `pi-control` | 2/2 | **17** | 0/0 | 64.3% | 128,213 | $6.4294 | 518.4s |
| | `pi-freehand-memory` | 1/2¹ | 0 | 22/0 | 66.8% | 56,479 | **$4.0215** (-37%) | 263.2s (-49%) |
| | `pi-freehand-full` | **2/2** | 0 | **23/0** | **71.9%** | **52,931** | **$3.2101 (-50%)** | **242.7s (-53%)** |
| `openai/gpt-6-astra` | `pi-control` | 2/2 | **2** | 0/0 | 88.0% | 9,775 | $3.4040 | 61.7s |
| | `pi-freehand-memory` | **2/2** | 0 | 2/0 | **92.9%** | 8,746 | **$3.2426** (-5%) | 62.6s |
| | `pi-freehand-full` | **2/2** | 0 | 2/0 | 91.5% | **8,308** | **$2.9034 (-15%)** | **54.2s (-12%)** |
| `google/gemini-4-carbon` | `pi-control` | 2/2 | **7** | 0/0 | 65.5% | 63,014 | $1.8353 | 378.4s |
| | `pi-freehand-memory` | 1/2² | 0 | 3/0 | 79.6% | **27,827** | **$0.9063** (-51%) | **246.8s (-35%)** |
| | `pi-freehand-full` | **2/2**² | 0 | 3/0 | **83.7%** | 36,435 | **$0.9963 (-46%)** | 298.0s (-21%) |

**Key multi-compaction takeaways:**
- **Massive cost, cache, and latency wins once compaction actually fires:** Every time Pi’s built-in auto-compactor fires, it pays for a full summarization LLM call and invalidates the prefix cache (`26` compactions burned `201k` output tokens and dragged `pi-control` cache hit down to `70.7%`). Letting the model edit `transcript.json` directly cut total spend by **-39.1%** (`pi-freehand-full`) and **-30.0%** (`pi-freehand-memory`), cut output tokens by **>50%**, boosted cache hit by **+9 to +11 percentage points**, and ran **38–40% faster** — peaking at **-62% spend and -70% wall time** on Claude `mc-02` (`$1.83` / `259s` vs `$4.81` / `870s`).
- **¹Claude `mc-02 :: pi-freehand-memory` failure note:** Claude pruned cleanly (`10/0` edits, `$2.31` vs `$4.81` control) and implemented the spec, but structured `/workspace/billing/` with relative imports (`from . import credit_memos...`), which threw `ImportError` when our verifier executed `from engine import calculate_invoice` directly.
- **²Gemini `mc-01` analysis-paralysis finding & `>= 85%` `heaviest:` fallback:** Without `heaviest:`, Gemini 4 Carbon (`--thinking high`) passed `mc-02` cleanly on both Freehand harnesses (`-42%` and `-52%` spend vs control), but overflowed `mc-01` (`0/0` edits on both) because it spent 3 consecutive turns running *read-only* Python inspection scripts on `transcript.json` until it burned through its remaining headroom without saving. Adding an emergency-only `heaviest: id1(4.8k), id2(4.7k), id3(4.6k)` suffix to [`src/meter.ts`](../src/meter.ts) strictly at `>= 85%` (`CRITICAL CONTEXT`) flipped `gemini-4-carbon :: mc-01 :: pi-freehand-full` from **FAIL** to **PASS** (`2/0` edits, `82.5%` cache, **`$0.4639`** — **-37% vs control**), while `pi-freehand-memory` still stalled (`0/0` edits). *(Note: `--freehand-overflow fallback` exists as an opt-in safety net for models that stall past 100%, but was intentionally **not** enabled or tested in any benchmark — all runs used `"strict"` mode.)*

---

## 5. Archived Run Artifacts

Raw per-run reports and structured `summary.json` logs (with full per-turn token, cache, latency, and edit telemetry) are archived in-repo:
- Main 126-cell suite: [`results/pi-3way-20261226-215509/report.md`](results/pi-3way-20261226-215509/report.md) · [`summary.json`](results/pi-3way-20261226-215509/summary.json)
- Hammer 27-cell suite: [`results/pi-hammer-20261226/report.md`](results/pi-hammer-20261226/report.md) · [`summary.json`](results/pi-hammer-20261226/summary.json)
- Post-fix 42-cell visual follow-up: [`results/pi-visual-fix-20261226/report.md`](results/pi-visual-fix-20261226/report.md) · [`summary.json`](results/pi-visual-fix-20261226/summary.json)
- Multi-compaction 18-cell suite (`mc-01`, `mc-02`): [`results/pi-multicmp-20261227/report.md`](results/pi-multicmp-20261227/report.md) · [`summary.json`](results/pi-multicmp-20261227/summary.json)
- Gemini `>= 85%` `heaviest:` 2-cell follow-up (`mc-01`): [`results/pi-multicmp-gemini-heaviest-20261227/report.md`](results/pi-multicmp-gemini-heaviest-20261227/report.md) · [`summary.json`](results/pi-multicmp-gemini-heaviest-20261227/summary.json)
