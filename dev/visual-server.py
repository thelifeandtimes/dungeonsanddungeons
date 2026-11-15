#!/usr/bin/env python3
"""Loopback-only rendering comparison; no ship connection or player saves.

python3 dev/visual-server.py
Open /original for the untouched frontend worktree and /dev/visual-client.html
for the shared renderer. Only the explicit source/art routes below are served.
"""
import argparse
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit, unquote
import json
import mimetypes

ROOT = Path(__file__).resolve().parents[1]

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=18778)
    parser.add_argument('--original', type=Path,
                        default=ROOT.parent / 'dungeonsanddungeons-client-ux/clients/game/index.html')
    args = parser.parse_args()
    original = args.original.resolve()
    digest = json.loads((ROOT / 'assets/manifest.json').read_text())['packs']['hearth']['sha256']

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            name = unquote(urlsplit(self.path).path)
            if any(part.startswith('.') for part in name.split('/')):
                self.send_error(404)
                return
            if name == '/original':
                path = original
            elif name == '/fixture/manifest':
                path = ROOT / 'assets/manifest.json'
            elif name == '/fixture/asset/~nec/hearth/' + digest:
                path = ROOT / 'assets/hearth.png'
            elif name.startswith(('/clients/game/', '/clients/network/', '/clients/web/',
                                  '/design/experiments/exterior-world/')) or name == '/dev/visual-client.html':
                path = (ROOT / name.lstrip('/')).resolve()
            else:
                self.send_error(404)
                return
            if (not path.is_relative_to(ROOT) and path != original) or not path.is_file():
                self.send_error(404)
                return
            data = path.read_bytes()
            self.send_response(200)
            self.send_header('Content-Type', mimetypes.guess_type(path)[0] or 'application/octet-stream')
            self.send_header('Content-Length', str(len(data)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(('127.0.0.1', args.port), Handler) as server:
        print(f'Rendering fixture: http://127.0.0.1:{args.port}/dev/visual-client.html', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

if __name__ == '__main__':
    main()
