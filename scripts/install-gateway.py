#!/usr/bin/env python3
"""Устанавливает общий gateway и сохраняет его при следующих backend-деплоях."""
from pathlib import Path
import shutil
import subprocess

base = Path('/opt/pilot-flow')
config = Path('/opt/pilot-flow-frontend/config/Gateway.Caddyfile')
receiver = Path('/usr/local/sbin/pilot-flow-receive')
marker = '# pilot-flow: общий gateway управляется frontend-деплоем'
anchor = "        env = BASE / 'deploy/.env'"
source = receiver.read_text()
if marker not in source:
    if source.count(anchor) != 1:
        raise SystemExit('Структура приёмника backend изменилась: нужна проверка интеграции gateway.')
    patch = "\n".join([
        '        ' + marker,
        "        gateway = Path('/opt/pilot-flow-frontend/config/Gateway.Caddyfile')",
        '        if gateway.is_file():',
        "            (release / 'deploy/Caddyfile').write_bytes(gateway.read_bytes())",
        anchor,
    ])
    updated = source.replace(anchor, patch)
    compile(updated, str(receiver), 'exec')
    backup = receiver.with_suffix('.before-frontend')
    if backup.exists() == False:
        shutil.copy2(receiver, backup)
    receiver.write_text(updated)

release = (base / 'current').resolve()
for folder in [base, release]:
    target = folder / 'deploy/Caddyfile'
    backup = target.with_suffix('.before-frontend')
    if backup.exists() == False:
        shutil.copy2(target, backup)
    # Запись в существующий inode сохраняет действующий bind mount Docker.
    target.write_bytes(config.read_bytes())
subprocess.run(['docker', 'exec', 'pilot-flow-caddy-1', 'caddy', 'validate',
                '--config', '/etc/caddy/Caddyfile', '--adapter', 'caddyfile'], check=True)
subprocess.run(['docker', 'exec', 'pilot-flow-caddy-1', 'caddy', 'reload',
                '--config', '/etc/caddy/Caddyfile', '--adapter', 'caddyfile'], check=True)
print('Общий HTTPS gateway настроен; интеграция с backend-деплоем сохранена.')
