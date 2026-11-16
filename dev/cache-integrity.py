#!/usr/bin/env python3
"""Corrupt a disposable HOME cache entry and exercise cross-publisher eviction.

Run only while the selected lab is idle. Publisher bytes are never supplied by
this driver: replacement acquisition must appear in the home's remote-scry log.
"""
import argparse,hashlib,json,pathlib,subprocess,sys,time,urllib.parse
from ship import selected
from deploy import find_instance

p=argparse.ArgumentParser();p.add_argument('--config',required=True)
p.add_argument('--home',required=True);p.add_argument('--host',required=True)
p.add_argument('--second',required=True);p.add_argument('--output',required=True)
p.add_argument('--idle-lab',action='store_true',required=True);a=p.parse_args()
out=pathlib.Path(a.output)
if out.exists():raise RuntimeError('refusing to overwrite evidence')
s,_=selected(a.config,a.home);inst=find_instance(s)
manifest=json.loads(pathlib.Path('assets/manifest.json').read_text())['packs']
rows=[];checks=[]
def save():out.write_text(json.dumps(dict(checks=checks,requests=rows),indent=2)+'\n')
def check(name,condition):
    checks.append(dict(check=name,passed=bool(condition)));save();assert condition,name
def fetch(who,pack):
    spec=manifest[pack];url=f'/apps/dungeons/asset/~{who}/{pack}/{spec["sha256"]}'
    begin=time.perf_counter()
    with s.opener.open(s.url+url,timeout=45) as r:
        data=r.read();row=dict(publisher=who,pack=pack,status=r.status,
            delivery=r.headers.get('x-dungeons-delivery'),bytes=len(data),
            sha256=hashlib.sha256(data).hexdigest(),latencyMs=(time.perf_counter()-begin)*1000)
    rows.append(row);save()
    check('exact bytes '+who+'/'+pack,data==pathlib.Path('assets/'+pack+'.png').read_bytes())
    return row
subprocess.run([sys.executable,'dev/clear-asset-cache.py','--config',a.config,'--ship',a.home,'--idle-lab'],check=True)
fetch(a.host,'tiny');check('native response installed',fetch(a.host,'tiny')['delivery']=='eyre-response-cache')
before=s.json('/apps/dungeons/assets')['remoteReads']
# This writes intentionally bad MIME bytes only to the disposable home cache.
status,_=s.request('/grubbery/ball'+inst+'/cache/~'+a.host+'-tiny',
    urllib.parse.urlencode(dict(action='write-text',content='deliberately invalid PNG',mite='image/png')),
    'application/x-www-form-urlencoded')
check('corrupt home fixture installed',status in (200,303))
status,_=s.request('/apps/grubbery/permits/reload',{'app':inst});check('reload clears native responses',status==200)
time.sleep(1);fetch(a.host,'tiny')
after=s.json('/apps/dungeons/assets')
check('corrupt cache caused one real remote-scry attempt',after['remoteReads']==before+1)
check('corrupt bytes never became native response',fetch(a.host,'tiny')['delivery']=='eyre-response-cache')
# Five publisher/pack bindings exceed the four-entry experiment cache.
for pack in ('64k','256k','1m'):fetch(a.host,pack)
fetch(a.second,'tiny')
held=s.json('/grubbery/ball'+inst+'/cache?list=1')['children']
check('eviction keeps four blobs',len(held)==4)
check('eldest blob removed',not any(x['name']=='~'+a.host+'-tiny' for x in held))
before=s.json('/apps/dungeons/assets')['remoteReads']
row=fetch(a.host,'tiny')
check('evicted native URL no longer bypasses loader',row['delivery']!='eyre-response-cache')
check('evicted binding reacquired through remote scry',s.json('/apps/dungeons/assets')['remoteReads']==before+1)
check('replacement restored native delivery',fetch(a.host,'tiny')['delivery']=='eyre-response-cache')
# Regression: a loader hit must refresh retention before another publisher
# consumes a slot. Native Eyre hits intentionally bypass loader bookkeeping.
subprocess.run([sys.executable,'dev/clear-asset-cache.py','--config',a.config,'--ship',a.home,'--idle-lab'],check=True)
for pack in ('tiny','64k','256k','1m'):fetch(a.host,pack)
before=s.json('/apps/dungeons/assets')
status,body=s.request('/apps/dungeons/asset/~'+a.host+'/tiny')
check('unversioned loader reuse returns exact bytes',status==200 and body==pathlib.Path('assets/tiny.png').read_bytes())
after=s.json('/apps/dungeons/assets')
check('loader reuse is a home hit without remote acquisition',after['cacheHits']==before['cacheHits']+1 and after['remoteReads']==before['remoteReads'])
fetch(a.second,'tiny')
held=s.json('/grubbery/ball'+inst+'/cache?list=1')['children']
names={x['name'] for x in held}
check('recently reused home blob survives cross-publisher pressure','~'+a.host+'-tiny' in names)
check('older untouched binding is evicted instead','~'+a.host+'-64k' not in names and len(names)==4)
check('retained tiny still has native delivery',fetch(a.host,'tiny')['delivery']=='eyre-response-cache')
before=s.json('/apps/dungeons/assets')['remoteReads']
check('evicted older native URL was removed',fetch(a.host,'64k')['delivery']!='eyre-response-cache')
check('older binding reacquired through remote scry',s.json('/apps/dungeons/assets')['remoteReads']==before+1)
print(json.dumps(dict(passed=sum(c['passed'] for c in checks),checks=len(checks))),flush=True)
