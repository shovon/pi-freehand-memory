# Pi Freehand Memory Benchmark Report — pi-visual-fix-20261226

Generated: 2026-12-27T01:24:14.299Z | Completed cells: 42

## Overall Summary by Harness

| Harness | Score | Terminal | Desktop | Compaction | Hammer | Total In | Cache Hit % | Total Out | Spend ($) | Avg Turns | Edits (ok/rev) | Compactions | Avg Time (s) |
| --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| pi-freehand-memory | 21/21 (100%) | 0/0 | 18/18 | 0/0 | 3/3 | 1,622,652 | 80.5% | 43,060 | $2.4723 | 9.7 | 1/0 | 0 | 50.9 |
| pi-freehand-full | 21/21 (100%) | 0/0 | 18/18 | 0/0 | 3/3 | 1,379,771 | 73.8% | 73,976 | $3.0522 | 8.0 | 78/0 | 0 | 52.9 |

## Summary by Model & Harness

| Model | Harness | Score | Terminal | Desktop | Compaction | Hammer | Total In | Cache Hit % | Total Out | Spend ($) | Avg Turns | Edits (ok/rev) | Compactions | Avg Time (s) |
| --- | --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| anthropic/claude-opus-5-5 | pi-freehand-memory | 7/7 (100%) | 0/0 ($0.000) | 6/6 ($0.557) | 0/0 ($0.000) | 1/1 ($0.228) | 702,669 | 89.3% | 14,100 | $0.7842 | 10.6 | 0/0 | 0 | 45.3 |
| anthropic/claude-opus-5-5 | pi-freehand-full | 7/7 (100%) | 0/0 ($0.000) | 6/6 ($0.560) | 0/0 ($0.000) | 1/1 ($0.465) | 671,770 | 87.6% | 24,582 | $1.0257 | 10.6 | 39/0 | 0 | 50.8 |
| openai/gpt-6-astra | pi-freehand-memory | 7/7 (100%) | 0/0 ($0.000) | 6/6 ($0.460) | 0/0 ($0.000) | 1/1 ($0.539) | 340,125 | 89.5% | 4,945 | $0.9991 | 8.9 | 0/0 | 0 | 17.0 |
| openai/gpt-6-astra | pi-freehand-full | 7/7 (100%) | 0/0 ($0.000) | 6/6 ($0.522) | 0/0 ($0.000) | 1/1 ($0.586) | 292,161 | 84.3% | 5,804 | $1.1085 | 7.1 | 18/0 | 0 | 15.3 |
| google/gemini-4-carbon | pi-freehand-memory | 7/7 (100%) | 0/0 ($0.000) | 6/6 ($0.397) | 0/0 ($0.000) | 1/1 ($0.292) | 579,858 | 64.5% | 24,015 | $0.6889 | 9.6 | 1/0 | 0 | 90.4 |
| google/gemini-4-carbon | pi-freehand-full | 7/7 (100%) | 0/0 ($0.000) | 6/6 ($0.541) | 0/0 ($0.000) | 1/1 ($0.377) | 415,840 | 44.2% | 43,590 | $0.9181 | 6.4 | 21/0 | 0 | 92.6 |

## Per-Task Breakdown

| Task | Cat | Model | Harness | Pass | Turns | In (Cached%) | Out | Peak Ctx | Spend ($) | Edits (ok/parse/schema/400) | Sec | Error |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- |
| desk-01-visual-badge-window | desktop | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 4 | 17,269 (68%) | 531 | 5,452 | $0.0403 | 0/0/0/0 | 11.6 |  |
| desk-01-visual-badge-window | desktop | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 4 | 13,685 (65%) | 728 | 4,683 | $0.0405 | 1/0/0/0 | 13.5 |  |
| desk-02-gui-tile-clicker | desktop | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 11 | 97,678 (86%) | 2,279 | 15,300 | $0.1323 | 0/0/0/0 | 46.5 |  |
| desk-02-gui-tile-clicker | desktop | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 6 | 29,149 (74%) | 1,502 | 7,161 | $0.0716 | 2/0/0/0 | 29.1 |  |
| desk-03-chart-to-csv | desktop | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 5 | 26,448 (78%) | 1,001 | 7,063 | $0.0530 | 0/0/0/0 | 13.4 |  |
| desk-03-chart-to-csv | desktop | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 6 | 25,729 (73%) | 1,500 | 6,594 | $0.0689 | 2/0/0/0 | 22.7 |  |
| desk-04-multi-step-form-wizard | desktop | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 17 | 217,455 (89%) | 3,672 | 24,520 | $0.2285 | 0/0/0/0 | 124.0 |  |
| desk-04-multi-step-form-wizard | desktop | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 15 | 177,538 (87%) | 5,820 | 20,929 | $0.2638 | 8/0/0/0 | 87.6 |  |
| desk-05-visual-triage-board | desktop | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 5 | 26,195 (78%) | 833 | 6,947 | $0.0490 | 0/0/0/0 | 15.1 |  |
| desk-05-visual-triage-board | desktop | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 6 | 21,147 (76%) | 1,052 | 4,905 | $0.0495 | 1/0/0/0 | 17.5 |  |
| desk-06-gui-layout-fix | desktop | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 5 | 26,579 (79%) | 1,062 | 6,910 | $0.0535 | 0/0/0/0 | 19.4 |  |
| desk-06-gui-layout-fix | desktop | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 4 | 22,103 (61%) | 1,027 | 8,565 | $0.0661 | 0/0/0/0 | 15.5 |  |
| hammer-02-visual-marathon | hammer | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 27 | 291,045 (95%) | 4,722 | 16,907 | $0.2277 | 0/0/0/0 | 86.8 |  |
| hammer-02-visual-marathon | hammer | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 33 | 382,419 (93%) | 12,953 | 21,503 | $0.4652 | 25/0/0/0 | 169.6 |  |
| desk-01-visual-badge-window | desktop | openai/gpt-6-astra | pi-freehand-memory | PASS | 4 | 10,341 (67%) | 213 | 3,434 | $0.0606 | 0/0/0/0 | 9.4 |  |
| desk-01-visual-badge-window | desktop | openai/gpt-6-astra | pi-freehand-full | PASS | 4 | 9,025 (60%) | 493 | 3,298 | $0.0747 | 1/0/0/0 | 9.1 |  |
| desk-02-gui-tile-clicker | desktop | openai/gpt-6-astra | pi-freehand-memory | PASS | 4 | 10,348 (66%) | 206 | 3,474 | $0.0607 | 0/0/0/0 | 8.2 |  |
| desk-02-gui-tile-clicker | desktop | openai/gpt-6-astra | pi-freehand-full | PASS | 4 | 8,905 (61%) | 383 | 3,195 | $0.0679 | 1/0/0/0 | 9.6 |  |
| desk-03-chart-to-csv | desktop | openai/gpt-6-astra | pi-freehand-memory | PASS | 4 | 10,507 (70%) | 416 | 3,153 | $0.0676 | 0/0/0/0 | 8.2 |  |
| desk-03-chart-to-csv | desktop | openai/gpt-6-astra | pi-freehand-full | PASS | 4 | 7,799 (62%) | 530 | 2,768 | $0.0685 | 1/0/0/0 | 9.8 |  |
| desk-04-multi-step-form-wizard | desktop | openai/gpt-6-astra | pi-freehand-memory | PASS | 9 | 38,908 (83%) | 381 | 6,549 | $0.1335 | 0/0/0/0 | 14.6 |  |
| desk-04-multi-step-form-wizard | desktop | openai/gpt-6-astra | pi-freehand-full | PASS | 8 | 30,486 (77%) | 726 | 6,343 | $0.1470 | 3/0/0/0 | 14.2 |  |
| desk-05-visual-triage-board | desktop | openai/gpt-6-astra | pi-freehand-memory | PASS | 3 | 7,427 (61%) | 185 | 2,923 | $0.0503 | 0/0/0/0 | 7.0 |  |
| desk-05-visual-triage-board | desktop | openai/gpt-6-astra | pi-freehand-full | PASS | 4 | 8,126 (63%) | 428 | 2,778 | $0.0645 | 1/0/0/0 | 6.9 |  |
| desk-06-gui-layout-fix | desktop | openai/gpt-6-astra | pi-freehand-memory | PASS | 5 | 16,049 (76%) | 529 | 3,911 | $0.0876 | 0/0/0/0 | 13.0 |  |
| desk-06-gui-layout-fix | desktop | openai/gpt-6-astra | pi-freehand-full | PASS | 4 | 11,301 (56%) | 623 | 4,233 | $0.0996 | 1/0/0/0 | 12.1 |  |
| hammer-02-visual-marathon | hammer | openai/gpt-6-astra | pi-freehand-memory | PASS | 33 | 246,545 (95%) | 3,015 | 12,233 | $0.5388 | 0/0/0/0 | 58.2 |  |
| hammer-02-visual-marathon | hammer | openai/gpt-6-astra | pi-freehand-full | PASS | 22 | 216,519 (90%) | 2,621 | 18,454 | $0.5862 | 10/0/0/0 | 45.6 |  |
| desk-01-visual-badge-window | desktop | google/gemini-4-carbon | pi-freehand-memory | PASS | 6 | 22,947 (34%) | 1,425 | 5,261 | $0.0452 | 0/0/0/0 | 34.5 |  |
| desk-01-visual-badge-window | desktop | google/gemini-4-carbon | pi-freehand-full | PASS | 4 | 12,790 (15%) | 2,363 | 5,384 | $0.0456 | 1/0/0/0 | 41.0 |  |
| desk-02-gui-tile-clicker | desktop | google/gemini-4-carbon | pi-freehand-memory | PASS | 8 | 39,360 (46%) | 2,040 | 7,201 | $0.0646 | 0/0/0/0 | 60.2 |  |
| desk-02-gui-tile-clicker | desktop | google/gemini-4-carbon | pi-freehand-full | PASS | 5 | 41,555 (57%) | 4,951 | 13,546 | $0.0878 | 2/0/0/0 | 65.3 |  |
| desk-03-chart-to-csv | desktop | google/gemini-4-carbon | pi-freehand-memory | PASS | 6 | 36,710 (51%) | 4,248 | 9,305 | $0.0803 | 0/0/0/0 | 55.8 |  |
| desk-03-chart-to-csv | desktop | google/gemini-4-carbon | pi-freehand-full | PASS | 6 | 40,468 (34%) | 7,498 | 13,342 | $0.1295 | 1/0/0/0 | 85.4 |  |
| desk-04-multi-step-form-wizard | desktop | google/gemini-4-carbon | pi-freehand-memory | PASS | 11 | 63,160 (50%) | 2,147 | 8,818 | $0.0874 | 0/0/0/0 | 125.6 |  |
| desk-04-multi-step-form-wizard | desktop | google/gemini-4-carbon | pi-freehand-full | PASS | 6 | 58,466 (40%) | 6,597 | 15,917 | $0.1381 | 3/0/0/0 | 103.2 |  |
| desk-05-visual-triage-board | desktop | google/gemini-4-carbon | pi-freehand-memory | PASS | 5 | 19,169 (24%) | 1,287 | 5,025 | $0.0426 | 0/0/0/0 | 25.6 |  |
| desk-05-visual-triage-board | desktop | google/gemini-4-carbon | pi-freehand-full | PASS | 4 | 12,936 (9%) | 2,239 | 5,291 | $0.0460 | 1/0/0/0 | 35.6 |  |
| desk-06-gui-layout-fix | desktop | google/gemini-4-carbon | pi-freehand-memory | PASS | 6 | 42,071 (47%) | 3,031 | 11,424 | $0.0771 | 0/0/0/0 | 66.0 |  |
| desk-06-gui-layout-fix | desktop | google/gemini-4-carbon | pi-freehand-full | PASS | 6 | 37,902 (37%) | 4,454 | 10,895 | $0.0939 | 2/0/0/0 | 64.4 |  |
| hammer-02-visual-marathon | hammer | google/gemini-4-carbon | pi-freehand-memory | PASS | 25 | 356,441 (77%) | 9,837 | 23,186 | $0.2917 | 1/0/0/0 | 264.9 |  |
| hammer-02-visual-marathon | hammer | google/gemini-4-carbon | pi-freehand-full | PASS | 14 | 211,723 (50%) | 15,488 | 23,208 | $0.3773 | 11/0/0/0 | 253.2 |  |
