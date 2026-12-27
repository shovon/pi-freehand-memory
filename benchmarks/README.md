# Pi Freehand Memory Benchmarks

> **Latest Results:** See **[RESULTS.md](RESULTS.md)** for full findings across all 215 archived cells (`pi-3way-20261226-215509` + `pi-hammer-20261226` + `pi-visual-fix-20261226` + `pi-multicmp-20261227` + `pi-multicmp-gemini-heaviest-20261227`).

Reproducible 3-way terminal + desktop benchmark suite comparing:

1. **`pi-control`** — Naked Pi `1.5.2` (default `read`/`bash`/`edit`/`write` tools + default auto-compaction).
2. **`pi-freehand-memory`** — Pi `1.5.2` with default tools + `pi-freehand-memory` (`compaction.enabled: false`).
3. **`pi-freehand-full`** — Pi `1.5.2` configured like Freehand (`--tools bash` + `pi-freehand-memory`, `compaction.enabled: false`).

Uses the same 12 automated terminal + desktop tasks (6 terminal + 6 Xvfb `:99` desktop tasks) and pricing table as [`ai-agent-library/benchmarks/freehand-vs-vercel`](https://github.com/shovon/ai-patterns/tree/main/benchmarks/freehand-vs-vercel), plus:
- **Compaction-stress suite (`--suite compaction`):** `cmp-01-ephemeral-stream-audit`, `cmp-02-noisy-multi-stage-debug` under a shared 64k-token context cap.
- **Transcript-hammering suite (`--suite hammer`):** `hammer-01-prose-contradictions` (12 ~14 KB natural-language RFCs under 48k cap), `hammer-02-visual-marathon` (10-step one-way visual GUI console under 48k cap), and `hammer-03-tight-budget-refactor` (8-module interdependent commerce codebase under 36k cap).
- **Long-horizon multi-compaction suite (`--suite multi-compaction`):** 3 true multi-turn Pi sessions (`pi -p -- msg1 ... msgN`, firing `agent_end` and auto-compaction checks after every user turn) streaming ~39k–41k raw tokens under 28k–32k caps to force 2–4 generations of auto-compaction in `pi-control` and 2–4 active `transcript.json` pruning rounds in `pi-freehand-*`: `mc-01-incident-warroom` (14 turns), `mc-02-evolving-billing-spec` (14 turns), and `mc-03-visual-design-review` (12 live Xvfb one-way visual turns).

## Running on DigitalOcean (Detached)

```bash
# 1. Provision disposable Ubuntu 24.04 s-4vcpu-8gb droplet (uses doctl)
bash benchmarks/deploy/provision-do.sh

# 2. Sync repo + .env and build pi-freehand-bench:latest Docker image
bash benchmarks/deploy/deploy-do.sh

# 3. Launch detached 126-cell main run (returns immediately; runs in tmux on droplet)
#    (Use --suite hammer for the 27-cell transcript-hammering suite)
bash benchmarks/deploy/run-detached-do.sh \
  --suite all \
  --harnesses pi-control,pi-freehand-memory,pi-freehand-full \
  --models anthropic/claude-opus-5-5,openai/gpt-6-astra,google/gemini-4-carbon

# 4. Monitor / fetch / destroy
bash benchmarks/deploy/status-do.sh
bash benchmarks/deploy/fetch-do.sh
bash benchmarks/deploy/destroy-do.sh
```
