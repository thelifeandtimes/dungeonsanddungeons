#!/usr/bin/env python3
"""Deploy an app code tree through the pinned Grubbery explorer API."""
import argparse
import json
import mimetypes
import pathlib
import time
import urllib.parse
from ship import selected

SOURCE = '/dnd-dev/code'


def deploy(s, directory):
    def post(path, data):
        status, body = s.request('/grubbery/ball' + path, urllib.parse.urlencode(data),
                                  'application/x-www-form-urlencoded')
        if status not in (200, 303):
            raise RuntimeError(f'{path}: {status}: {body[:400]!r}')

    def children(path):
        status, data = s.request('/grubbery/ball' + path + '?list=1')
        if status == 404: return None
        if status != 200: raise RuntimeError(f'list {path}: {status}')
        return {v['name'] for v in json.loads(data)['children']}

    def mkdir(path):
        if children(path) is not None: return
        parent, name = path.rsplit('/', 1)
        mkdir(parent)
        post(parent, {'action': 'create-folder', 'foldername': name})

    mkdir(SOURCE)
    files = sorted(directory.rglob('*'))
    files = [f for f in files if f.is_file() and f.name != 'version.json'] + [directory / 'version.json']
    for f in files:
        path = SOURCE + '/' + str(f.relative_to(directory))
        parent, name = path.rsplit('/', 1)
        mkdir(parent)
        text = f.read_text()
        if s.request('/grubbery/api/peek' + path) == (200, text.encode()): continue
        ext = f.suffix
        mark = {'.hoon': '/hoon', '.json': '/json'}.get(ext, '/mime')
        if name not in children(parent):
            post(parent, {'action': 'create-file', 'filename': name, 'blot': mark})
        body = {'action': 'write-text', 'content': text}
        if mark == '/mime': body['mite'] = mimetypes.guess_type(name)[0] or 'text/plain'
        post(path, body)
        print('wrote', f.relative_to(directory), flush=True)
    status, data = s.request('/apps/grubbery/desks/add', {'name': 'dungeons', 'code': SOURCE})
    if status not in (200, 409): raise RuntimeError(f'add desk: {status} {data[:300]!r}')


def find_instance(s):
    # Discover via the actual tree. No fixed shell name or instance path.
    todo = ['/apps']
    while todo:
        path = todo.pop()
        status, data = s.request('/grubbery/ball' + path + '?list=1')
        if status != 200: continue
        for child in json.loads(data)['children']:
            name = child['name']
            p = path + '/' + name
            if name == 'dungeons.dungeons_app': return p
            if name in ('desks', 'desk', 'data') or name == 'shell' or name.endswith(('.shell', '.desk')):
                todo.append(p)
    return None


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--config', required=True); p.add_argument('--ship', required=True)
    p.add_argument('--code', default='code'); p.add_argument('--approve', action='store_true')
    a = p.parse_args(); s, _ = selected(a.config, a.ship)
    deploy(s, pathlib.Path(a.code))
    end = time.monotonic() + 600
    while time.monotonic() < end:
        inst = find_instance(s)
        if inst: break
        time.sleep(2)
    else: raise TimeoutError('no compiled dungeons instance')
    print('instance:', inst, flush=True)
    if a.approve:
        grant = s.json('/grubbery/api/peek' + inst + '/weir.json')
        for path, body in [('/apps/grubbery/permits', {'action':'approve-weir', 'app':inst,
                           'picks':{}, 'shares':{'dungeons':['/public']}, 'granted':dict(grant, groups=['/public'], names=[{'alias':'dungeons','groups':['/public']}])}),
                           ('/apps/grubbery/permits/refresh', {'full':True}),
                           ('/apps/grubbery/permits/reload', {'app':inst})]:
            status, data = s.request(path, body)
            if status not in (200,303): raise RuntimeError(f'{path}: {status} {data[:200]!r}')
    from check import check
    check(s, pathlib.Path(a.code))
    print('compiled and instantiated:', inst)

if __name__ == '__main__': main()
