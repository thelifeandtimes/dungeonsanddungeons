#!/usr/bin/env python3
"""Local, persistent Urbit demo. No credentials are embedded in this distribution."""
import argparse
import base64
import fcntl
import hashlib
import http.client
import http.cookiejar
import http.server
import json
import mimetypes
import os
from pathlib import Path
import secrets
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse
import urllib.request
import webbrowser

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / 'helpers'))
from ship import Ship, NoRedirect
from deploy import deploy, find_instance, ensure_alias
from publish import upload

CAPACITY = 8_000_000_000
CDN = b'https://cdn.jsdelivr.net/npm/three@0.180.0/'
STOP = threading.Event()


def allocation(root):
    total, seen = 0, set()
    for parent, dirs, files in os.walk(root, followlinks=False):
        for path in [Path(parent), *(Path(parent) / n for n in files)]:
            try:
                st = path.lstat()
            except FileNotFoundError:
                continue
            key = st.st_dev, st.st_ino
            if key not in seen:
                total += st.st_blocks * 512
                seen.add(key)
    return total


def free_port():
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        return sock.getsockname()[1]


def until(test, seconds=600):
    deadline, last = time.monotonic() + seconds, None
    while time.monotonic() < deadline:
        if STOP.is_set():
            raise KeyboardInterrupt
        try:
            result = test()
            if result:
                return result
        except (OSError, ValueError, http.client.HTTPException) as error:
            last = type(error).__name__
        time.sleep(.5)
    raise TimeoutError('Startup did not finish' + (f' ({last})' if last else ''))


class LocalShip(Ship):
    def __init__(self, port, pier):
        self.url, self.pier = f'http://127.0.0.1:{port}', pier
        self.cookies = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}),
                         urllib.request.HTTPCookieProcessor(self.cookies), NoRedirect())

    def lens(self, expression):
        lines = (self.pier / '.http.ports').read_text().splitlines()
        port = next(int(line.split()[0]) for line in lines if line.endswith('loopback'))
        request = urllib.request.Request(f'http://127.0.0.1:{port}/',
            data=json.dumps({'source': {'dojo': expression}, 'sink': {'stdout': None}}).encode(),
            headers={'Content-Type': 'application/json'})
        with self.opener.open(request, timeout=120) as response:
            return json.loads(response.read())

    def login(self):
        # Lens returns Dojo's printed @p, not a credential in a subprocess argument.
        code = self.lens('+code').strip().strip("'")
        status, _ = self.request('/~/login', urllib.parse.urlencode({'password': code}),
                                 'application/x-www-form-urlencoded')
        if status not in (200, 204, 302, 303) or not list(self.cookies):
            raise RuntimeError('The local Urbit login failed')


def install(ship):
    bundle = json.loads((ROOT / 'game.json').read_text())
    # The clean pill also contains this exact source bundle on the %dungeons desk.
    # It is supplied separately so installation does not stringify megabytes via Dojo.
    with tempfile.TemporaryDirectory(prefix='install-', dir=ship.pier.parent) as temp:
        code, art = Path(temp) / 'code', Path(temp) / 'art'
        for relative, value in bundle['code'].items():
            dest = (code / relative).resolve()
            if not dest.is_relative_to(code.resolve()):
                raise ValueError('Unsafe bundle path')
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(value)
        art.mkdir()
        for name, value in bundle['assets'].items():
            if Path(name).name != name:
                raise ValueError('Unsafe asset path')
            (art / name).write_bytes(base64.b64decode(value, validate=True))
        print('Installing %dungeons from the bundled source. This can take several minutes.', flush=True)
        deploy(ship, code)
        print('Compiling the game and applying its app-scoped permissions…', flush=True)
        instance = until(lambda: find_instance(ship))
        grant = ship.json('/grubbery/api/peek' + instance + '/weir.json')
        actions = [('/apps/grubbery/permits', {'action': 'approve-weir', 'app': instance,
            'picks': {}, 'shares': {'dungeons': ['/public']},
            'granted': dict(grant, groups=['/public'], names=[{'alias': 'dungeons', 'groups': ['/public']}])}),
            ('/apps/grubbery/permits/refresh', {'full': True}),
            ('/apps/grubbery/permits/reload', {'app': instance})]
        for path, body in actions:
            if ship.request(path, body)[0] not in (200, 303):
                raise RuntimeError('Game permission setup failed')
        until(lambda: ship.request('/apps/dungeons/hybrid/state')[0] == 200)
        ensure_alias(ship, instance, repair=True)
        print('Installing character artwork…', flush=True)
        for path in art.iterdir():
            status, existing = ship.request('/grubbery/api/peek' + instance + '/sources/' + path.name)
            if status == 200:
                if existing != path.read_bytes():
                    raise RuntimeError('Installed artwork differs from this release: ' + path.name)
            elif status == 404:
                upload(ship, instance + '/sources', path)
            else:
                raise RuntimeError('Could not inspect installed artwork')
        if ship.request('/apps/dungeons/publish', {})[0] != 200:
            raise RuntimeError('Game artwork publication failed')
        until(lambda: ship.request('/grubbery/api/peek' + instance + '/sources/hearth.png')[0] == 200, 120)


class Gateway(http.server.ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, ship, port=0):
        super().__init__(('127.0.0.1', port), Handler)
        self.ship = ship
        self.instance = getattr(ship, 'instance', None)
        self.authority = f'127.0.0.1:{self.server_port}'
        self.origin = 'http://' + self.authority
        self.token = secrets.token_urlsafe(32)
        self.token_lock = threading.Lock()
        self.cookies = [f'{c.name}={c.value}; Path=/; HttpOnly; SameSite=Strict' for c in ship.cookies]


class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *args):
        pass  # Bootstrap token and authenticated URLs must not enter logs.

    def reply(self, status, body=b'', content_type='text/plain', headers=()):
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Referrer-Policy', 'no-referrer')
        for name, value in headers:
            self.send_header(name, value)
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def serve(self):
        server = self.server
        # Reject DNS rebinding and cross-origin writes before forwarding anything.
        if self.headers.get('Host') != server.authority:
            return self.reply(403)
        if self.headers.get('Origin') not in (None, server.origin):
            return self.reply(403)
        if self.headers.get('Sec-Fetch-Site') == 'cross-site':
            return self.reply(403)
        parts = urllib.parse.urlsplit(self.path)
        if parts.scheme or parts.netloc:
            return self.reply(400)
        if parts.path == '/launch':
            supplied = urllib.parse.parse_qs(parts.query).get('token', [''])[0]
            with server.token_lock:
                if self.command != 'GET' or not server.token or not secrets.compare_digest(supplied, server.token):
                    return self.reply(403)
                server.token = None
            return self.reply(303, headers=[('Set-Cookie', c) for c in server.cookies] +
                [('Location', '/apps/dungeons/play?world=~wes')])
        if parts.path.startswith('/vendor/'):
            path = (ROOT / 'vendor' / urllib.parse.unquote(parts.path[8:])).resolve()
            if not path.is_relative_to((ROOT / 'vendor').resolve()) or not path.is_file():
                return self.reply(404)
            if self.command not in ('GET', 'HEAD'):
                return self.reply(405)
            return self.reply(200, path.read_bytes(), mimetypes.guess_type(path)[0] or 'application/octet-stream')
        if self.headers.get('Transfer-Encoding'):
            return self.reply(400)
        try:
            size = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            return self.reply(400)
        if size < 0 or size > 16_000_000:
            return self.reply(413)
        body = self.rfile.read(size) if size else None
        excluded = {'host', 'connection', 'proxy-connection', 'transfer-encoding', 'accept-encoding', 'content-length'}
        headers = {k: v for k, v in self.headers.items() if k.lower() not in excluded}
        headers['Host'] = urllib.parse.urlsplit(server.ship.url).netloc
        headers['Accept-Encoding'] = 'identity'
        if 'Origin' in headers:
            headers['Origin'] = server.ship.url
        connection = http.client.HTTPConnection('127.0.0.1', urllib.parse.urlsplit(server.ship.url).port, timeout=130)
        try:
            path = self.path
            asset = urllib.parse.unquote(parts.path).split('/')
            if (len(asset) in (6, 7) and asset[:5] == ['', 'apps', 'dungeons', 'asset', '~wes']
                    and asset[5] in ('tiny', 'hearth') and self.server.instance):
                # Solo judging has no foreign publisher. Read this ship's own
                # installed source through the authenticated Grubbery API.
                # Foreign asset routes retain the game's remote-scry mechanism.
                path = '/grubbery/api/peek' + self.server.instance + '/sources/' + asset[5] + '.png'
            connection.request(self.command, path, body, headers)
            response = connection.getresponse()
            data = response.read()
            if parts.path == '/apps/dungeons/play' and response.status == 200:
                data = data.replace(CDN, b'/vendor/')
            response_headers = [(k, v) for k, v in response.getheaders()
                if k.lower() not in {'connection', 'transfer-encoding', 'content-length', 'content-type', 'cache-control', 'content-encoding'}]
            self.reply(response.status, data, response.getheader('Content-Type', 'application/octet-stream'), response_headers)
        except (OSError, http.client.HTTPException):
            self.reply(502, b'The local ship is unavailable. See the launcher terminal.')
        finally:
            connection.close()

    do_GET = do_POST = do_PUT = do_DELETE = do_PATCH = do_HEAD = serve


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--no-browser', action='store_true')
    parser.add_argument('--port', type=int, default=0, help='Optional fixed loopback browser port')
    args = parser.parse_args()
    os.umask(0o077)
    default = Path.home() / ('Library/Application Support' if sys.platform == 'darwin' else '.local/share') / 'DungeonsAndDungeons'
    data = Path(os.environ.get('DND_DATA_ROOT', default)).expanduser().resolve()
    data.mkdir(parents=True, exist_ok=True)
    lock = (data / 'launcher.lock').open('a+')
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        raise RuntimeError('This demo is already running. Use its existing browser/terminal.')
    marker = data / 'judge-instance.json'
    if not marker.exists():
        if any(p.name != 'launcher.lock' for p in data.iterdir()):
            raise RuntimeError('The selected data folder is not an empty judge instance')
        marker.write_text(json.dumps({'format': 1, 'ship': '~wes'}))
    if json.loads(marker.read_text()) != {'format': 1, 'ship': '~wes'}:
        raise RuntimeError('Unrecognized data folder; refusing to operate on it')
    if allocation(data) >= CAPACITY:
        raise RuntimeError('The demo reached its 8 GB storage limit')
    manifest = json.loads((ROOT / 'manifest.json').read_text())
    for name in ('dungeons.pill', 'game.json'):
        if hashlib.file_digest((ROOT / name).open('rb'), 'sha256').hexdigest() != manifest['sha256'][name]:
            raise RuntimeError('Package verification failed: ' + name)
    pier, port = data / 'wes', free_port()
    executable = ROOT / 'runtime' / 'urbit'
    command = [str(executable), '-t', '-b', '127.0.0.1', '--http-port', str(port), '--no-dock']
    if pier.exists():
        command += ['-L', str(pier)]
    else:
        command += ['-F', 'wes', '-B', str(ROOT / 'dungeons.pill'), '-c', str(pier)]
    stop = STOP
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda *_: stop.set())
    log_path = data / 'urbit.log'
    # Keep one prior startup log. Piers remain independent of the download directory.
    if log_path.exists():
        log_path.replace(data / 'urbit.previous.log')
    gateway, thread = None, None
    print(f'Starting your private local game. Saves: {data}', flush=True)
    with log_path.open('wb') as log:
        process = subprocess.Popen(command, cwd=data, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT)
        try:
            ship = LocalShip(port, pier)
            def ready():
                if stop.is_set() or process.poll() is not None:
                    raise RuntimeError('Urbit stopped during startup; see ' + str(log_path))
                return (pier / '.http.ports').exists() and ship.request('/~/host', timeout=2) == (200, b'~wes')
            until(ready)
            ship.login()
            installed = data / 'installed.json'
            if not installed.exists():
                until(lambda: ship.request('/apps/grubbery/aliases.json')[0] == 200)
                install(ship)
                installed.write_text(json.dumps({'game': manifest['sha256']['game.json']}))
            elif json.loads(installed.read_text())['game'] != manifest['sha256']['game.json']:
                raise RuntimeError('This save belongs to a different demo version; use a separate DND_DATA_ROOT')
            before = ship.json('/apps/dungeons/hybrid/state')
            if not before['replica']['value'] or not before['replica']['value'].get('active'):
                request = {'version': 2, 'host': '~wes', 'session': secrets.token_hex(16), 'request': 1, 'kind': 'join'}
                if not ship.json('/apps/dungeons/hybrid/action', request)['queued']:
                    raise RuntimeError('Could not enter the local world')
                until(lambda: ship.json('/apps/dungeons/hybrid/state')['replica']['value'])
            ship.instance = find_instance(ship)
            if not ship.instance:
                raise RuntimeError('The installed game instance is missing')
            gateway = Gateway(ship, args.port)
            thread = threading.Thread(target=gateway.serve_forever, daemon=True)
            thread.start()
            url = gateway.origin + '/launch?token=' + gateway.token
            # This short-lived local bootstrap URL is only printed for --no-browser.
            # It contains a single-use random capability, never the Urbit code/cookie.
            if args.no_browser:
                print('Open once: ' + url, flush=True)
            elif not webbrowser.open(url):
                print('Open once: ' + url, flush=True)
            print('Game ready. Keep this terminal open; Ctrl-C saves and stops the ship.', flush=True)
            while not stop.wait(15):
                if process.poll() is not None:
                    raise RuntimeError('Urbit exited; see ' + str(log_path))
                if allocation(data) >= CAPACITY:
                    print('8 GB storage limit reached; stopping safely.', flush=True)
                    break
        finally:
            if gateway:
                gateway.shutdown()
                gateway.server_close()
            if process.poll() is None:
                print('Saving and stopping Urbit…', flush=True)
                process.terminate()
                try:
                    process.wait(timeout=120)
                except subprocess.TimeoutExpired:
                    # Keep the instance lock until Vere exits; never start a second writer.
                    print('Urbit is still checkpointing; waiting for it to exit.', flush=True)
                    process.wait()
    print('Stopped. Run Play.command again to continue your saved game.', flush=True)


if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        print('Stopped during startup. Run Play.command again to continue.', flush=True)
    except Exception as error:
        print('Launcher: ' + str(error), file=sys.stderr)
        sys.exit(1)
