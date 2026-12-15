#!/usr/bin/env python3
"""Проверяет публичный релиз без создания пользовательских данных."""
import json
import sys
import urllib.error
import urllib.request


def verify(base, sha):
    def read(path):
        request = urllib.request.Request(base + path, headers={"Cache-Control": "no-cache"})
        with urllib.request.urlopen(request, timeout=20) as response:
            return response.read(), response.headers

    prefix = '/pilot-flow'
    release, headers = read(prefix + '/release.json?expected=' + sha)
    if json.loads(release).get('sha') != sha:
        raise ValueError('На сервере опубликована другая версия фронтенда')
    if 'no-cache' not in headers.get('Cache-Control', ''):
        raise ValueError('Маркер релиза должен перечитываться без кеша')
    config, _ = read(prefix + '/config.json')
    if json.loads(config).get('apiBaseUrl') != 'api/v1':
        raise ValueError('Фронтенд должен использовать API текущего сайта')
    for path in ['/', '/connection', '/preparation', '/admin']:
        body, headers = read(prefix + path)
        if ('text/html' not in headers.get('Content-Type', '') or b'<pf-root' not in body
                or b'<base href="/pilot-flow/"' not in body):
            raise ValueError('Не загрузилась страница приложения: ' + path)
    ready, _ = read(prefix + '/health/ready')
    if json.loads(ready).get('status') != 'ready':
        raise ValueError('API не готов к работе')
    issuer, _ = read('/auth/realms/pilot-flow/.well-known/openid-configuration')
    if json.loads(issuer).get('issuer') != base + '/auth/realms/pilot-flow':
        raise ValueError('Неверный адрес сервера авторизации')
    try:
        read(prefix + '/api/v1/admin/scoring-rules')
    except urllib.error.HTTPError as error:
        if error.code != 401 or error.headers.get('WWW-Authenticate') != 'Bearer':
            raise
    else:
        raise ValueError('API формул должен требовать Bearer-токен')
    try:
        read(prefix + '/missing-' + sha + '.js')
    except urllib.error.HTTPError as error:
        if error.code != 404:
            raise
    else:
        raise ValueError('Отсутствующий JS должен возвращать 404')


if __name__ == '__main__':
    verify(sys.argv[1].rstrip('/'), sys.argv[2])
    print('Версия фронтенда, SPA, API и OIDC проверены')
