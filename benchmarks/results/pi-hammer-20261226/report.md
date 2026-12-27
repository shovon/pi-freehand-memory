# Pi Freehand Memory Benchmark Report — pi-hammer-20261226

Generated: 2026-12-26T22:30:59.658Z | Completed cells: 27

## Overall Summary by Harness

| Harness | Score | Terminal | Desktop | Compaction | Hammer | Total In | Cache Hit % | Total Out | Spend ($) | Avg Turns | Edits (ok/rev) | Compactions | Avg Time (s) |
| --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| pi-control | 9/9 (100%) | 0/0 | 0/0 | 0/0 | 9/9 | 1,877,579 | 83.8% | 65,162 | $2.9909 | 15.9 | 0/0 | 1 | 98.4 |
| pi-freehand-memory | 8/9 (89%) | 0/0 | 0/0 | 0/0 | 8/9 | 2,087,310 | 85.0% | 62,570 | $3.2190 | 16.6 | 2/0 | 0 | 114.9 |
| pi-freehand-full | 9/9 (100%) | 0/0 | 0/0 | 0/0 | 9/9 | 1,125,683 | 71.3% | 64,487 | $3.4372 | 10.7 | 33/0 | 0 | 92.8 |

## Summary by Model & Harness

| Model | Harness | Score | Terminal | Desktop | Compaction | Hammer | Total In | Cache Hit % | Total Out | Spend ($) | Avg Turns | Edits (ok/rev) | Compactions | Avg Time (s) |
| --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| anthropic/claude-opus-5-5 | pi-control | 3/3 (100%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 3/3 ($0.600) | 460,343 | 88.1% | 12,298 | $0.6002 | 15.0 | 0/0 | 0 | 58.4 |
| anthropic/claude-opus-5-5 | pi-freehand-memory | 3/3 (100%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 3/3 ($0.652) | 598,128 | 89.7% | 11,877 | $0.6519 | 14.7 | 1/0 | 0 | 67.6 |
| anthropic/claude-opus-5-5 | pi-freehand-full | 3/3 (100%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 3/3 ($0.605) | 461,432 | 88.3% | 12,751 | $0.6053 | 13.3 | 11/0 | 0 | 58.5 |
| openai/gpt-6-astra | pi-control | 3/3 (100%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 3/3 ($1.467) | 527,339 | 90.1% | 6,748 | $1.4670 | 16.7 | 0/0 | 0 | 37.1 |
| openai/gpt-6-astra | pi-freehand-memory | 2/3 (67%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 2/3 ($1.675) | 699,793 | 92.1% | 6,797 | $1.6754 | 21.3 | 0/0 | 0 | 46.6 |
| openai/gpt-6-astra | pi-freehand-full | 3/3 (100%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 3/3 ($2.075) | 248,287 | 48.7% | 7,236 | $2.0749 | 8.3 | 10/0 | 0 | 29.4 |
| google/gemini-4-carbon | pi-control | 3/3 (100%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 3/3 ($0.924) | 889,897 | 77.9% | 46,116 | $0.9237 | 16.0 | 0/0 | 1 | 199.7 |
| google/gemini-4-carbon | pi-freehand-memory | 3/3 (100%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 3/3 ($0.892) | 789,389 | 75.1% | 43,896 | $0.8917 | 13.7 | 1/0 | 0 | 230.5 |
| google/gemini-4-carbon | pi-freehand-full | 3/3 (100%) | 0/0 ($0.000) | 0/0 ($0.000) | 0/0 ($0.000) | 3/3 ($0.757) | 415,964 | 65.8% | 44,500 | $0.7570 | 10.3 | 12/0 | 0 | 190.5 |

## Per-Task Breakdown

| Task | Cat | Model | Harness | Pass | Turns | In (Cached%) | Out | Peak Ctx | Spend ($) | Edits (ok/parse/schema/400) | Sec | Error |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- |
| hammer-01-prose-contradictions | hammer | anthropic/claude-opus-5-5 | pi-control | PASS | 6 | 136,535 (79%) | 1,938 | 29,338 | $0.2069 | 0/0/0/0 | 24.0 |  |
| hammer-01-prose-contradictions | hammer | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 4 | 56,166 (54%) | 1,903 | 24,164 | $0.1723 | 1/0/0/0 | 19.4 |  |
| hammer-01-prose-contradictions | hammer | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 6 | 92,686 (78%) | 2,512 | 20,023 | $0.1649 | 0/0/0/0 | 29.4 |  |
| hammer-02-visual-marathon | hammer | anthropic/claude-opus-5-5 | pi-control | PASS | 33 | 275,735 (95%) | 6,023 | 13,863 | $0.2361 | 0/0/0/0 | 114.8 |  |
| hammer-02-visual-marathon | hammer | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 34 | 484,765 (96%) | 6,167 | 22,547 | $0.3225 | 0/0/0/0 | 143.9 |  |
| hammer-02-visual-marathon | hammer | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 28 | 318,296 (94%) | 6,090 | 18,122 | $0.2796 | 11/0/0/0 | 109.8 |  |
| hammer-03-tight-budget-refactor | hammer | anthropic/claude-opus-5-5 | pi-control | PASS | 6 | 48,073 (74%) | 4,337 | 13,968 | $0.1572 | 0/0/0/0 | 36.4 |  |
| hammer-03-tight-budget-refactor | hammer | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 6 | 57,197 (75%) | 3,807 | 15,775 | $0.1571 | 0/0/0/0 | 39.5 |  |
| hammer-03-tight-budget-refactor | hammer | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 6 | 50,450 (72%) | 4,149 | 14,095 | $0.1608 | 0/0/0/0 | 36.3 |  |
| hammer-01-prose-contradictions | hammer | openai/gpt-6-astra | pi-control | PASS | 17 | 249,426 (90%) | 1,440 | 25,705 | $0.6175 | 0/0/0/0 | 32.3 |  |
| hammer-01-prose-contradictions | hammer | openai/gpt-6-astra | pi-freehand-memory | PASS | 15 | 214,226 (87%) | 918 | 26,902 | $0.5699 | 0/0/0/0 | 20.9 |  |
| hammer-01-prose-contradictions | hammer | openai/gpt-6-astra | pi-freehand-full | PASS | 7 | 94,213 (73%) | 960 | 25,813 | $0.4392 | 0/0/0/0 | 13.3 |  |
| hammer-02-visual-marathon | hammer | openai/gpt-6-astra | pi-control | PASS | 25 | 217,645 (93%) | 1,595 | 15,618 | $0.4776 | 0/0/0/0 | 41.7 |  |
| hammer-02-visual-marathon | hammer | openai/gpt-6-astra | pi-freehand-memory | FAIL | 41 | 423,954 (96%) | 3,146 | 17,342 | $0.7817 | 0/0/0/0 | 84.2 | bench-guard: max_turns_reached (40/40) |
| hammer-02-visual-marathon | hammer | openai/gpt-6-astra | pi-freehand-full | PASS | 13 | 124,025 (27%) | 3,049 | 17,856 | $1.3237 | 10/0/0/0 | 42.6 |  |
| hammer-03-tight-budget-refactor | hammer | openai/gpt-6-astra | pi-control | PASS | 8 | 60,268 (82%) | 3,713 | 10,940 | $0.3719 | 0/0/0/0 | 37.4 |  |
| hammer-03-tight-budget-refactor | hammer | openai/gpt-6-astra | pi-freehand-memory | PASS | 8 | 61,613 (82%) | 2,733 | 10,904 | $0.3238 | 0/0/0/0 | 34.8 |  |
| hammer-03-tight-budget-refactor | hammer | openai/gpt-6-astra | pi-freehand-full | PASS | 5 | 30,049 (65%) | 3,227 | 10,482 | $0.3120 | 0/0/0/0 | 32.4 |  |
| hammer-01-prose-contradictions | hammer | google/gemini-4-carbon | pi-control | PASS | 7 | 121,191 (72%) | 5,655 | 30,529 | $0.1336 | 0/0/0/0 | 88.7 |  |
| hammer-01-prose-contradictions | hammer | google/gemini-4-carbon | pi-freehand-memory | PASS | 7 | 136,178 (72%) | 7,818 | 34,399 | $0.1650 | 0/0/0/0 | 159.8 |  |
| hammer-01-prose-contradictions | hammer | google/gemini-4-carbon | pi-freehand-full | PASS | 6 | 97,808 (64%) | 7,284 | 33,399 | $0.1487 | 0/0/0/0 | 94.8 |  |
| hammer-02-visual-marathon | hammer | google/gemini-4-carbon | pi-control | PASS | 32 | 640,276 (83%) | 13,217 | 32,594 | $0.4068 | 0/0/0/0 | 262.7 |  |
| hammer-02-visual-marathon | hammer | google/gemini-4-carbon | pi-freehand-memory | PASS | 29 | 576,353 (80%) | 13,119 | 30,434 | $0.4032 | 1/0/0/0 | 321.0 |  |
| hammer-02-visual-marathon | hammer | google/gemini-4-carbon | pi-freehand-full | PASS | 17 | 200,130 (65%) | 17,627 | 20,737 | $0.3276 | 12/0/0/0 | 311.3 |  |
| hammer-03-tight-budget-refactor | hammer | google/gemini-4-carbon | pi-control | PASS | 9 | 128,430 (60%) | 27,244 | 27,357 | $0.3833 | 0/0/0/0 | 247.7 |  |
| hammer-03-tight-budget-refactor | hammer | google/gemini-4-carbon | pi-freehand-memory | PASS | 5 | 76,858 (41%) | 22,959 | 32,446 | $0.3235 | 0/0/0/0 | 210.8 |  |
| hammer-03-tight-budget-refactor | hammer | google/gemini-4-carbon | pi-freehand-full | PASS | 8 | 118,026 (67%) | 19,589 | 28,923 | $0.2807 | 0/0/0/0 | 165.6 |  |
