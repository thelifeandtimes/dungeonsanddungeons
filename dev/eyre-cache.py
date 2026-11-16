#!/usr/bin/env python3
"""Qualify LOCAL Eyre delivery; foreign acquisition is still remote scry."""
import argparse, hashlib, json, pathlib, time, urllib.error
from ship import selected, Ship
from deploy import find_instance

p=argparse.ArgumentParser();p.add_argument('--config',required=True);p.add_argument('--home',required=True)
p.add_argument('--host',required=True);p.add_argument('--pack',default='tiny');p.add_argument('--output',required=True)
a=p.parse_args();s,cfg=selected(a.config,a.home)
manifest=json.loads(pathlib.Path('assets/manifest.json').read_text());spec=manifest['packs'][a.pack]
path=f'/apps/dungeons/asset/~{a.host}/{a.pack}/{spec["sha256"]}'
rows=[];checks=[];out=pathlib.Path(a.output)
if out.exists():raise RuntimeError('refusing to overwrite evidence')
def save():out.write_text(json.dumps(dict(checks=checks,requests=rows),indent=2)+'\n')
def check(name,condition):
    checks.append(dict(check=name,passed=bool(condition)));save()
    assert condition,name
def fetch():
    start=time.perf_counter()
    with s.opener.open(s.url+path,timeout=45) as r:
        data=r.read()
        row=dict(status=r.status,bytes=len(data),sha256=hashlib.sha256(data).hexdigest(),
                 latencyMs=(time.perf_counter()-start)*1000,delivery=r.headers.get('x-dungeons-delivery'))
    rows.append(row);save()
    assert data==pathlib.Path('assets/'+a.pack+'.png').read_bytes(),'exact byte equality'
    return row

before=s.json('/apps/dungeons/assets')
fetch() # May be game-cache or remote-scry miss; do not label this network-cold.
ready=s.json('/apps/dungeons/assets')
for _ in range(30):check('versioned request served by Eyre',fetch()['delivery']=='eyre-response-cache')
after=s.json('/apps/dungeons/assets')
check('warm Eyre bypasses game loader and remote reads',
      ready['cacheHits']==after['cacheHits'] and ready['remoteReads']==after['remoteReads'])
check('auth remains required',Ship(cfg['url'],'/nonexistent-dnd-cookie').request(path)[0] in (401,403))
check('wrong immutable digest is not delivered',s.request(path[:-1]+('0' if path[-1]!='0' else '1'))[0]==400)
check('wrong digest did not start a remote fetch',s.json('/apps/dungeons/assets')['remoteReads']==after['remoteReads'])
status,_=s.request('/apps/grubbery/permits/reload',{'app':find_instance(s)});check('reload accepted',status==200)
# Reload clears native entries; a request re-establishes one from validated home bytes.
time.sleep(1)
fetch();check('Eyre response restored after reload',fetch()['delivery']=='eyre-response-cache')
check('reload retained home bytes',s.json('/apps/dungeons/assets')['remoteReads']==after['remoteReads'])
print(json.dumps({'passed':sum(c['passed'] for c in checks),'checks':len(checks),
                  'remoteReadsBefore':before['remoteReads'],'remoteReadsAfter':after['remoteReads'],
                  'requests':len(rows)}))
