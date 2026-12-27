# Pi Freehand Memory Benchmarks

> **Latest Results:** See **[RESULTS.md](RESULTS.md)** for full findings across all 195 cells (`pi-3way-20261226-215509` + `pi-hammer-20261226` + `pi-visual-fix-20261226`).

Reproducible 3-way terminal + desktop benchmark suite comparing:

1. **`pi-control`** — Naked Pi `1.5.2` (default `read`/`bash`/`edit`/`write` tools + default auto-compaction).
2. **`pi-freehand-memory`** — Pi `1.5.2` with default tools + `pi-freehand-memory` (`compaction.enabled: false`).
3. **`pi-freehand-full`** — Pi `1.5.2` configured like Freehand (`--tools bash` + `pi-freehand-memory`, `compaction.enabled: false`).

Uses the same 12 automated terminal + desktop tasks (6 terminal + 6 Xvfb `:99` desktop tasks) and pricing table as [`ai-agent-library/benchmarks/freehand-vs-vercel`](https://github.com/shovon/ai-patterns/tree/main/benchmarks/freehand-vs-vercel), plus:
- **Compaction-stress suite (`--suite compaction`):** `cmp-01-ephemeral-stream-audit`, `cmp-02-noisy-multi-stage-debug` under a shared 64k-token context cap.
- **Transcript-hammering suite (`--suite hammer`):** `hammer-01-prose-contradictions` (12 ~14 KB natural-language RFCs under 48k cap), `hammer-02-visual-marathon` (10-step one-way visual GUI console under 48k cap), and `hammer-03-tight-budget-refactor` (8-module interdependent commerce codebase under 36k cap).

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
