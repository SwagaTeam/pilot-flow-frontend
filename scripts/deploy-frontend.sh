#!/usr/bin/env bash
set -euo pipefail
: "${PILOTFLOW_SSH_TARGET:?Укажите пользователя и адрес VPS в PILOTFLOW_SSH_TARGET}"
: "${PILOTFLOW_SSH_CONTROL:?Укажите путь действующего SSH-соединения в PILOTFLOW_SSH_CONTROL}"
root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"
npm run build -- --base-href /pilot-flow/
release="$(git rev-parse --short HEAD)-$(date -u +%Y%m%dT%H%M%SZ)"
archive=$(mktemp)
trap 'rm -f "$archive"' EXIT
tar -czf "$archive" -C dist/pilot-flow/browser .
ssh -S "$PILOTFLOW_SSH_CONTROL" "$PILOTFLOW_SSH_TARGET" "mkdir -p /opt/pilot-flow-frontend/releases/$release /opt/pilot-flow-frontend/config"
scp -o "ControlPath=$PILOTFLOW_SSH_CONTROL" "$archive" "$PILOTFLOW_SSH_TARGET:/tmp/pilot-flow-frontend-$release.tar.gz"
scp -o "ControlPath=$PILOTFLOW_SSH_CONTROL" deploy/compose.yaml deploy/Static.Caddyfile scripts/install-gateway.py "$PILOTFLOW_SSH_TARGET:/opt/pilot-flow-frontend/config/"
scp -o "ControlPath=$PILOTFLOW_SSH_CONTROL" deploy/Gateway.Caddyfile "$PILOTFLOW_SSH_TARGET:/opt/pilot-flow-frontend/config/Gateway.default.Caddyfile"
ssh -S "$PILOTFLOW_SSH_CONTROL" "$PILOTFLOW_SSH_TARGET" bash -s -- "$release" <<'REMOTE'
set -euo pipefail
release=$1
base=/opt/pilot-flow-frontend
exec 9>/opt/pilot-flow/deploy/.receive.lock
flock -x 9
tar -xzf "/tmp/pilot-flow-frontend-$release.tar.gz" -C "$base/releases/$release"
chmod -R a+rX "$base/releases/$release"
test -f "$base/releases/$release/index.html"
if [ -L "$base/current" ]; then readlink "$base/current" > "$base/previous-release"; fi
ln -s "releases/$release" "$base/current.next"
mv -Tf "$base/current.next" "$base/current"
docker compose -f "$base/config/compose.yaml" up -d --wait --wait-timeout 90
if [ ! -e "$base/config/Gateway.Caddyfile" ]; then
    install -m 644 "$base/config/Gateway.default.Caddyfile" "$base/config/Gateway.Caddyfile"
fi
python3 "$base/config/install-gateway.py"
rm "/tmp/pilot-flow-frontend-$release.tar.gz"
REMOTE

curl --fail --silent --show-error https://wooden-chrysopal29118.my-vm.work/pilot-flow/health/ready
printf '\nФронтенд опубликован: %s\n' "$release"
