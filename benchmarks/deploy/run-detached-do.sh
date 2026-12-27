#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BENCH_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
STATE_FILE="$BENCH_DIR/.do-droplet.json"

if [[ ! -f "$STATE_FILE" ]]; then
  echo "No .do-droplet.json found. Run provision-do.sh and deploy-do.sh first." >&2
  exit 1
fi

DROPLET_IP=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$STATE_FILE','utf8')).ip)")

# Extract or generate --run-id so log/status/session names align cleanly
RUN_ID=""
ARGS=("$@")
for ((i=0; i<${#ARGS[@]}; i++)); do
  if [[ "${ARGS[$i]}" == "--run-id" && $((i+1)) -lt ${#ARGS[@]} ]]; then
    RUN_ID="${ARGS[$((i+1))]}"
    break
  fi
done
if [[ -z "$RUN_ID" ]]; then
  RUN_ID="pi-3way-$(date -u +%Y%m%d-%H%M%S)"
  ARGS+=("--run-id" "$RUN_ID")
fi

SESSION_NAME="pibench-${RUN_ID//[^a-zA-Z0-9_-]/_}"
REMOTE_RUN_DIR="/opt/pi-freehand-memory/benchmarks/runs/$RUN_ID"
QUOTED_ARGS=$(printf ' %q' "${ARGS[@]}")

ssh "root@$DROPLET_IP" bash -s <<REMOTE
set -euo pipefail
mkdir -p "$REMOTE_RUN_DIR"
cat > "$REMOTE_RUN_DIR/launch.sh" <<'SCRIPT'
#!/usr/bin/env bash
set -uo pipefail
cd /opt/pi-freehand-memory
STARTED=\$(date -u +%Y-%m-%dT%H:%M:%SZ)
printf '{"runId":"%s","state":"running","startedAt":"%s"}\n' "$RUN_ID" "\$STARTED" > "$REMOTE_RUN_DIR/status.json"
node benchmarks/src/runner.ts$QUOTED_ARGS > "$REMOTE_RUN_DIR/run.log" 2>&1
CODE=\$?
FINISHED=\$(date -u +%Y-%m-%dT%H:%M:%SZ)
STATE="done"
if [[ \$CODE -ne 0 ]]; then STATE="failed"; fi
printf '{"runId":"%s","state":"%s","exitCode":%d,"startedAt":"%s","finishedAt":"%s"}\n' "$RUN_ID" "\$STATE" "\$CODE" "\$STARTED" "\$FINISHED" > "$REMOTE_RUN_DIR/status.json"
SCRIPT
chmod +x "$REMOTE_RUN_DIR/launch.sh"

# Start detached inside tmux so SSH returns immediately and the run survives disconnects
tmux kill-session -t "$SESSION_NAME" 2>/dev/null || true
tmux new-session -d -s "$SESSION_NAME" "bash $REMOTE_RUN_DIR/launch.sh"
echo "$RUN_ID" > /opt/pi-freehand-memory/benchmarks/runs/.latest-run-id
echo "Detached tmux session started: $SESSION_NAME"
REMOTE

echo ""
echo "=== Detached Benchmark Launched ==="
echo "Droplet IP:  $DROPLET_IP"
echo "Run ID:      $RUN_ID"
echo "tmux:        $SESSION_NAME"
echo ""
echo "Check progress:  bash benchmarks/deploy/status-do.sh $RUN_ID"
echo "Stream live log: ssh root@$DROPLET_IP 'tail -f $REMOTE_RUN_DIR/run.log'"
echo "Attach tmux:     ssh -t root@$DROPLET_IP 'tmux attach -t $SESSION_NAME'"
echo "Fetch results:   bash benchmarks/deploy/fetch-do.sh $RUN_ID"
echo "Destroy box:     bash benchmarks/deploy/destroy-do.sh"
