#!/usr/bin/env python3
"""Negative fallback control and exact-byte remote-scry/local-Eyre separation.

Run with an idle selected game. The direct publisher HTTP read is a diagnostic
negative control by this driver, never an input to the home ship or game loader.
"""
import argparse,datetime,hashlib,json,pathlib,subprocess,sys,time,urllib.parse
from ship import selected
from deploy import find_instance

p=argparse.ArgumentParser();p.add_argument('--config',required=True)
p.add_argument('--home',required=True);p.add_argument('--host',required=True)
p.add_argument('--remove-publisher-http-fixture',action='store_true',help='Temporarily remove only the exact owned tiny source; restore it in finally')
p.add_argument('--output',required=True);p.add_argument('--idle-lab',required=True,action='store_true')
a=p.parse_args();out=pathlib.Path(a.output)
if out.exists():raise RuntimeError('refusing to overwrite evidence')
home,_=selected(a.config,a.home);host,_=selected(a.config,a.host)
home_inst=find_instance(home);host_inst=find_instance(host)
record={'startedUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'home':a.home,'host':a.host,'appVersion':home.json('/grubbery/api/peek'+home_inst.rsplit('/data/',1)[0]+'/code/version.json'),'checks':[]}
def check(name,ok,detail=None):
    record['checks'].append(dict(check=name,passed=bool(ok),detail=detail))
    out.write_text(json.dumps(record,indent=2)+'\n');assert ok,name

subprocess.run([sys.executable,'dev/clear-asset-cache.py','--config',a.config,'--ship',a.home,'--idle-lab'],check=True)
# Publisher has an authenticated HTTP copy; only the diagnostic client reads it.
status,copy=host.request('/grubbery/api/peek'+find_instance(host)+'/sources/tiny.png')
expected=pathlib.Path('assets/tiny.png').read_bytes()
check('publisher HTTP negative-control copy exists',status==200 and copy==expected,
      {'status':status,'bytes':len(copy),'sha256':hashlib.sha256(copy).hexdigest(),'usedByGame':False})
grants=home.json('/grubbery/api/peek'+find_instance(home)+'/weir.json')
check('game does not request Iris HTTP capability',all('/iris' not in x['road'] for x in grants['poke']))
check('remote Grubbery payload peeks are denied',home.json('/apps/dungeons/peer-assets/~'+a.host)=={'sourceReadable':False,'cacheReadable':False})
removed=False;restore_required=False
try:
    if a.remove_publisher_http_fixture:
        # Exact known fixture only; Gall's immutable published revision remains.
        restore_required=True
        status,_=host.request('/grubbery/ball'+host_inst+'/sources',
            urllib.parse.urlencode(dict(action='delete-grub',filename='tiny.png')),
            'application/x-www-form-urlencoded')
        removed=status in (200,303)
        check('publisher source HTTP copy absent during acquisition',removed and host.request('/grubbery/api/peek'+host_inst+'/sources/tiny.png')[0]==404)
    before=home.json('/apps/dungeons/assets')
    started=time.perf_counter();status,data=home.request('/apps/dungeons/asset/~'+a.host+'/tiny',timeout=45)
    after=home.json('/apps/dungeons/assets')
    check('app-cold exact bytes acquired by remote scry',status==200 and data==expected and after['remoteReads']==before['remoteReads']+1,
          {'ms':(time.perf_counter()-started)*1000,'trace':after['trace'][0] if after['trace'] else None,
           'condition':'app cache empty; runtime namespace cache may be warm'})
    digest=hashlib.sha256(expected).hexdigest()
    with home.opener.open(home.url+f'/apps/dungeons/asset/~{a.host}/tiny/{digest}',timeout=10) as r:
        data=r.read();delivery=r.headers.get('x-dungeons-delivery')
    check('native Eyre only serves already validated home bytes',data==expected and delivery=='eyre-response-cache' and home.json('/apps/dungeons/assets')['remoteReads']==after['remoteReads'])
finally:
    if restore_required:
        from publish import upload
        if host.request('/grubbery/api/peek'+host_inst+'/sources/tiny.png')!=(200,expected):
            upload(host,host_inst+'/sources',pathlib.Path('assets/tiny.png'))
        check('owned publisher source restored exactly',host.request('/grubbery/api/peek'+host_inst+'/sources/tiny.png')==(200,expected))
started=time.perf_counter();status,data=home.request('/apps/dungeons/asset/~'+a.host+'/missing',timeout=45)
failed=home.json('/apps/dungeons/assets')
check('missing remote revision has no HTTP or peek fallback',status==503 and data==b'canceled-or-timeout' and failed['remoteReads']==after['remoteReads']+1 and failed['active']==0,
      {'status':status,'ms':(time.perf_counter()-started)*1000,'trace':failed['trace'][0] if failed['trace'] else None,
       'limitation':'A missing revision waits until the read deadline; no successful fallback occurred.'})
print(json.dumps({'checks':len(record['checks']),'passed':sum(c['passed'] for c in record['checks'])}))
