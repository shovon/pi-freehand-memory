#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BENCH_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
STATE_FILE="$BENCH_DIR/.do-droplet.json"

if [[ ! -f "$STATE_FILE" ]]; then
  echo "No .do-droplet.json found." >&2
  exit 1
fi

DROPLET_IP=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$STATE_FILE','utf8')).ip)")
RUN_ID="${1:-}"

ssh "root@$DROPLET_IP" bash -s -- "$RUN_ID" <<'REMOTE'
set -euo pipefail
RUN_ID="${1:-}"
if [[ -z "$RUN_ID" && -f /opt/pi-freehand-memory/benchmarks/runs/.latest-run-id ]]; then
  RUN_ID=$(cat /opt/pi-freehand-memory/benchmarks/runs/.latest-run-id)
fi
if [[ -z "$RUN_ID" ]]; then
  echo "No run ID found." >&2
  exit 1
fi
RUN_DIR="/opt/pi-freehand-memory/benchmarks/runs/$RUN_ID"
echo "=== Run: $RUN_ID ==="
echo "tmux sessions:"
tmux ls 2>/dev/null || echo "  (none)"
echo ""
if [[ -f "$RUN_DIR/status.json" ]]; then
  echo "status.json: $(cat "$RUN_DIR/status.json")"
fi
if [[ -f "$RUN_DIR/summary.json" ]]; then
  node -e "const s=JSON.parse(require('fs').readFileSync('$RUN_DIR/summary.json','utf8')); const pass=s.results.filter(r=>r.passed).length; const usd=s.results.reduce((a,r)=>a+r.dollars,0); console.log('progress:', s.completedCells + '/' + s.totalCells, 'cells | pass:', pass + '/' + s.results.length, '| spend: $' + usd.toFixed(4));"
fi
echo ""
echo "--- Last 20 lines of run.log ---"
tail -n 20 "$RUN_DIR/run.log" 2>/dev/null || echo "(log not created yet)"
REMOTE
