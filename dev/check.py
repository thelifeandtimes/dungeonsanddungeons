#!/usr/bin/env python3
"""Fail closed on every source build and instance error, not just HTTP readiness."""
import argparse, pathlib, time
from ship import selected
from deploy import find_instance


def check_served_clients(s, code):
    """A healthy instance may still be pinned to an older immutable desk version."""
    for name in ('index.html','app.js','core.mjs','network.html','play.html','play-sw.js','play.webmanifest'):
        path=code/'nex/dungeons'/name
        if not path.exists():continue
        status,actual=s.request('/apps/dungeons/'+('' if name=='index.html' else name))
        if status!=200 or actual!=path.read_bytes():
            raise RuntimeError(f'Served {name} does not match this build. Increment code/version.json before deploying changed app source; a healthy old desk is not a completed deployment.')


def check(s, code, wait=120):
    deadline = time.monotonic() + wait
    while True:
        inst = find_instance(s)
        if inst:
            desk = inst.rsplit('/data/',1)[0]
            expected = (code/'version.json').read_text()
            status, raw = s.request('/grubbery/api/peek'+desk+'/code/version.json')
            import json
            if status == 200 and json.loads(raw) == json.loads(expected): break
        if time.monotonic() > deadline: raise TimeoutError('desk version did not converge')
        time.sleep(1)
    failures = []
    for f in sorted(code.rglob('*.hoon')):
        rel = str(f.relative_to(code))
        info = s.json('/grubbery/ball'+desk+'/code/'+rel+'?info=1')
        build = info.get('build') or {}
        print(rel, build.get('status'), flush=True)
        if build.get('status') != 'vase': failures.append(rel+'\n'+build.get('detail','No build'))
    info = s.json('/grubbery/ball'+inst+'?info=1')
    if info.get('bang'): failures.append('instance: '+info['bang'])
    todo = [inst]
    while todo:
        path = todo.pop()
        status, raw = s.request('/grubbery/ball'+path+'?list=1')
        if status != 200: continue
        for child in json.loads(raw)['children']:
            item = path+'/'+child['name']
            detail = s.json('/grubbery/ball'+item+'?info=1')
            if detail.get('bang'): failures.append(item+': '+detail['bang'])
            if child.get('kind') in ('dir','directory') or child['name'] in ('fetch','cache','asset-status','requests','replies'):
                todo.append(item)
    if failures: raise RuntimeError('\n'.join(failures))
    assert s.json('/apps/dungeons/test') == 18, 'pure Hoon assertions did not finish'
    if (code/'lib/dungeons-live.hoon').exists():
        assert s.json('/apps/dungeons/hybrid-test') == 10, 'hybrid replay assertions did not finish'
        assert s.json('/apps/dungeons/hybrid-control-test') == 32, 'hybrid control assertions did not finish'
        assert s.json('/apps/dungeons/hybrid-state-test') == 12, 'hybrid migration assertions did not finish'
    check_served_clients(s, code)
    return inst

if __name__ == '__main__':
    p=argparse.ArgumentParser();p.add_argument('--config',required=True);p.add_argument('--ship',required=True);p.add_argument('--code',default='code')
    a=p.parse_args();s,_=selected(a.config,a.ship);print(check(s,pathlib.Path(a.code)))
