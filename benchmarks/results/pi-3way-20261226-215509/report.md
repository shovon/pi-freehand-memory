# Pi Freehand Memory Benchmark Report — pi-3way-20261226-215509

Generated: 2026-12-26T21:55:10.976Z | Completed cells: 126

## Overall Summary by Harness

| Harness | Score | Terminal | Desktop | Compaction | Total In | Cache Hit % | Total Out | Spend ($) | Avg Turns | Edits (ok/rev) | Compactions | Avg Time (s) |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| pi-control | 42/42 (100%) | 18/18 | 18/18 | 6/6 | 2,967,899 | 78.0% | 169,742 | $5.6701 | 7.8 | 0/0 | 0 | 56.7 |
| pi-freehand-memory | 42/42 (100%) | 18/18 | 18/18 | 6/6 | 2,423,216 | 73.9% | 149,268 | $5.4354 | 7.2 | 0/0 | 0 | 47.6 |
| pi-freehand-full | 42/42 (100%) | 18/18 | 18/18 | 6/6 | 1,683,186 | 66.2% | 159,025 | $5.2268 | 6.1 | 29/0 | 0 | 48.5 |

## Summary by Model & Harness

| Model | Harness | Score | Terminal | Desktop | Compaction | Total In | Cache Hit % | Total Out | Spend ($) | Avg Turns | Edits (ok/rev) | Avg Time (s) |
| --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| anthropic/claude-opus-5-5 | pi-control | 14/14 (100%) | 6/6 ($0.602) | 6/6 ($0.303) | 2/2 ($0.129) | 438,969 | 82.6% | 28,990 | $1.0346 | 5.8 | 0/0 | 24.6 |
| anthropic/claude-opus-5-5 | pi-freehand-memory | 14/14 (100%) | 6/6 ($0.714) | 6/6 ($0.614) | 2/2 ($0.132) | 856,809 | 82.9% | 29,266 | $1.4596 | 6.7 | 0/0 | 29.0 |
| anthropic/claude-opus-5-5 | pi-freehand-full | 14/14 (100%) | 6/6 ($0.721) | 6/6 ($0.408) | 2/2 ($0.129) | 421,287 | 70.4% | 28,769 | $1.2574 | 5.8 | 10/0 | 25.1 |
| openai/gpt-6-astra | pi-control | 14/14 (100%) | 6/6 ($1.385) | 6/6 ($0.431) | 2/2 ($0.450) | 370,155 | 78.7% | 19,756 | $2.2656 | 6.9 | 0/0 | 19.6 |
| openai/gpt-6-astra | pi-freehand-memory | 14/14 (100%) | 6/6 ($1.301) | 6/6 ($0.455) | 2/2 ($0.287) | 331,085 | 77.8% | 17,328 | $2.0433 | 6.0 | 0/0 | 16.6 |
| openai/gpt-6-astra | pi-freehand-full | 14/14 (100%) | 6/6 ($1.202) | 6/6 ($0.587) | 2/2 ($0.272) | 201,718 | 63.9% | 20,460 | $2.0609 | 4.6 | 9/0 | 17.9 |
| google/gemini-4-carbon | pi-control | 14/14 (100%) | 6/6 ($1.720) | 6/6 ($0.389) | 2/2 ($0.261) | 2,158,775 | 77.0% | 120,996 | $2.3699 | 10.8 | 0/0 | 126.0 |
| google/gemini-4-carbon | pi-freehand-memory | 14/14 (100%) | 6/6 ($1.322) | 6/6 ($0.382) | 2/2 ($0.228) | 1,235,322 | 66.7% | 102,674 | $1.9325 | 8.9 | 0/0 | 97.3 |
| google/gemini-4-carbon | pi-freehand-full | 14/14 (100%) | 6/6 ($1.247) | 6/6 ($0.479) | 2/2 ($0.183) | 1,060,181 | 65.0% | 109,796 | $1.9085 | 7.9 | 10/0 | 102.4 |

## Per-Task Breakdown

| Task | Cat | Model | Harness | Pass | Turns | In (Cached%) | Out | Peak Ctx | Spend ($) | Edits (ok/parse/schema/400) | Sec | Error |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- |
| term-01-log-forensics | terminal | anthropic/claude-opus-5-5 | pi-control | PASS | 5 | 28,105 (65%) | 2,116 | 9,689 | $0.0945 | 0/0/0/0 | 26.4 |  |
| term-01-log-forensics | terminal | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 6 | 40,870 (79%) | 2,258 | 9,924 | $0.0947 | 0/0/0/0 | 22.9 |  |
| term-01-log-forensics | terminal | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 7 | 64,103 (48%) | 2,708 | 28,176 | $0.2282 | 1/0/0/0 | 32.5 |  |
| term-02-broken-service | terminal | anthropic/claude-opus-5-5 | pi-control | PASS | 5 | 37,393 (78%) | 4,529 | 10,299 | $0.1369 | 0/0/0/0 | 43.2 |  |
| term-02-broken-service | terminal | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 5 | 36,032 (75%) | 3,289 | 10,434 | $0.1168 | 0/0/0/0 | 39.0 |  |
| term-02-broken-service | terminal | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 6 | 42,204 (75%) | 4,341 | 10,587 | $0.1461 | 0/0/0/0 | 41.0 |  |
| term-03-csv-etl-pipeline | terminal | anthropic/claude-opus-5-5 | pi-control | PASS | 6 | 57,739 (80%) | 4,051 | 13,985 | $0.1491 | 0/0/0/0 | 37.2 |  |
| term-03-csv-etl-pipeline | terminal | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 4 | 122,971 (67%) | 2,841 | 42,099 | $0.2772 | 0/0/0/0 | 27.3 |  |
| term-03-csv-etl-pipeline | terminal | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 6 | 42,191 (74%) | 3,945 | 10,955 | $0.1400 | 0/0/0/0 | 34.8 |  |
| term-04-git-bisect-patch | terminal | anthropic/claude-opus-5-5 | pi-control | PASS | 6 | 26,866 (86%) | 1,825 | 6,064 | $0.0604 | 0/0/0/0 | 25.9 |  |
| term-04-git-bisect-patch | terminal | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 5 | 28,298 (78%) | 1,574 | 7,600 | $0.0674 | 0/0/0/0 | 18.1 |  |
| term-04-git-bisect-patch | terminal | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 4 | 15,607 (66%) | 1,365 | 5,335 | $0.0561 | 0/0/0/0 | 18.3 |  |
| term-05-build-debug-c | terminal | anthropic/claude-opus-5-5 | pi-control | PASS | 5 | 20,705 (84%) | 2,236 | 5,514 | $0.0647 | 0/0/0/0 | 20.6 |  |
| term-05-build-debug-c | terminal | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 6 | 32,565 (81%) | 2,612 | 7,337 | $0.0877 | 0/0/0/0 | 26.2 |  |
| term-05-build-debug-c | terminal | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 5 | 19,263 (72%) | 2,349 | 5,412 | $0.0768 | 0/0/0/0 | 23.3 |  |
| term-06-config-checksum-audit | terminal | anthropic/claude-opus-5-5 | pi-control | PASS | 7 | 35,542 (86%) | 3,264 | 7,304 | $0.0968 | 0/0/0/0 | 28.7 |  |
| term-06-config-checksum-audit | terminal | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 5 | 25,182 (78%) | 1,934 | 6,775 | $0.0700 | 0/0/0/0 | 24.3 |  |
| term-06-config-checksum-audit | terminal | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 4 | 16,027 (66%) | 2,209 | 5,470 | $0.0737 | 0/0/0/0 | 26.1 |  |
| desk-01-visual-badge-window | desktop | anthropic/claude-opus-5-5 | pi-control | PASS | 4 | 14,017 (77%) | 527 | 4,460 | $0.0285 | 0/0/0/0 | 11.4 |  |
| desk-01-visual-badge-window | desktop | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 4 | 17,269 (76%) | 514 | 5,454 | $0.0337 | 0/0/0/0 | 12.9 |  |
| desk-01-visual-badge-window | desktop | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 4 | 13,711 (65%) | 726 | 4,678 | $0.0405 | 1/0/0/0 | 11.5 |  |
| desk-02-gui-tile-clicker | desktop | anthropic/claude-opus-5-5 | pi-control | PASS | 6 | 26,900 (85%) | 930 | 6,440 | $0.0437 | 0/0/0/0 | 16.4 |  |
| desk-02-gui-tile-clicker | desktop | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 12 | 106,323 (86%) | 2,581 | 15,859 | $0.1428 | 0/0/0/0 | 55.6 |  |
| desk-02-gui-tile-clicker | desktop | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 7 | 33,587 (76%) | 1,629 | 7,477 | $0.0772 | 2/0/0/0 | 25.3 |  |
| desk-03-chart-to-csv | desktop | anthropic/claude-opus-5-5 | pi-control | PASS | 5 | 21,500 (84%) | 917 | 5,759 | $0.0391 | 0/0/0/0 | 15.6 |  |
| desk-03-chart-to-csv | desktop | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 6 | 32,267 (81%) | 1,034 | 7,336 | $0.0561 | 0/0/0/0 | 16.9 |  |
| desk-03-chart-to-csv | desktop | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 7 | 29,863 (76%) | 1,594 | 6,821 | $0.0719 | 2/0/0/0 | 20.4 |  |
| desk-04-multi-step-form-wizard | desktop | anthropic/claude-opus-5-5 | pi-control | PASS | 13 | 84,704 (90%) | 2,613 | 10,521 | $0.1086 | 0/0/0/0 | 46.6 |  |
| desk-04-multi-step-form-wizard | desktop | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 23 | 325,043 (92%) | 5,307 | 26,356 | $0.2915 | 0/0/0/0 | 85.9 |  |
| desk-04-multi-step-form-wizard | desktop | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 11 | 64,386 (83%) | 2,071 | 9,969 | $0.1069 | 3/0/0/0 | 45.3 |  |
| desk-05-visual-triage-board | desktop | anthropic/claude-opus-5-5 | pi-control | PASS | 4 | 14,925 (86%) | 810 | 4,412 | $0.0292 | 0/0/0/0 | 12.6 |  |
| desk-05-visual-triage-board | desktop | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 4 | 17,870 (78%) | 716 | 5,246 | $0.0368 | 0/0/0/0 | 12.7 |  |
| desk-05-visual-triage-board | desktop | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 6 | 21,048 (76%) | 1,186 | 4,824 | $0.0518 | 1/0/0/0 | 16.1 |  |
| desk-06-gui-layout-fix | desktop | anthropic/claude-opus-5-5 | pi-control | PASS | 6 | 28,952 (85%) | 1,400 | 6,523 | $0.0539 | 0/0/0/0 | 21.4 |  |
| desk-06-gui-layout-fix | desktop | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 5 | 25,817 (81%) | 1,212 | 6,186 | $0.0528 | 0/0/0/0 | 20.7 |  |
| desk-06-gui-layout-fix | desktop | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 5 | 20,248 (72%) | 1,400 | 5,699 | $0.0594 | 0/0/0/0 | 23.0 |  |
| cmp-01-ephemeral-stream-audit | compaction | anthropic/claude-opus-5-5 | pi-control | PASS | 4 | 16,025 (71%) | 1,376 | 5,929 | $0.0529 | 0/0/0/0 | 16.3 |  |
| cmp-01-ephemeral-stream-audit | compaction | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 4 | 17,668 (72%) | 1,294 | 6,315 | $0.0535 | 0/0/0/0 | 18.0 |  |
| cmp-01-ephemeral-stream-audit | compaction | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 4 | 14,352 (67%) | 1,236 | 4,675 | $0.0501 | 0/0/0/0 | 13.9 |  |
| cmp-02-noisy-multi-stage-debug | compaction | anthropic/claude-opus-5-5 | pi-control | PASS | 5 | 25,596 (81%) | 2,396 | 7,056 | $0.0763 | 0/0/0/0 | 22.1 |  |
| cmp-02-noisy-multi-stage-debug | compaction | anthropic/claude-opus-5-5 | pi-freehand-memory | PASS | 5 | 28,634 (78%) | 2,100 | 7,722 | $0.0785 | 0/0/0/0 | 25.4 |  |
| cmp-02-noisy-multi-stage-debug | compaction | anthropic/claude-opus-5-5 | pi-freehand-full | PASS | 5 | 24,697 (72%) | 2,010 | 6,979 | $0.0787 | 0/0/0/0 | 20.0 |  |
| term-01-log-forensics | terminal | openai/gpt-6-astra | pi-control | PASS | 7 | 46,288 (77%) | 1,874 | 10,826 | $0.2646 | 0/0/0/0 | 25.3 |  |
| term-01-log-forensics | terminal | openai/gpt-6-astra | pi-freehand-memory | PASS | 7 | 39,639 (78%) | 2,254 | 8,895 | $0.2548 | 0/0/0/0 | 25.4 |  |
| term-01-log-forensics | terminal | openai/gpt-6-astra | pi-freehand-full | PASS | 4 | 13,136 (55%) | 2,051 | 5,936 | $0.1840 | 0/0/0/0 | 17.6 |  |
| term-02-broken-service | terminal | openai/gpt-6-astra | pi-control | PASS | 11 | 57,618 (86%) | 4,042 | 8,030 | $0.3523 | 0/0/0/0 | 54.7 |  |
| term-02-broken-service | terminal | openai/gpt-6-astra | pi-freehand-memory | PASS | 9 | 47,508 (83%) | 3,200 | 7,932 | $0.2989 | 0/0/0/0 | 33.3 |  |
| term-02-broken-service | terminal | openai/gpt-6-astra | pi-freehand-full | PASS | 6 | 30,348 (72%) | 4,300 | 8,360 | $0.3416 | 0/0/0/0 | 42.5 |  |
| term-03-csv-etl-pipeline | terminal | openai/gpt-6-astra | pi-control | PASS | 8 | 33,173 (81%) | 2,447 | 6,271 | $0.2278 | 0/0/0/0 | 25.1 |  |
| term-03-csv-etl-pipeline | terminal | openai/gpt-6-astra | pi-freehand-memory | PASS | 5 | 21,511 (69%) | 1,821 | 6,689 | $0.1896 | 0/0/0/0 | 20.5 |  |
| term-03-csv-etl-pipeline | terminal | openai/gpt-6-astra | pi-freehand-full | PASS | 4 | 12,455 (55%) | 2,602 | 5,634 | $0.2074 | 0/0/0/0 | 25.7 |  |
| term-04-git-bisect-patch | terminal | openai/gpt-6-astra | pi-control | PASS | 8 | 30,168 (81%) | 1,318 | 5,579 | $0.1604 | 0/0/0/0 | 16.9 |  |
| term-04-git-bisect-patch | terminal | openai/gpt-6-astra | pi-freehand-memory | PASS | 8 | 32,151 (81%) | 1,332 | 5,983 | $0.1677 | 0/0/0/0 | 18.3 |  |
| term-04-git-bisect-patch | terminal | openai/gpt-6-astra | pi-freehand-full | PASS | 5 | 16,449 (66%) | 1,391 | 5,580 | $0.1503 | 0/0/0/0 | 19.9 |  |
| term-05-build-debug-c | terminal | openai/gpt-6-astra | pi-control | PASS | 7 | 19,676 (78%) | 2,243 | 4,260 | $0.1810 | 0/0/0/0 | 27.0 |  |
| term-05-build-debug-c | terminal | openai/gpt-6-astra | pi-freehand-memory | PASS | 7 | 25,781 (78%) | 2,570 | 5,592 | $0.2187 | 0/0/0/0 | 29.0 |  |
| term-05-build-debug-c | terminal | openai/gpt-6-astra | pi-freehand-full | PASS | 4 | 11,057 (61%) | 2,164 | 4,306 | $0.1688 | 0/0/0/0 | 27.4 |  |
| term-06-config-checksum-audit | terminal | openai/gpt-6-astra | pi-control | PASS | 7 | 19,545 (77%) | 2,529 | 4,564 | $0.1986 | 0/0/0/0 | 30.2 |  |
| term-06-config-checksum-audit | terminal | openai/gpt-6-astra | pi-freehand-memory | PASS | 7 | 21,966 (79%) | 1,919 | 4,642 | $0.1715 | 0/0/0/0 | 25.6 |  |
| term-06-config-checksum-audit | terminal | openai/gpt-6-astra | pi-freehand-full | PASS | 4 | 9,991 (62%) | 1,930 | 3,776 | $0.1500 | 0/0/0/0 | 23.7 |  |
| desk-01-visual-badge-window | desktop | openai/gpt-6-astra | pi-control | PASS | 4 | 8,066 (66%) | 213 | 2,727 | $0.0502 | 0/0/0/0 | 6.8 |  |
| desk-01-visual-badge-window | desktop | openai/gpt-6-astra | pi-freehand-memory | PASS | 4 | 10,343 (67%) | 213 | 3,436 | $0.0606 | 0/0/0/0 | 5.7 |  |
| desk-01-visual-badge-window | desktop | openai/gpt-6-astra | pi-freehand-full | PASS | 4 | 8,582 (62%) | 372 | 3,116 | $0.0646 | 1/0/0/0 | 6.7 |  |
| desk-02-gui-tile-clicker | desktop | openai/gpt-6-astra | pi-control | PASS | 4 | 8,059 (66%) | 187 | 2,750 | $0.0491 | 0/0/0/0 | 6.3 |  |
| desk-02-gui-tile-clicker | desktop | openai/gpt-6-astra | pi-freehand-memory | PASS | 4 | 10,313 (66%) | 178 | 3,448 | $0.0589 | 0/0/0/0 | 7.1 |  |
| desk-02-gui-tile-clicker | desktop | openai/gpt-6-astra | pi-freehand-full | PASS | 4 | 8,494 (62%) | 351 | 3,082 | $0.0631 | 1/0/0/0 | 9.8 |  |
| desk-03-chart-to-csv | desktop | openai/gpt-6-astra | pi-control | PASS | 5 | 11,145 (76%) | 643 | 2,714 | $0.0746 | 0/0/0/0 | 8.6 |  |
| desk-03-chart-to-csv | desktop | openai/gpt-6-astra | pi-freehand-memory | PASS | 3 | 7,303 (60%) | 305 | 2,898 | $0.0559 | 0/0/0/0 | 9.1 |  |
| desk-03-chart-to-csv | desktop | openai/gpt-6-astra | pi-freehand-full | PASS | 4 | 7,850 (62%) | 539 | 2,792 | $0.0693 | 1/0/0/0 | 8.6 |  |
| desk-04-multi-step-form-wizard | desktop | openai/gpt-6-astra | pi-control | PASS | 9 | 31,787 (83%) | 394 | 5,396 | $0.1137 | 0/0/0/0 | 15.1 |  |
| desk-04-multi-step-form-wizard | desktop | openai/gpt-6-astra | pi-freehand-memory | PASS | 9 | 38,983 (83%) | 398 | 6,564 | $0.1346 | 0/0/0/0 | 14.4 |  |
| desk-04-multi-step-form-wizard | desktop | openai/gpt-6-astra | pi-freehand-full | PASS | 8 | 36,252 (65%) | 789 | 7,555 | $0.2203 | 4/0/0/0 | 16.6 |  |
| desk-05-visual-triage-board | desktop | openai/gpt-6-astra | pi-control | PASS | 3 | 5,852 (61%) | 199 | 2,305 | $0.0424 | 0/0/0/0 | 4.4 |  |
| desk-05-visual-triage-board | desktop | openai/gpt-6-astra | pi-freehand-memory | PASS | 3 | 7,397 (61%) | 200 | 2,909 | $0.0509 | 0/0/0/0 | 5.9 |  |
| desk-05-visual-triage-board | desktop | openai/gpt-6-astra | pi-freehand-full | PASS | 4 | 8,427 (62%) | 538 | 2,952 | $0.0725 | 1/0/0/0 | 10.3 |  |
| desk-06-gui-layout-fix | desktop | openai/gpt-6-astra | pi-control | PASS | 8 | 23,154 (82%) | 611 | 4,082 | $0.1008 | 0/0/0/0 | 16.6 |  |
| desk-06-gui-layout-fix | desktop | openai/gpt-6-astra | pi-freehand-memory | PASS | 6 | 19,056 (78%) | 552 | 4,143 | $0.0944 | 0/0/0/0 | 12.3 |  |
| desk-06-gui-layout-fix | desktop | openai/gpt-6-astra | pi-freehand-full | PASS | 4 | 11,193 (56%) | 590 | 4,182 | $0.0972 | 1/0/0/0 | 10.7 |  |
| cmp-01-ephemeral-stream-audit | compaction | openai/gpt-6-astra | pi-control | PASS | 6 | 44,362 (69%) | 915 | 13,675 | $0.2475 | 0/0/0/0 | 14.5 |  |
| cmp-01-ephemeral-stream-audit | compaction | openai/gpt-6-astra | pi-freehand-memory | PASS | 3 | 7,768 (60%) | 543 | 3,121 | $0.0709 | 0/0/0/0 | 7.5 |  |
| cmp-01-ephemeral-stream-audit | compaction | openai/gpt-6-astra | pi-freehand-full | PASS | 4 | 7,948 (60%) | 860 | 3,192 | $0.0877 | 0/0/0/0 | 10.8 |  |
| cmp-02-noisy-multi-stage-debug | compaction | openai/gpt-6-astra | pi-control | PASS | 9 | 31,262 (82%) | 2,141 | 5,564 | $0.2025 | 0/0/0/0 | 22.5 |  |
| cmp-02-noisy-multi-stage-debug | compaction | openai/gpt-6-astra | pi-freehand-memory | PASS | 9 | 41,366 (83%) | 1,843 | 7,139 | $0.2158 | 0/0/0/0 | 18.6 |  |
| cmp-02-noisy-multi-stage-debug | compaction | openai/gpt-6-astra | pi-freehand-full | PASS | 6 | 19,536 (71%) | 1,983 | 5,667 | $0.1840 | 0/0/0/0 | 20.7 |  |
| term-01-log-forensics | terminal | google/gemini-4-carbon | pi-control | PASS | 12 | 382,419 (82%) | 13,850 | 58,254 | $0.3046 | 0/0/0/0 | 174.8 |  |
| term-01-log-forensics | terminal | google/gemini-4-carbon | pi-freehand-memory | PASS | 11 | 191,960 (78%) | 12,301 | 31,395 | $0.2212 | 0/0/0/0 | 129.5 |  |
| term-01-log-forensics | terminal | google/gemini-4-carbon | pi-freehand-full | PASS | 9 | 122,470 (75%) | 10,556 | 24,626 | $0.1748 | 0/0/0/0 | 104.9 |  |
| term-02-broken-service | terminal | google/gemini-4-carbon | pi-control | PASS | 16 | 291,435 (81%) | 29,444 | 35,513 | $0.4276 | 0/0/0/0 | 344.0 |  |
| term-02-broken-service | terminal | google/gemini-4-carbon | pi-freehand-memory | PASS | 10 | 207,735 (79%) | 22,443 | 30,515 | $0.3269 | 0/0/0/0 | 266.0 |  |
| term-02-broken-service | terminal | google/gemini-4-carbon | pi-freehand-full | PASS | 16 | 325,151 (71%) | 27,868 | 36,260 | $0.4883 | 0/0/0/0 | 264.2 |  |
| term-03-csv-etl-pipeline | terminal | google/gemini-4-carbon | pi-control | PASS | 15 | 617,253 (88%) | 12,235 | 54,684 | $0.3264 | 0/0/0/0 | 140.7 |  |
| term-03-csv-etl-pipeline | terminal | google/gemini-4-carbon | pi-freehand-memory | PASS | 14 | 233,493 (71%) | 11,870 | 26,873 | $0.2690 | 0/0/0/0 | 175.4 |  |
| term-03-csv-etl-pipeline | terminal | google/gemini-4-carbon | pi-freehand-full | PASS | 11 | 125,259 (75%) | 10,294 | 20,058 | $0.1742 | 0/0/0/0 | 198.0 |  |
| term-04-git-bisect-patch | terminal | google/gemini-4-carbon | pi-control | PASS | 18 | 259,014 (81%) | 14,040 | 25,714 | $0.2596 | 0/0/0/0 | 213.6 |  |
| term-04-git-bisect-patch | terminal | google/gemini-4-carbon | pi-freehand-memory | PASS | 9 | 76,622 (62%) | 7,024 | 16,790 | $0.1327 | 0/0/0/0 | 80.9 |  |
| term-04-git-bisect-patch | terminal | google/gemini-4-carbon | pi-freehand-full | PASS | 7 | 59,416 (67%) | 6,868 | 16,257 | $0.1118 | 0/0/0/0 | 102.1 |  |
| term-05-build-debug-c | terminal | google/gemini-4-carbon | pi-control | PASS | 11 | 77,855 (65%) | 8,506 | 12,365 | $0.1439 | 0/0/0/0 | 101.0 |  |
| term-05-build-debug-c | terminal | google/gemini-4-carbon | pi-freehand-memory | PASS | 11 | 81,960 (63%) | 8,108 | 12,839 | $0.1475 | 0/0/0/0 | 107.3 |  |
| term-05-build-debug-c | terminal | google/gemini-4-carbon | pi-freehand-full | PASS | 9 | 47,847 (52%) | 6,363 | 9,984 | $0.1117 | 0/0/0/0 | 104.3 |  |
| term-06-config-checksum-audit | terminal | google/gemini-4-carbon | pi-control | PASS | 14 | 142,118 (66%) | 15,131 | 20,050 | $0.2579 | 0/0/0/0 | 222.7 |  |
| term-06-config-checksum-audit | terminal | google/gemini-4-carbon | pi-freehand-memory | PASS | 12 | 119,401 (65%) | 13,391 | 20,440 | $0.2245 | 0/0/0/0 | 151.9 |  |
| term-06-config-checksum-audit | terminal | google/gemini-4-carbon | pi-freehand-full | PASS | 10 | 90,215 (67%) | 12,043 | 18,417 | $0.1859 | 0/0/0/0 | 119.2 |  |
| desk-01-visual-badge-window | desktop | google/gemini-4-carbon | pi-control | PASS | 6 | 18,692 (29%) | 1,531 | 4,315 | $0.0424 | 0/0/0/0 | 29.5 |  |
| desk-01-visual-badge-window | desktop | google/gemini-4-carbon | pi-freehand-memory | PASS | 5 | 18,942 (30%) | 1,807 | 5,527 | $0.0453 | 0/0/0/0 | 30.5 |  |
| desk-01-visual-badge-window | desktop | google/gemini-4-carbon | pi-freehand-full | PASS | 4 | 14,247 (8%) | 3,090 | 5,999 | $0.0572 | 1/0/0/0 | 40.5 |  |
| desk-02-gui-tile-clicker | desktop | google/gemini-4-carbon | pi-control | PASS | 9 | 67,704 (63%) | 2,105 | 10,661 | $0.0752 | 0/0/0/0 | 114.9 |  |
| desk-02-gui-tile-clicker | desktop | google/gemini-4-carbon | pi-freehand-memory | PASS | 9 | 44,590 (47%) | 1,969 | 7,425 | $0.0693 | 0/0/0/0 | 57.9 |  |
| desk-02-gui-tile-clicker | desktop | google/gemini-4-carbon | pi-freehand-full | PASS | 5 | 26,579 (47%) | 3,759 | 8,816 | $0.0672 | 2/0/0/0 | 75.8 |  |
| desk-03-chart-to-csv | desktop | google/gemini-4-carbon | pi-control | PASS | 6 | 33,109 (53%) | 4,980 | 9,191 | $0.0829 | 0/0/0/0 | 61.6 |  |
| desk-03-chart-to-csv | desktop | google/gemini-4-carbon | pi-freehand-memory | PASS | 6 | 37,569 (45%) | 5,301 | 10,173 | $0.0960 | 0/0/0/0 | 64.2 |  |
| desk-03-chart-to-csv | desktop | google/gemini-4-carbon | pi-freehand-full | PASS | 5 | 25,717 (53%) | 5,525 | 9,777 | $0.0807 | 1/0/0/0 | 67.4 |  |
| desk-04-multi-step-form-wizard | desktop | google/gemini-4-carbon | pi-control | PASS | 11 | 53,464 (48%) | 2,107 | 8,264 | $0.0791 | 0/0/0/0 | 71.0 |  |
| desk-04-multi-step-form-wizard | desktop | google/gemini-4-carbon | pi-freehand-memory | PASS | 10 | 54,330 (47%) | 2,014 | 8,947 | $0.0798 | 0/0/0/0 | 74.0 |  |
| desk-04-multi-step-form-wizard | desktop | google/gemini-4-carbon | pi-freehand-full | PASS | 8 | 81,110 (55%) | 4,685 | 15,506 | $0.1249 | 3/0/0/0 | 74.6 |  |
| desk-05-visual-triage-board | desktop | google/gemini-4-carbon | pi-control | PASS | 6 | 21,670 (33%) | 1,166 | 5,110 | $0.0413 | 0/0/0/0 | 63.2 |  |
| desk-05-visual-triage-board | desktop | google/gemini-4-carbon | pi-freehand-memory | PASS | 5 | 19,104 (34%) | 1,330 | 5,091 | $0.0393 | 0/0/0/0 | 30.8 |  |
| desk-05-visual-triage-board | desktop | google/gemini-4-carbon | pi-freehand-full | PASS | 5 | 22,414 (38%) | 2,649 | 8,097 | $0.0551 | 1/0/0/0 | 37.7 |  |
| desk-06-gui-layout-fix | desktop | google/gemini-4-carbon | pi-control | PASS | 7 | 38,814 (45%) | 2,373 | 8,597 | $0.0680 | 0/0/0/0 | 48.8 |  |
| desk-06-gui-layout-fix | desktop | google/gemini-4-carbon | pi-freehand-memory | PASS | 6 | 32,024 (56%) | 2,268 | 8,226 | $0.0525 | 0/0/0/0 | 36.0 |  |
| desk-06-gui-layout-fix | desktop | google/gemini-4-carbon | pi-freehand-full | PASS | 7 | 45,076 (54%) | 5,065 | 11,960 | $0.0942 | 2/0/0/0 | 81.0 |  |
| cmp-01-ephemeral-stream-audit | compaction | google/gemini-4-carbon | pi-control | PASS | 10 | 82,136 (64%) | 5,739 | 13,057 | $0.1222 | 0/0/0/0 | 90.9 |  |
| cmp-01-ephemeral-stream-audit | compaction | google/gemini-4-carbon | pi-freehand-memory | PASS | 9 | 59,901 (63%) | 5,895 | 11,436 | $0.1065 | 0/0/0/0 | 71.3 |  |
| cmp-01-ephemeral-stream-audit | compaction | google/gemini-4-carbon | pi-freehand-full | PASS | 7 | 32,613 (52%) | 5,826 | 9,112 | $0.0914 | 0/0/0/0 | 69.8 |  |
| cmp-02-noisy-multi-stage-debug | compaction | google/gemini-4-carbon | pi-control | PASS | 10 | 73,092 (61%) | 7,789 | 11,998 | $0.1388 | 0/0/0/0 | 87.9 |  |
| cmp-02-noisy-multi-stage-debug | compaction | google/gemini-4-carbon | pi-freehand-memory | PASS | 8 | 57,691 (57%) | 6,953 | 12,155 | $0.1219 | 0/0/0/0 | 86.1 |  |
| cmp-02-noisy-multi-stage-debug | compaction | google/gemini-4-carbon | pi-freehand-full | PASS | 7 | 42,067 (56%) | 5,205 | 10,724 | $0.0912 | 0/0/0/0 | 93.6 |  |
