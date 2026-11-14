#!/usr/bin/env python3
"""Refuse one home's result inbox while another actor keeps using the host.

Temporarily changes only the selected game's public poke contribution, through
the existing owner configuration API; always restores it. This is an injected
capability refusal, not packet loss or a disconnected-network measurement.
"""
import argparse,concurrent.futures,datetime,hashlib,json,pathlib,time,urllib.parse
from ship import selected
from deploy import find_instance
from driver import Player

p=argparse.ArgumentParser();p.add_argument('--config',required=True)
p.add_argument('--code',required=True);p.add_argument('--home',default='bud')
p.add_argument('--host',default='nec');p.add_argument('--second',default='zod')
p.add_argument('--output',required=True);p.add_argument('--idle-lab',action='store_true',required=True)
a=p.parse_args()
if len({a.home,a.host,a.second})!=3:raise SystemExit('three distinct disposable ships required')
out=pathlib.Path(a.output)
if out.exists():raise RuntimeError('refusing to overwrite evidence')
code=pathlib.Path(a.code);version=json.loads((code/'version.json').read_text())
ships=[selected(a.config,n)[0] for n in (a.home,a.host,a.second)]
home,host,second=ships;instance=find_instance(home)
record=dict(startedUtc=datetime.datetime.now(datetime.timezone.utc).isoformat(),version=version,
    home=a.home,host=a.host,healthyHome=a.second,
    condition='actual peer result pokes denied by the selected app group; other actor remains connected',checks=[])
tree=hashlib.sha256()
for file in sorted(code.rglob('*')):
    if file.is_file():tree.update(str(file.relative_to(code)).encode()+b'\0'+file.read_bytes())
record['sourceSha256']=tree.hexdigest()
def save():out.write_text(json.dumps(record,indent=2)+'\n')
def check(name,passed,detail=None):
    record['checks'].append(dict(check=name,passed=bool(passed),detail=detail));save();assert passed,name
def wait_for(predicate,seconds=40):
    end=time.monotonic()+seconds
    while True:
        answer=predicate()
        if answer:return answer
        if time.monotonic()>end:raise TimeoutError('refusal/recovery condition did not settle')
        time.sleep(.25)
for ship in ships:
    inst=find_instance(ship)
    check('installed version matches',ship.json('/grubbery/api/peek'+inst.rsplit('/data/',1)[0]+'/code/version.json')==version)
    check('selected home idle',not ship.json('/apps/dungeons/state')['pending'])
original=home.json('/grubbery/api/peek'+instance+'/groups.json')
check('original groups match frozen app',original==json.loads((code/'nex/dungeons/groups.json').read_text()))
def groups(value):
    status,_=home.request('/grubbery/ball'+instance+'/groups.json',
        urllib.parse.urlencode(dict(action='write-text',content=json.dumps(value,separators=(',',':')))),
        'application/x-www-form-urlencoded')
    if status not in (200,303):raise RuntimeError('selected app group write failed')
    if home.request('/apps/grubbery/permits/refresh',dict(full=True))[0]!=200:
        raise RuntimeError('selected permission refresh failed')
def consumed():
    return host.json('/apps/dungeons/peer-inbox-negative/~'+a.home,{})
host.json('/apps/dungeons/cadence',dict(windowMs=0))
blocked=Player(home,a.host);healthy=Player(second,a.host);blocked.ready();healthy.ready()
before=blocked.state['result'];world=host.json('/apps/dungeons/state')['hostRevision']
command=dict(epoch=before['epoch'],seq=before['seq']+1,expected=before['revision'],op='move',dir='east')
denied=json.loads(json.dumps(original))
denied['/public']['poke']=[s for s in denied['/public']['poke'] if s not in ('/state.noun','/main.sig')]
future=None;pool=concurrent.futures.ThreadPoolExecutor(max_workers=1)
try:
    groups(denied)
    check('peer result inbox is actually refused',wait_for(lambda:not any(consumed().values())))
    def submit():
        client,_=selected(a.config,a.home)
        try:
            status,body=client.request('/apps/dungeons/command',dict(host='~'+a.host,**command),timeout=30)
            return dict(status=status,bytes=len(body))
        except (TimeoutError,OSError):return dict(callerTimedOut=True)
    future=pool.submit(submit)
    wait_for(lambda:home.json('/apps/dungeons/state')['pending'])
    wait_for(lambda:host.json('/apps/dungeons/state')['hostRevision']==world+1)
    check('host saves transition while its result delivery is refused',home.json('/apps/dungeons/state')['pending'])
    outcomes=[]
    for index in range(10):
        state,ms,_=healthy.intent('move','east' if index%2==0 else 'west')
        outcomes.append(dict(index=index,latencyMs=ms,result=state['result']))
        record['healthyOutcomes']=outcomes;save()
        check('healthy actor progresses '+str(index),state['result']['accepted'] and state['result']['x']==2-index%2)
    check('refused origin remains pending during other actor progress',home.json('/apps/dungeons/state')['pending'])
    check('retries did not duplicate host movement',host.json('/apps/dungeons/state')['hostRevision']==world+11)
finally:
    try:
        groups(original)
        record['groupsRestored']=home.json('/grubbery/api/peek'+instance+'/groups.json')==original;save()
    finally:
        if future is not None:record['originalCaller']=future.result(timeout=40);save()
        pool.shutdown(wait=True)
check('original app grants restored exactly',record.get('groupsRestored',False))
check('peer inbox accepts consumption again',wait_for(lambda:all(consumed().values())))
wait_for(lambda:not home.json('/apps/dungeons/state')['pending'])
recovered=home.json('/apps/dungeons/state');record['recovered']=recovered;save()
check('same saved command eventually receives one accepted outcome',
    recovered['result']['seq']==command['seq'] and recovered['result']['revision']==before['revision']+1
    and recovered['result']['x']==2 and recovered['result']['accepted'])
blocked.state=recovered;retry,_=blocked.send(command)
check('retry after restored permission is deduplicated',retry['result']==recovered['result'])
check('host revision remains exactly one plus ten transitions',host.json('/apps/dungeons/state')['hostRevision']==world+11)
blocked.intent('return');healthy.intent('return')
record['finishedUtc']=datetime.datetime.now(datetime.timezone.utc).isoformat();save()
print(json.dumps(dict(checks=len(record['checks']),passed=all(c['passed'] for c in record['checks']))))
