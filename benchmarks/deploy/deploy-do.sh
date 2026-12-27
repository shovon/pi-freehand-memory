#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BENCH_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
REPO_ROOT="$(cd "$BENCH_DIR/.." && pwd)"
STATE_FILE="$BENCH_DIR/.do-droplet.json"

if [[ ! -f "$STATE_FILE" ]]; then
  echo "No .do-droplet.json found. Run benchmarks/deploy/provision-do.sh first." >&2
  exit 1
fi

DROPLET_IP=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$STATE_FILE','utf8')).ip)")
echo "Deploying pi-freehand-memory to root@$DROPLET_IP:/opt/pi-freehand-memory ..."

echo "1. Syncing repository to droplet..."
rsync -az --delete \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude 'benchmarks/runs' \
  --exclude 'benchmarks/.do-droplet.json' \
  "$REPO_ROOT/" "root@$DROPLET_IP:/opt/pi-freehand-memory/"

ENV_SRC="${BENCH_ENV_FILE:-}"
if [[ -z "$ENV_SRC" ]]; then
  if [[ -f "$REPO_ROOT/.env" ]]; then
    ENV_SRC="$REPO_ROOT/.env"
  elif [[ -f "$REPO_ROOT/../ai-agent-library/.env" ]]; then
    ENV_SRC="$REPO_ROOT/../ai-agent-library/.env"
  fi
fi

if [[ -n "$ENV_SRC" && -f "$ENV_SRC" ]]; then
  echo "2. Copying API keys (.env) securely (chmod 600)..."
  scp -q "$ENV_SRC" "root@$DROPLET_IP:/opt/pi-freehand-memory/.env"
  ssh "root@$DROPLET_IP" "chmod 600 /opt/pi-freehand-memory/.env"
else
  echo "WARNING: No .env file found. Set BENCH_ENV_FILE or ensure provider API keys are configured on the droplet." >&2
fi

echo "3. Building Docker image pi-freehand-bench:latest (Ubuntu 24.04 + Xvfb + Node 26 + Pi 1.5.2)..."
ssh "root@$DROPLET_IP" bash -s <<'REMOTE'
set -euo pipefail
if ! node -v >/dev/null 2>&1; then
  DEBIAN_FRONTEND=noninteractive apt-get update -qq && DEBIAN_FRONTEND=noninteractive apt-get install -y -qq libatomic1
fi
cd /opt/pi-freehand-memory
npm test
docker build -t pi-freehand-bench:latest ./benchmarks/docker
echo "Deploy complete!"
REMOTE

echo ""
echo "=== Deployed to $DROPLET_IP ==="
echo "Launch detached: bash benchmarks/deploy/run-detached-do.sh --suite all --models anthropic/claude-opus-5-5,openai/gpt-6-astra,google/gemini-4-carbon"
