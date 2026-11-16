#!/usr/bin/env python3
"""Hybrid checkpoint recovery across an actual selected destination restart.

The private adapter owns lifecycle and takes exactly 'stop' or 'start'. It must
wait for the operation's terminal success, raising on interruption; HTTP
disappearance alone is not lifecycle completion. No
runtime manager, pier identity, credentials or machine configuration live here.
"""
import argparse,copy,json,pathlib,secrets,subprocess,sys,time
from ship import selected
from deploy import find_instance
p=argparse.ArgumentParser();p.add_argument('--config',required=True);p.add_argument('--home',required=True);p.add_argument('--host',required=True)
p.add_argument('--lifecycle-adapter',required=True);p.add_argument('--selected-disposable-host',action='store_true',required=True);p.add_argument('--output',required=True)
a=p.parse_args();out=pathlib.Path(a.output)
if out.exists():raise RuntimeError('Refusing to overwrite evidence')
home,_=selected(a.config,a.home);host,_=selected(a.config,a.host);checks=[];report=dict(checks=checks,boundary='actual runtime stop/start with a durable checkpoint outstanding over Ames')
def save():out.write_text(json.dumps(report,indent=2)+'\n')
def check(name,ok):checks.append(dict(name=name,passed=bool(ok)));save();assert ok,name;print('PASS',name,flush=True)
def state():return home.json('/apps/dungeons/hybrid/state')
def wait(fn,seconds=120):
 end=time.monotonic()+seconds
 while time.monotonic()<end:
  value=fn()
  if value:return value
  time.sleep(.3)
 raise TimeoutError('Condition did not converge')
def request(kind,**data):
 before=state();assert not before['pending'],'existing request must finish first'
 same=before['host']=='~'+a.host and bool(before['session'])
 return dict(version=1,host='~'+a.host,session=before['session'] if same else secrets.token_hex(16),request=before['request']+1 if same else 1,kind=kind,**data)
def post(req):
 assert home.json('/apps/dungeons/hybrid/action',req)['queued']
 return wait(lambda:state() if not state()['pending'] else None)['receipt']
def lifecycle(action):subprocess.run([sys.executable,a.lifecycle_adapter,action],check=True,timeout=180)
def responsive():
 try:return host.request('/apps/dungeons/hybrid/host',timeout=2)[0]==200
 except (OSError,TimeoutError):return False
try:
 joined=post(request('join'));assert joined['ok'],joined['reason']
 remaining=(joined['room'].get('lease') or {}).get('expires',0)/1000-time.time()
 if remaining>0:time.sleep(min(31,remaining+.3))
 leased=post(request('claim'));assert leased['ok'],leased['reason']
 world=leased['room']['world'];our='~'+a.home;actor=world['players'][our];assert actor['zone']=='outdoor' and actor['y']==1
 claim=copy.deepcopy(world['players']);direction='east' if actor['x']==1 else 'west';claim[our]['x']+=1 if direction=='east' else -1;claim[our]['seq']+=1
 batch=dict(version=1,map=1,epoch=world['epoch'],baseTick=world['tick'],endTick=world['tick']+1,inputs=[dict(tick=world['tick']+1,ship=our,session=actor['session'],seq=claim[our]['seq'],op='move',dir=direction)],claim=claim)
 req=request('checkpoint',epoch=world['epoch'],batch=batch)
 try:
  lifecycle('stop');wait(lambda:not responsive());check('destination actually stopped',not responsive())
  accepted=home.json('/apps/dungeons/hybrid/action',req);check('home durably queues while destination is offline',accepted['queued'] and state()['pending']==req)
  time.sleep(2)
  status,_=home.request('/apps/grubbery/permits/reload',{'app':find_instance(home)});assert status in (200,303)
  held=state();check('home nexus reload retains exact pending checkpoint',held['pending']==req)
  check('transport absence cannot commit game state',held['room']['world']['tick']==world['tick'])
 finally:lifecycle('start')
 wait(responsive);started=time.perf_counter()
 restored=wait(lambda:state() if not state()['pending'] else None)
 report['recoveryAfterHttpReadyMs']=(time.perf_counter()-started)*1000
 receipt=restored['receipt'];report['outageCheckpointReason']=receipt['reason']
 if not receipt['ok']:
  check('expired lease fences the delayed checkpoint',receipt['reason']=='not-simulator' and receipt['room']['world']['tick']==world['tick'])
  leased=post(request('claim'));assert leased['ok'],leased['reason'];world=leased['room']['world']
  batch.update(epoch=world['epoch'],baseTick=world['tick'],endTick=world['tick']+1)
  req=request('checkpoint',epoch=world['epoch'],batch=batch);time.sleep(.1);receipt=post(req)
 check('checkpoint accepted with a valid recovered lease',receipt['ok'])
 check('checkpoint applied exactly once',receipt['room']['world']['tick']==batch['endTick'] and receipt['room']['world']['players'][our]==claim[our])
 duplicate=home.json('/apps/dungeons/hybrid/action',req);check('completed checkpoint retry deduplicates',duplicate['queued'] and duplicate['reason']=='already-completed')
 wait(lambda:state()['replica']['value'] and state()['replica']['value']['seq']==claim[our]['seq']);check('home replica catches up after runtime recovery',True)
 synced=post(request('sync'));check('destination snapshot matches recovered checkpoint',synced['room']['world']['players'][our]==claim[our])
 report['passed']=True
except BaseException as error:report.update(passed=False,error=str(error));raise
finally:save()
