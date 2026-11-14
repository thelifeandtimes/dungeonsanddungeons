#!/usr/bin/env python3
"""Pending command recovery across an actual disposable destination restart.

The private lifecycle adapter owns stop/start. Its configuration and receipts
stay outside Git. It receives exactly one argument, stop or start. No runtime
manager, container identity, pier path, or credentials are embedded here.
"""
import argparse,datetime,json,pathlib,subprocess,sys,time
from ship import selected
from deploy import find_instance
from driver import Player

p=argparse.ArgumentParser();p.add_argument('--config',required=True)
p.add_argument('--home',required=True);p.add_argument('--host',required=True)
p.add_argument('--lifecycle-adapter',required=True);p.add_argument('--output',required=True)
p.add_argument('--selected-disposable-host',action='store_true',required=True);a=p.parse_args()
out=pathlib.Path(a.output)
if out.exists():raise RuntimeError('refusing to overwrite evidence')
home,_=selected(a.config,a.home);host,_=selected(a.config,a.host);player=Player(home,a.host)
record=dict(startedUtc=datetime.datetime.now(datetime.timezone.utc).isoformat(),home=a.home,host=a.host,checks=[])
def save():out.write_text(json.dumps(record,indent=2)+'\n')
def check(name,condition):
    record['checks'].append(dict(check=name,passed=bool(condition)));save();assert condition,name
def lifecycle(action):
    subprocess.run([sys.executable,a.lifecycle_adapter,action],check=True,timeout=120)
def responsive():
    try:return host.request('/apps/dungeons/state',timeout=2)[0]==200
    except (OSError,TimeoutError):return False
def wait_for(test,seconds):
    end=time.monotonic()+seconds
    while not test():
        if time.monotonic()>end:raise TimeoutError('selected host did not reach requested state')
        time.sleep(.5)
player.ready();before=player.state;record['before']=before;save()
r=before['result'];cmd=dict(host='~'+a.host,epoch=r['epoch'],seq=r['seq']+1,expected=r['revision'],op='move',dir='east')
record['command']=cmd;save()
try:
    lifecycle('stop');wait_for(lambda:not responsive(),90)
    check('destination HTTP is unavailable during actual stop',not responsive())
    begin=time.perf_counter();status,_=home.request('/apps/dungeons/command',cmd,timeout=30)
    record['outageWaitMs']=(time.perf_counter()-begin)*1000;record['outageHttpStatus']=status
    held=home.json('/apps/dungeons/state');record['duringOutage']=held
    check('transport absence is not accepted gameplay',status==202 and held['pending'] and not held['transportAck'] and held['result']==r)
    time.sleep(6)
    check('intent remains durable beyond retry interval',home.json('/apps/dungeons/state')['pending'])
    home.request('/apps/grubbery/permits/reload',{'app':find_instance(home)})
    check('home reload retains unresolved intent',home.json('/apps/dungeons/state')['pending'])
finally:
    # Restore the selected destination even if an assertion or HTTP request fails.
    lifecycle('start')
wait_for(responsive,120);begin=time.perf_counter()
wait_for(lambda:not home.json('/apps/dungeons/state',timeout=5)['pending'],150)
record['recoveryAfterHostHttpReadyMs']=(time.perf_counter()-begin)*1000
state=home.json('/apps/dungeons/state');record['recovered']=state;res=state['result']
check('recovered command applied exactly once',res['accepted'] and res['seq']==cmd['seq'] and res['revision']==r['revision']+1 and res['x']==2)
duplicate,_=player.send({k:v for k,v in cmd.items() if k!='host'});check('retransmitting same identity deduplicates',duplicate['result']==res)
fresh,_,_=player.intent('sync');check('fresh host snapshot agrees',all(fresh['result'][k]==res[k] for k in ('epoch','seq','revision','x','y','zone','active')))
player.intent('return');record['finishedUtc']=datetime.datetime.now(datetime.timezone.utc).isoformat();save()
print(json.dumps(dict(checks=len(record['checks']),passed=sum(c['passed'] for c in record['checks']))),flush=True)
