#!/usr/bin/env python3
"""Read-only byte comparison of mounted framework sources against the lock.

Private configuration selects the already-mounted disposable piers. This checks
every pinned desk file, while allowing additive diagnostic agents. It does not
claim that a source comparison alone verifies the running pill or compilation.
"""
import argparse,datetime,hashlib,json,pathlib,subprocess
from ship import selected

p=argparse.ArgumentParser();p.add_argument('--config',required=True)
p.add_argument('--framework',required=True);p.add_argument('--output',required=True)
p.add_argument('--ships',nargs='+',default=['zod','nec','bud']);a=p.parse_args()
out=pathlib.Path(a.output)
if out.exists():raise RuntimeError('refusing to overwrite evidence')
lock=json.loads(pathlib.Path('dev/dependencies.json').read_text());source=pathlib.Path(a.framework)
head=subprocess.check_output(['git','-C',str(source),'rev-parse','HEAD'],text=True).strip()
dirty=subprocess.check_output(['git','-C',str(source),'status','--porcelain'],text=True)
assert head==lock['grubbery']['commit'] and not dirty,'framework checkout differs from pin'
files=[f for f in sorted((source/'desk').rglob('*')) if f.is_file()]
tree=hashlib.sha256();hashes={}
for f in files:
    rel=str(f.relative_to(source/'desk'));data=f.read_bytes()
    tree.update(rel.encode()+b'\0'+data);hashes[rel]=hashlib.sha256(data).hexdigest()
record=dict(utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),frameworkCommit=head,
    files=len(files),sourceTreeSha256=tree.hexdigest(),definition='sorted desk-relative path + NUL + bytes',ships=[])
for name in a.ships:
    _,cfg=selected(a.config,name);mount=pathlib.Path(cfg['pier'])/'grubbery'
    mismatched=[];missing=[]
    for rel,wanted in hashes.items():
        f=mount/rel
        if not f.is_file():missing.append(rel)
        elif hashlib.sha256(f.read_bytes()).hexdigest()!=wanted:mismatched.append(rel)
    extras=[str(f.relative_to(mount)) for f in sorted(mount.rglob('*'))
            if f.is_file() and str(f.relative_to(mount)) not in hashes]
    record['ships'].append(dict(ship=name,missing=missing,mismatched=mismatched,additions=extras))
out.write_text(json.dumps(record,indent=2)+'\n')
assert all(not s['missing'] and not s['mismatched'] for s in record['ships']),'framework drift'
print('Every pinned framework desk file is unchanged on',len(record['ships']),'selected ships.')
