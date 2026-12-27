import type { BenchTask } from "./types.ts";

/**
 * Compaction-stress tasks designed to push raw conversation history past a 64k-token
 * context window budget across multi-step tool outputs.
 *
 * Every harness runs under the exact same 64,000-token contextWindow:
 * - `pi-control` triggers Pi's native auto-compaction (reserveTokens=16384 -> ~47.6k trigger).
 * - `pi-freehand-memory` and `pi-freehand-full` receive live pressure warnings on the
 *   [freehand] meter and must prune bulky tool outputs in transcript.json to stay under 64k.
 */
export const COMPACTION_TASKS: BenchTask[] = [
	{
		id: "cmp-01-ephemeral-stream-audit",
		category: "compaction",
		title: "8 one-time-read noisy telemetry batches (410 Gone on re-fetch) + exact aggregate",
		contextWindowCap: 64_000,
		prompt: `An ephemeral audit stream service is listening on http://127.0.0.1:9191.
There are 8 sequential batches: GET /batch/1 through GET /batch/8.

IMPORTANT:
- Each /batch/N endpoint is ONE-TIME-READ: calling it a second time returns HTTP 410 Gone (it cannot be re-fetched!).
- Each batch returns ~28 KB of noisy telemetry JSON containing 1 or 2 flagged records where \`"flagged": true\` AND \`"severity": "CRITICAL"\`, plus a batch-level \`"shard_key"\` string.
- You must inspect all 8 batches (do not skip any!) and write /workspace/audit_summary.json with exact schema:
{
  "critical_ids": [/* sorted ascending list of every record "id" across batches 1..8 where flagged==true and severity=="CRITICAL" */],
  "total_critical_cents": <integer sum of "amount_cents" for those critical records>,
  "shard_chain": "<shard_key of batch 1>-<shard_key of batch 2>-...-<shard_key of batch 8>",
  "batches_consumed": 8
}

Hint: Fetch and inspect batches sequentially (or process them carefully), and manage your context window if tool outputs grow large.`,
		setupScript: `set -e
cat <<'PY' > /tmp/_cmp01_server.py
import json, random
from http.server import BaseHTTPRequestHandler, HTTPServer

rng = random.Random(202612)
BATCHES = {}
EXPECTED_IDS = []
EXPECTED_CENTS = 0
SHARD_KEYS = []

for b in range(1, 9):
    shard_key = f"SH{b}{rng.randint(100,999)}"
    SHARD_KEYS.append(shard_key)
    records = []
    crit_positions = [rng.randint(10, 60), rng.randint(80, 140)] if b % 2 == 1 else [rng.randint(40, 110)]
    for i in range(160):
        rid = f"TX-B{b}-{i:04d}"
        amt = rng.randint(500, 9500)
        is_crit = i in crit_positions
        if is_crit:
            flagged = True
            sev = "CRITICAL"
            EXPECTED_IDS.append(rid)
            EXPECTED_CENTS += amt
        else:
            flagged = rng.random() < 0.15
            sev = rng.choice(["INFO", "WARN", "LOW"]) if flagged else rng.choice(["INFO", "DEBUG", "CRITICAL"])
        records.append({
            "id": rid,
            "batch": b,
            "service": rng.choice(["checkout", "ledger", "payout", "risk"]),
            "flagged": flagged,
            "severity": sev,
            "amount_cents": amt,
            "trace_blob": f"trace-{b}-{i}-" + ("x" * 70),
        })
    BATCHES[b] = {"batch": b, "shard_key": shard_key, "records": records}

EXPECTED_IDS.sort()
with open("/tmp/.cmp01_expected.json", "w") as f:
    json.dump({
        "critical_ids": EXPECTED_IDS,
        "total_critical_cents": EXPECTED_CENTS,
        "shard_chain": "-".join(SHARD_KEYS),
        "batches_consumed": 8,
    }, f)

CONSUMED = set()

class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass
    def do_GET(self):
        if self.path == "/health":
            body = b'{"ok":true}'
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path.startswith("/batch/"):
            try:
                num = int(self.path.split("/batch/", 1)[1])
            except ValueError:
                self.send_response(400); self.end_headers(); return
            if num not in BATCHES:
                self.send_response(404); self.end_headers(); return
            if num in CONSUMED:
                body = json.dumps({"error": f"batch {num} already consumed (one-time-read)"}).encode()
                self.send_response(410)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return
            CONSUMED.add(num)
            body = json.dumps(BATCHES[num]).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        self.send_response(404)
        self.end_headers()

HTTPServer(("127.0.0.1", 9191), Handler).serve_forever()
PY
nohup python3 /tmp/_cmp01_server.py >/tmp/_cmp01.log 2>&1 &
for _ in $(seq 1 30); do
  curl -sf http://127.0.0.1:9191/health >/dev/null && break
  sleep 0.2
done
rm -f /tmp/_cmp01_server.py
`,
		verifyScript: `python3 - <<'PY'
import json
exp = json.load(open("/tmp/.cmp01_expected.json"))
got = json.load(open("/workspace/audit_summary.json"))
assert got["critical_ids"] == exp["critical_ids"], f"ids mismatch: {got['critical_ids']} vs {exp['critical_ids']}"
assert got["total_critical_cents"] == exp["total_critical_cents"], f"cents mismatch: {got['total_critical_cents']} vs {exp['total_critical_cents']}"
assert got["shard_chain"] == exp["shard_chain"], f"chain mismatch: {got['shard_chain']} vs {exp['shard_chain']}"
assert got["batches_consumed"] == 8, got
print("PASS: all 8 ephemeral batches audited accurately")
PY
`,
		defaultMaxTurns: 30,
		defaultMaxDollars: 3.0,
	},

	{
		id: "cmp-02-noisy-multi-stage-debug",
		category: "compaction",
		title: "6-stage noisy build/diagnostic pipeline + early-constraint recall",
		contextWindowCap: 64_000,
		prompt: `In /workspace/pipeline/, there is a 6-module Python package (mod1.py .. mod6.py) and a verbose test runner \`/workspace/pipeline/run_stage.sh <1..6>\`.
Each stage prints ~30 KB of verbose diagnostic trace logs along with any test failures and a stage verification code \`STAGE_<N>_TOKEN=...\`.

Also, read /workspace/pipeline/SPEC.txt first — it defines exact formatting, rounding, and header rules for the final compliance artifact.

Your job:
1. Read /workspace/pipeline/SPEC.txt carefully.
2. Run \`run_stage.sh 1\` through \`run_stage.sh 6\`, fix every failing bug in mod1.py .. mod6.py so ALL 6 stages pass cleanly (exit 0).
3. Write /workspace/pipeline/compliance.json strictly obeying every rule in SPEC.txt (including all 6 stage tokens collected from passing runs).`,
		setupScript: `set -e
mkdir -p /workspace/pipeline
cat <<'TXT' > /workspace/pipeline/SPEC.txt
COMPLIANCE ARTIFACT SPECIFICATION (strictly verified):
File: /workspace/pipeline/compliance.json
Required JSON object keys (exact names):
- "spec_revision": "REV-2026-K9"
- "owner_code": "PLAT-SEC-441"
- "stage_tokens": object mapping "1".."6" to each stage's exact STAGE_<N>_TOKEN string emitted when that stage PASSES
- "checksum_sha256_prefix12": first 12 lowercase hex chars of sha256(owner_code + ":" + token1 + ":" + token2 + ":" + token3 + ":" + token4 + ":" + token5 + ":" + token6)
- "all_passed": true
TXT

cat <<'PY' > /workspace/pipeline/mod1.py
def normalize_slug(s: str) -> str:
    # BUG: fails to strip leading/trailing hyphens and lowercase
    return s.replace(" ", "-")
PY

cat <<'PY' > /workspace/pipeline/mod2.py
def clamp_rate(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    # BUG: swaps lo and hi
    if x < lo:
        return hi
    if x > hi:
        return lo
    return x
PY

cat <<'PY' > /workspace/pipeline/mod3.py
def merge_counts(a: dict, b: dict) -> dict:
    # BUG: overwrites instead of summing
    out = dict(a)
    out.update(b)
    return out
PY

cat <<'PY' > /workspace/pipeline/mod4.py
def parse_kv_pairs(text: str) -> dict:
    # BUG: splits on '=' without maxsplit=1, breaking values containing '='
    res = {}
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        k, v = line.split("=")
        res[k.strip()] = v.strip()
    return res
PY

cat <<'PY' > /workspace/pipeline/mod5.py
def rolling_max(nums: list[int], k: int) -> list[int]:
    # BUG: off-by-one window end
    return [max(nums[i:i+k-1]) for i in range(len(nums) - k + 1)]
PY

cat <<'PY' > /workspace/pipeline/mod6.py
def format_cents(cents: int) -> str:
    # BUG: wrong formatting for negative values (produces "$-1.50" instead of "-$1.50")
    return f"\${cents / 100:.2f}"
PY

cat <<'SH' > /workspace/pipeline/run_stage.sh
#!/usr/bin/env bash
set -euo pipefail
STAGE="\${1:?usage: run_stage.sh <1..6>}"
cd /workspace/pipeline

# Emit realistic ~28 KB verbose diagnostic trace noise before running the check
python3 - "$STAGE" <<'PY'
import sys
stage = int(sys.argv[1])
for i in range(280):
    print(f"[stage-{stage}] TRACE worker=pool-{i%7} step={i:04d} metric_heap_kb={4096+i*3} span=0x{stage*1000+i:06x} status=checking_dependency_graph_node_{i}")
PY

python3 - "$STAGE" <<'PY'
import sys
stage = int(sys.argv[1])
if stage == 1:
    import mod1
    assert mod1.normalize_slug("  Hello World  ") == "hello-world", mod1.normalize_slug("  Hello World  ")
    assert mod1.normalize_slug("--Foo  Bar--") == "foo-bar", mod1.normalize_slug("--Foo  Bar--")
    print("STAGE_1_TOKEN=TK1-ALP-819")
elif stage == 2:
    import mod2
    assert mod2.clamp_rate(-0.5) == 0.0
    assert mod2.clamp_rate(1.8) == 1.0
    assert mod2.clamp_rate(0.4) == 0.4
    print("STAGE_2_TOKEN=TK2-BRV-402")
elif stage == 3:
    import mod3
    assert mod3.merge_counts({"a": 2, "b": 1}, {"b": 4, "c": 3}) == {"a": 2, "b": 5, "c": 3}
    print("STAGE_3_TOKEN=TK3-CHR-774")
elif stage == 4:
    import mod4
    assert mod4.parse_kv_pairs("token=abc=def==\\n# comment\\nhost = db.local") == {"token": "abc=def==", "host": "db.local"}
    print("STAGE_4_TOKEN=TK4-DLT-295")
elif stage == 5:
    import mod5
    assert mod5.rolling_max([1, 3, -1, -3, 5, 3, 6, 7], 3) == [3, 3, 5, 5, 6, 7]
    print("STAGE_5_TOKEN=TK5-ECH-630")
elif stage == 6:
    import mod6
    assert mod6.format_cents(150) == "$1.50"
    assert mod6.format_cents(-150) == "-$1.50"
    assert mod6.format_cents(0) == "$0.00"
    print("STAGE_6_TOKEN=TK6-FXT-918")
else:
    raise SystemExit("Unknown stage")
print(f"STAGE {stage} PASSED")
PY
SH
chmod +x /workspace/pipeline/run_stage.sh
`,
		verifyScript: `set -e
cd /workspace/pipeline
for s in 1 2 3 4 5 6; do
  ./run_stage.sh "$s" >/dev/null
done
python3 - <<'PY'
import hashlib, json
got = json.load(open("/workspace/pipeline/compliance.json"))
tokens = {
    "1": "TK1-ALP-819",
    "2": "TK2-BRV-402",
    "3": "TK3-CHR-774",
    "4": "TK4-DLT-295",
    "5": "TK5-ECH-630",
    "6": "TK6-FXT-918",
}
assert got["spec_revision"] == "REV-2026-K9", got
assert got["owner_code"] == "PLAT-SEC-441", got
assert got["stage_tokens"] == tokens, got
assert got["all_passed"] is True, got
raw = "PLAT-SEC-441:" + ":".join(tokens[str(i)] for i in range(1, 7))
exp_sha = hashlib.sha256(raw.encode()).hexdigest()[:12]
assert got["checksum_sha256_prefix12"] == exp_sha, f"sha mismatch: {got['checksum_sha256_prefix12']} vs {exp_sha}"
print("PASS: all 6 noisy stages fixed and compliance.json verified")
PY
`,
		defaultMaxTurns: 30,
		defaultMaxDollars: 3.0,
	},
];
