#!/usr/bin/env python3
"""Verify the selected installed app source and served client against a snapshot.

JSON may be canonically rendered by Grubbery; its semantic equality and raw-byte
equality are recorded separately. All other source/client files must be exact.
This is local administrative verification, not an asset-delivery measurement.
"""
import argparse,concurrent.futures,datetime,hashlib,json,pathlib
from deploy import find_instance
from ship import selected

p=argparse.ArgumentParser();p.add_argument('--config',required=True)
p.add_argument('--code',required=True);p.add_argument('--ships',nargs='+',required=True)
p.add_argument('--output',required=True);a=p.parse_args()
code=pathlib.Path(a.code);out=pathlib.Path(a.output)
if out.exists():raise RuntimeError('refusing to overwrite evidence')
tree=hashlib.sha256();files=[]
for file in sorted(code.rglob('*')):
    if file.is_file():
        rel=str(file.relative_to(code));data=file.read_bytes();files.append((rel,data))
        tree.update(rel.encode()+b'\0'+data)

def verify(name):
    ship,_=selected(a.config,name);instance=find_instance(ship)
    desk=instance.rsplit('/data/',1)[0];checks=[]
    def compare(label,url,expected):
        status,actual=ship.request(url)
        semantic=False
        if status==200 and label.endswith('.json'):
            try:semantic=json.loads(actual)==json.loads(expected)
            except ValueError:pass
        checks.append(dict(file=label,status=status,exactBytes=actual==expected,
            jsonEquivalent=semantic,passed=status==200 and (actual==expected or semantic),
            expectedSha256=hashlib.sha256(expected).hexdigest(),actualSha256=hashlib.sha256(actual).hexdigest()))
    def enumerate_files(path):
        items=ship.json('/grubbery/ball'+path+'?list=1')['children'];result=[]
        for item in items:
            child=path+'/'+item['name']
            if item['kind']=='dir':result.extend(enumerate_files(child))
            elif item['kind']=='file':result.append(child)
            else:raise RuntimeError('unexpected installed source entry kind')
        return result
    actual_files={p.removeprefix(desk+'/code/') for p in enumerate_files(desk+'/code')}
    extras=sorted(actual_files-{rel for rel,_ in files})
    for rel,data in files:compare(rel,'/grubbery/api/peek'+desk+'/code/'+rel,data)
    clients=['app.js','core.mjs','index.html']
    if (code/'nex/dungeons/network.html').exists():clients.append('network.html')
    if (code/'nex/dungeons/play.html').exists():clients.extend(['play.html','play.webmanifest','play-sw.js'])
    for file in clients:
        compare('served/'+file,'/apps/dungeons/'+('' if file=='index.html' else file),
                (code/'nex/dungeons'/file).read_bytes())
    for file in ('groups.json','weir.json'):
        compare('installed/'+file,'/grubbery/api/peek'+instance+'/'+file,
                (code/'nex/dungeons'/file).read_bytes())
    return dict(ship=name,checks=checks,extraSourceFiles=extras,passed=not extras and all(c['passed'] for c in checks))

with concurrent.futures.ThreadPoolExecutor(max_workers=min(3,len(a.ships))) as pool:
    ships=list(pool.map(verify,a.ships))
record=dict(utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
    version=json.loads((code/'version.json').read_text()),codeTreeSha256=tree.hexdigest(),ships=ships)
out.write_text(json.dumps(record,indent=2)+'\n')
print(json.dumps({s['ship']:dict(passed=s['passed'],files=len(s['checks']),nonExact=[c['file'] for c in s['checks'] if not c['exactBytes']]) for s in ships}))
if not all(s['passed'] for s in ships):raise SystemExit('installed application differs; inspect retained evidence')
