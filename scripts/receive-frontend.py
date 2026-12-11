#!/usr/bin/env python3
"""Ограниченный SSH-приёмник: принимает только статическую сборку, не выполняет её код."""
import fcntl
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile

BASE = Path('/opt/pilot-flow-frontend')
LOCK = Path('/opt/pilot-flow/deploy/.receive.lock')
MAX_ARCHIVE = 50 * 1024 * 1024
MAX_UNPACKED = 200 * 1024 * 1024


def extract(source, target, sha):
    with tarfile.open(fileobj=source, mode='r:gz') as archive:
        members = archive.getmembers()
        if len(members) > 20000 or sum(item.size for item in members) > MAX_UNPACKED:
            raise ValueError('Превышен размер распакованной сборки')
        for item in members:
            path = PurePosixPath(item.name)
            if path.is_absolute() or '..' in path.parts or (item.isfile() or item.isdir()) == False:
                raise ValueError('Недопустимый путь или тип файла в сборке')
            if any(part.startswith('.') for part in path.parts):
                raise ValueError('Скрытые файлы запрещены в сборке')
        for item in members:
            destination = target / item.name
            if item.isdir():
                destination.mkdir(parents=True, exist_ok=True)
            else:
                destination.parent.mkdir(parents=True, exist_ok=True)
                with archive.extractfile(item) as incoming, destination.open('wb') as output:
                    shutil.copyfileobj(incoming, output)
    for path in target.rglob('*'):
        path.chmod(0o755 if path.is_dir() else 0o644)
    if (target / 'index.html').is_file() == False or (target / 'config.json').is_file() == False:
        raise ValueError('В сборке отсутствует index.html или config.json')
    if json.loads((target / 'release.json').read_text()).get('sha') != sha:
        raise ValueError('SHA сборки не совпадает с запрошенным релизом')


def switch(base, target):
    link = base / 'current.next'
    link.unlink(missing_ok=True)
    link.symlink_to(target)
    link.replace(base / 'current')


def publish(source, sha, base, check):
    releases = base / 'releases'
    releases.mkdir(exist_ok=True)
    release = Path(tempfile.mkdtemp(prefix=sha + '-', dir=releases))
    previous = os.readlink(base / 'current') if (base / 'current').is_symlink() else None
    switched = False
    try:
        extract(source, release, sha)
        release.chmod(0o755)
        switch(base, release.relative_to(base))
        switched = True
        check(sha)
    except Exception:
        if switched:
            if previous is None:
                (base / 'current').unlink()
            else:
                switch(base, previous)
        shutil.rmtree(release)
        raise
    if previous is not None:
        (base / 'previous-release').write_text(previous + '\n')
    print('Фронтенд опубликован: ' + sha)


def main():
    sha = sys.stdin.buffer.readline(42).decode('ascii').strip()
    if re.fullmatch('[0-9a-f]{40}', sha) is None:
        raise ValueError('Ожидается полный SHA коммита')
    with LOCK.open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        with tempfile.TemporaryFile() as source:
            size = 0
            while chunk := sys.stdin.buffer.read(65536):
                size += len(chunk)
                if size > MAX_ARCHIVE:
                    raise ValueError('Превышен размер архива сборки')
                source.write(chunk)
            source.seek(0)
            def check(revision):
                subprocess.run(['python3', '/usr/local/lib/pilot-flow/verify-frontend.py',
                                'https://wooden-chrysopal29118.my-vm.work', revision], check=True)
            publish(source, sha, BASE, check)


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print('Деплой фронтенда остановлен: ' + str(error), file=sys.stderr)
        sys.exit(1)
