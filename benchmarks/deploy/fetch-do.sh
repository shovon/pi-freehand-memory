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
if [[ -z "$RUN_ID" ]]; then
  RUN_ID=$(ssh "root@$DROPLET_IP" "cat /opt/pi-freehand-memory/benchmarks/runs/.latest-run-id")
fi

LOCAL_OUT="$BENCH_DIR/runs/$RUN_ID"
mkdir -p "$LOCAL_OUT"

echo "Fetching run '$RUN_ID' from $DROPLET_IP -> $LOCAL_OUT ..."
rsync -az \
  --exclude 'pi-events.jsonl' \
  --exclude 'pi-sessions' \
  --exclude 'pi-agent' \
  "root@$DROPLET_IP:/opt/pi-freehand-memory/benchmarks/runs/$RUN_ID/" "$LOCAL_OUT/"

echo "Fetched! Report: $LOCAL_OUT/report.md"
