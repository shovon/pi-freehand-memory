# Pi Freehand Memory Benchmark Report — pi-multicmp-20261227

Generated: 2026-12-27T18:45:00Z | Completed cells: 18

## Overall Summary by Harness

| Harness | Score | Terminal | Desktop | Compaction | Hammer | MultiCmp | Total In | Cache Hit % | Total Out | Spend ($) | Avg Turns | Edits (ok/rev) | Compactions | Avg Time (s) |
| --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| pi-control | 6/6 (100%) | 0/0 | 0/0 | 0/0 | 0/0 | 6/6 | 4,990,218 | 70.7% | 201,002 | $11.6686 | 34.5 | 0/0 | 26 | 319.5 |
| pi-freehand-memory | 4/6 (67%) | 0/0 | 0/0 | 0/0 | 0/0 | 4/6 | 4,372,518 | 79.3% | 93,499 | $8.1635 | 32.0 | 27/0 | 0 | 209.7 |
| pi-freehand-full | 5/6 (83%) | 0/0 | 0/0 | 0/0 | 0/0 | 5/6 | 3,945,605 | 81.7% | 89,336 | $6.9496 | 32.3 | 26/0 | 0 | 173.1 |

## Summary by Model & Harness

| Model | Harness | Score | Terminal | Desktop | Compaction | Hammer | MultiCmp | Total In | Cache Hit % | Total Out | Spend ($) | Avg Turns | Edits (ok/rev) | Compactions | Avg Time (s) |
| --- | --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| anthropic/claude-opus-5-5 | pi-control | 2/2 (100%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 2/2 ($6.429) | 2,126,072 | 64.3% | 128,213 | $6.4294 | 36.5 | 0/0 | 17 | 518.4 |
| anthropic/claude-opus-5-5 | pi-freehand-memory | 1/2 (50%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 1/2 ($4.021) | 1,610,605 | 66.8% | 56,479 | $4.0215 | 34.5 | 22/0 | 0 | 263.2 |
| anthropic/claude-opus-5-5 | pi-freehand-full | 2/2 (100%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 2/2 ($3.210) | 1,388,185 | 71.9% | 52,931 | $3.2101 | 39.0 | 23/0 | 0 | 242.7 |
| openai/gpt-6-astra | pi-control | 2/2 (100%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 2/2 ($3.404) | 1,268,138 | 88.0% | 9,775 | $3.4040 | 32.5 | 0/0 | 2 | 61.7 |
| openai/gpt-6-astra | pi-freehand-memory | 2/2 (100%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 2/2 ($3.243) | 1,549,145 | 92.9% | 8,746 | $3.2426 | 34.5 | 2/0 | 0 | 62.6 |
| openai/gpt-6-astra | pi-freehand-full | 2/2 (100%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 2/2 ($2.903) | 1,258,908 | 91.5% | 8,308 | $2.9034 | 30.5 | 2/0 | 0 | 54.2 |
| google/gemini-4-carbon | pi-control | 2/2 (100%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 2/2 ($1.835) | 1,596,008 | 65.5% | 63,014 | $1.8353 | 34.5 | 0/0 | 7 | 378.4 |
| google/gemini-4-carbon | pi-freehand-memory | 1/2 (50%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 1/2 ($0.899) | 1,212,768 | 78.5% | 28,274 | $0.8995 | 27.0 | 3/0 | 0 | 303.3 |
| google/gemini-4-carbon | pi-freehand-full | 1/2 (50%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 1/2 ($0.836) | 1,298,512 | 82.8% | 28,097 | $0.8361 | 27.5 | 1/0 | 0 | 222.4 |

## Per-Task Breakdown

| Task | Cat | Model | Harness | Pass | Turns | In (Cached%) | Out | Peak Ctx | Spend ($) | Edits (ok/parse/schema/400) | Cmp | Sec | Error |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- |
| mc-01-incident-warroom | multi-compaction | anthropic/claude-opus-5-5 | pi-control | PASS | 30 | 837,768 (71%) | 16,321 | 36,031 | $1.6170 | 0/0/0/0 | 5 | 166.7 |  |
| mc-01-incident-warroom | multi-compaction | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 31 | 627,676 (59%) | 16,976 | 30,874 | $1.7122 | 12/0/0/0 | 0 | 148.7 |  |
| mc-01-incident-warroom | multi-compaction | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 46 | 782,737 (79%) | 22,476 | 27,143 | $1.3805 | 13/0/0/0 | 0 | 226.0 |  |
| mc-02-evolving-billing-spec | multi-compaction | anthropic/claude-opus-5-5 | pi-control | PASS | 43 | 1,288,304 (60%) | 111,892 | 35,020 | $4.8123 | 0/0/0/0 | 12 | 870.1 |  |
| mc-02-evolving-billing-spec | multi-compaction | anthropic/claude-opus-5-5 | pi-freehand-memory | FAIL | 38 | 982,929 (72%) | 39,503 | 42,914 | $2.3093 | 10/0/0/0 | 0 | 377.7 |  |
| mc-02-evolving-billing-spec | multi-compaction | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 32 | 605,448 (62%) | 30,455 | 34,331 | $1.8296 | 10/0/0/0 | 0 | 259.4 |  |
| mc-01-incident-warroom | multi-compaction | openai/gpt-6-astra | pi-control | PASS | 32 | 662,202 (88%) | 2,806 | 33,577 | $1.6579 | 0/0/0/0 | 1 | 44.5 |  |
| mc-01-incident-warroom | multi-compaction | openai/gpt-6-astra | pi-freehand-memory | PASS | 33 | 651,655 (90%) | 2,688 | 41,943 | $1.5517 | 2/0/0/0 | 0 | 56.7 |  |
| mc-01-incident-warroom | multi-compaction | openai/gpt-6-astra | pi-freehand-full | PASS | 31 | 613,635 (89%) | 2,685 | 41,445 | $1.5042 | 2/0/0/0 | 0 | 45.1 |  |
| mc-02-evolving-billing-spec | multi-compaction | openai/gpt-6-astra | pi-control | PASS | 33 | 605,936 (88%) | 6,969 | 33,445 | $1.7461 | 0/0/0/0 | 1 | 78.9 |  |
| mc-02-evolving-billing-spec | multi-compaction | openai/gpt-6-astra | pi-freehand-memory | PASS | 36 | 897,490 (95%) | 6,058 | 42,570 | $1.6909 | 0/0/0/0 | 0 | 68.5 |  |
| mc-02-evolving-billing-spec | multi-compaction | openai/gpt-6-astra | pi-freehand-full | PASS | 30 | 645,273 (94%) | 5,623 | 41,047 | $1.3992 | 0/0/0/0 | 0 | 63.4 |  |
| mc-01-incident-warroom | multi-compaction | google/gemini-4-carbon | pi-control | PASS | 32 | 764,058 (69%) | 20,996 | 34,759 | $0.7358 | 0/0/0/0 | 3 | 274.1 |  |
| mc-01-incident-warroom | multi-compaction | google/gemini-4-carbon | pi-freehand-memory | FAIL | 19 | 470,093 (85%) | 7,902 | 48,308 | $0.2591 | 0/0/0/0 | 0 | 268.6 | bench-guard: context_window_cap_exceeded (48308 > 48000) |
| mc-01-incident-warroom | multi-compaction | google/gemini-4-carbon | pi-freehand-full | FAIL | 20 | 512,681 (80%) | 5,327 | 49,064 | $0.3037 | 0/0/0/0 | 0 | 115.3 | bench-guard: context_window_cap_exceeded (49064 > 48000) |
| mc-02-evolving-billing-spec | multi-compaction | google/gemini-4-carbon | pi-control | PASS | 37 | 831,950 (62%) | 42,018 | 34,130 | $1.0995 | 0/0/0/0 | 4 | 482.8 |  |
| mc-02-evolving-billing-spec | multi-compaction | google/gemini-4-carbon | pi-freehand-memory | PASS | 35 | 742,675 (74%) | 20,372 | 35,494 | $0.6404 | 3/0/0/0 | 0 | 338.0 |  |
| mc-02-evolving-billing-spec | multi-compaction | google/gemini-4-carbon | pi-freehand-full | PASS | 35 | 785,831 (85%) | 22,770 | 41,919 | $0.5324 | 1/0/0/0 | 0 | 329.5 |  |
