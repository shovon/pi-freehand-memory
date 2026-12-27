# Pi Freehand Memory Benchmark Report — pi-multicmp-gemini-heaviest-20261227

Generated: 2026-12-27T18:46:13.497Z | Completed cells: 2

## Overall Summary by Harness

| Harness | Score | Terminal | Desktop | Compaction | Hammer | MultiCmp | Total In | Cache Hit % | Total Out | Spend ($) | Avg Turns | Edits (ok/rev) | Compactions | Avg Time (s) |
| --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| pi-freehand-memory | 0/1 (0%) | 0/0 | 0/0 | 0/0 | 0/0 | 0/1 | 544,554 | 86.8% | 7,455 | $0.2659 | 21.0 | 0/0 | 0 | 155.5 |
| pi-freehand-full | 1/1 (100%) | 0/0 | 0/0 | 0/0 | 0/0 | 1/1 | 757,533 | 82.5% | 13,665 | $0.4639 | 32.0 | 2/0 | 0 | 266.4 |

## Summary by Model & Harness

| Model | Harness | Score | Terminal | Desktop | Compaction | Hammer | MultiCmp | Total In | Cache Hit % | Total Out | Spend ($) | Avg Turns | Edits (ok/rev) | Compactions | Avg Time (s) |
| --- | --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| google/gemini-4-carbon | pi-freehand-memory | 0/1 (0%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 0/1 ($0.266) | 544,554 | 86.8% | 7,455 | $0.2659 | 21.0 | 0/0 | 0 | 155.5 |
| google/gemini-4-carbon | pi-freehand-full | 1/1 (100%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 1/1 ($0.464) | 757,533 | 82.5% | 13,665 | $0.4639 | 32.0 | 2/0 | 0 | 266.4 |

## Per-Task Breakdown

| Task | Cat | Model | Harness | Pass | Turns | In (Cached%) | Out | Peak Ctx | Spend ($) | Edits (ok/parse/schema/400) | Cmp | Sec | Error |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- |
| mc-01-incident-warroom | multi-compaction | google/gemini-4-carbon | pi-freehand-memory | FAIL | 21 | 544,554 (87%) | 7,455 | 49,505 | $0.2659 | 0/0/0/0 | 0 | 155.5 | bench-guard: context_window_cap_exceeded (49505 > 48000) |
| mc-01-incident-warroom | multi-compaction | google/gemini-4-carbon | pi-freehand-full | PASS | 32 | 757,533 (83%) | 13,665 | 39,092 | $0.4639 | 2/0/0/0 | 0 | 266.4 |  |
