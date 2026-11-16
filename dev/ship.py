#!/usr/bin/env python3
"""Small authenticated Eyre client. Credentials/configuration stay outside Git."""
import argparse
import http.cookiejar
import json
import pathlib
import subprocess
import urllib.error
import urllib.parse
import urllib.request


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


class Ship:
    def __init__(self, url, cookie_file, admin_command=None):
        self.admin_command = admin_command
        self.url = url.rstrip('/')
        self.cookies = http.cookiejar.MozillaCookieJar(str(cookie_file))
        if pathlib.Path(cookie_file).exists():
            self.cookies.load(ignore_discard=True, ignore_expires=True)
        self.opener = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(self.cookies), NoRedirect())

    def request(self, path, body=None, content_type='application/json', timeout=120):
        if isinstance(body, (dict, list)):
            body = json.dumps(body).encode()
        elif isinstance(body, str):
            body = body.encode()
        req = urllib.request.Request(self.url + urllib.parse.quote(path, safe='/?=&.~%-'),
                                     data=body, headers={'Content-Type': content_type})
        try:
            with self.opener.open(req, timeout=timeout) as resp:
                return resp.status, resp.read()
        except urllib.error.HTTPError as e:
            return e.code, e.read()

    def json(self, path, body=None, timeout=120):
        status, data = self.request(path, body, timeout=timeout)
        if status != 200:
            raise RuntimeError(f'{path}: HTTP {status}: {data[:300]!r}')
        return json.loads(data)

    def login(self, code):
        status, _ = self.request('/~/login', urllib.parse.urlencode({'password': code}),
                                 'application/x-www-form-urlencoded')
        if status not in (200, 204, 302, 303):
            raise RuntimeError(f'login failed: HTTP {status}')
        self.cookies.save(ignore_discard=True, ignore_expires=True)
        pathlib.Path(self.cookies.filename).chmod(0o600)

    def lens(self, expression, app=None, mark=None):
        source = {'dojo': expression}
        if mark:
            source = {'as': {'mark': mark, 'next': source}}
        payload = {'source': source, 'sink': {'app': app} if app else {'stdout': None}}
        if not self.admin_command:
            raise RuntimeError('lens requires an explicit private admin_command adapter')
        result = subprocess.run(self.admin_command, input=json.dumps(payload).encode(), capture_output=True, timeout=120, check=True)
        body = result.stdout.decode()
        if any(error in body for error in ('dojo: hoon expression failed', 'nest-fail', 'ford: failed')):
            raise RuntimeError('Lens evaluation failed: '+body[:1000])
        return body


def selected(config, name):
    settings = json.loads(pathlib.Path(config).read_text())['ships'][name]
    return Ship(settings['url'], settings['cookies'], settings.get('admin_command')), settings


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--config', required=True)
    p.add_argument('--ship', required=True)
    p.add_argument('expression')
    a = p.parse_args()
    ship, _ = selected(a.config, a.ship)
    print(ship.lens(a.expression))
