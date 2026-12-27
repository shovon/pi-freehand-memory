#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BENCH_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
STATE_FILE="$BENCH_DIR/.do-droplet.json"

NAME="${DO_DROPLET_NAME:-pi-freehand-bench}"
REGION="${DO_REGION:-sfo3}"
SIZE="${DO_SIZE:-s-4vcpu-8gb}"
IMAGE="${DO_IMAGE:-ubuntu-24-04-x64}"
SSH_KEYS="${DO_SSH_KEYS:-}"

if [[ -z "$SSH_KEYS" ]]; then
  SSH_KEYS=$(doctl compute ssh-key list --format ID --no-header | paste -sd, -)
fi
if [[ -z "$SSH_KEYS" ]]; then
  echo "No DigitalOcean SSH keys found. Set DO_SSH_KEYS or add a key in DigitalOcean." >&2
  exit 1
fi

DROPLET_ID=""
DROPLET_IP=""
if [[ -f "$STATE_FILE" ]]; then
  EXISTING_IP=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$STATE_FILE','utf8')).ip || '')")
  EXISTING_ID=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$STATE_FILE','utf8')).id || '')")
  if [[ -n "$EXISTING_ID" ]] && doctl compute droplet get "$EXISTING_ID" >/dev/null 2>&1; then
    echo "Droplet already exists: id=$EXISTING_ID ip=$EXISTING_IP (verifying packages...)"
    DROPLET_ID="$EXISTING_ID"
    DROPLET_IP="$EXISTING_IP"
  fi
fi

if [[ -z "$DROPLET_ID" ]]; then
  echo "Creating DigitalOcean droplet '$NAME' ($SIZE, $REGION, $IMAGE)..."
  if ! JSON_OUT=$(doctl compute droplet create "$NAME" \
    --region "$REGION" \
    --size "$SIZE" \
    --image "$IMAGE" \
    --ssh-keys "$SSH_KEYS" \
    --tag-names "pi-freehand-bench" \
    --wait \
    --output json); then
    echo "doctl droplet create failed:" >&2
    echo "$JSON_OUT" >&2
    exit 1
  fi

  DROPLET_ID=$(echo "$JSON_OUT" | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); console.log(d[0].id)")
  DROPLET_IP=$(echo "$JSON_OUT" | node -e "const d = JSON.parse(require('fs').readFileSync(0,'utf8')); const v4 = d[0].networks.v4.find(n => n.type === 'public'); console.log(v4.ip_address)")

  node -e "require('fs').writeFileSync('$STATE_FILE', JSON.stringify({ id: '$DROPLET_ID', ip: '$DROPLET_IP', name: '$NAME', region: '$REGION', size: '$SIZE', createdAt: new Date().toISOString() }, null, 2) + '\n')"
  echo "Created droplet id=$DROPLET_ID ip=$DROPLET_IP"
fi

echo "Waiting for SSH on $DROPLET_IP..."
for _ in $(seq 1 40); do
  if ssh -o StrictHostKeyChecking=accept-new -o ConnectTimeout=5 -o BatchMode=yes "root@$DROPLET_IP" "echo ready" >/dev/null 2>&1; then
    break
  fi
  sleep 3
done

echo "Installing Docker, Node 26.3.0, and tmux on $DROPLET_IP..."
ssh -o StrictHostKeyChecking=accept-new "root@$DROPLET_IP" bash -s <<'REMOTE'
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

apt-get update -qq
apt-get install -y -qq ca-certificates curl git jq libatomic1 rsync tmux xz-utils

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi

if ! node -v 2>/dev/null | grep -q '^v26\.'; then
  curl -fsSL https://nodejs.org/dist/v26.3.0/node-v26.3.0-linux-x64.tar.xz -o /tmp/node26.tar.xz
  tar -xJf /tmp/node26.tar.xz -C /usr/local --strip-components=1
  rm -f /tmp/node26.tar.xz
fi

mkdir -p /opt/pi-freehand-memory/benchmarks/runs
echo "Provisioned successfully: node=$(node -v) docker=$(docker --version) tmux=$(tmux -V)"
REMOTE

echo ""
echo "Droplet ready! IP: $DROPLET_IP (ID: $DROPLET_ID)"
