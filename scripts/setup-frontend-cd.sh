#!/usr/bin/env bash
set -euo pipefail
: "${1:?Передайте путь к отдельному публичному SSH-ключу frontend CI}"
if [ "$(id -u)" -ne 0 ]; then
  printf '%s\n' 'Установку должен выполнять root' >&2
  exit 1
fi
root=$(cd "$(dirname "$0")/.." && pwd)
public_key=$(cat "$1")
if [[ "$public_key" != ssh-ed25519\ * ]] || [[ "$public_key" == *$'\n'* ]]; then
  printf '%s\n' 'Ожидается одна строка публичного ключа Ed25519' >&2
  exit 1
fi
if id pilot-frontend-deploy >/dev/null 2>&1; then
  printf '%s\n' 'Пользователь pilot-frontend-deploy уже существует'
else
  useradd --create-home --shell /bin/sh pilot-frontend-deploy
fi
install -d -m 755 /usr/local/lib/pilot-flow
install -m 755 "$root/scripts/receive-frontend.py" /usr/local/sbin/pilot-flow-frontend-receive
install -m 644 "$root/scripts/verify-frontend.py" /usr/local/lib/pilot-flow/verify-frontend.py
install -d -m 755 -o root -g root /home/pilot-frontend-deploy/.ssh
printf 'restrict,command="sudo -n /usr/local/sbin/pilot-flow-frontend-receive" %s\n' "$public_key" > /home/pilot-frontend-deploy/.ssh/authorized_keys
chmod 644 /home/pilot-frontend-deploy/.ssh/authorized_keys
chown root:root /home/pilot-frontend-deploy
chmod 755 /home/pilot-frontend-deploy
sudoers=$(mktemp)
trap 'rm -f "$sudoers"' EXIT
printf '%s\n' 'pilot-frontend-deploy ALL=(root) NOPASSWD: /usr/local/sbin/pilot-flow-frontend-receive ""' > "$sudoers"
visudo -cf "$sudoers"
install -m 440 "$sudoers" /etc/sudoers.d/pilot-flow-frontend
printf '%s\n' 'SSH-приёмник установлен. Сохраните приватный ключ и проверенный host key в Actions secrets фронтенда'
