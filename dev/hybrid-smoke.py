#!/usr/bin/env python3
"""Actual Grubbery/Ames admission, checkpoint and home-replica correctness.

This is the durable control path. It does not measure WebRTC or live gameplay.
Use an idle disposable project network. Existing state is inspected and retained.
"""
import argparse,copy,json,pathlib,secrets,time
from ship import selected
p=argparse.ArgumentParser();p.add_argument('--config',required=True);p.add_argument('--home',required=True);p.add_argument('--host',required=True);p.add_argument('--output',required=True);p.add_argument('--idle-lab',action='store_true',required=True)
a=p.parse_args();out=pathlib.Path(a.output)
if out.exists():raise RuntimeError('Refusing to overwrite evidence')
s,_=selected(a.config,a.home);checks=[];timings=[]
def state():return s.json('/apps/dungeons/hybrid/state')
def until(fn,seconds=40):
    end=time.monotonic()+seconds
    while time.monotonic()<end:
        value=fn()
        if value:return value
        time.sleep(.2)
    raise TimeoutError('Durable application outcome did not arrive')
def check(name,condition):
    assert condition,name
    checks.append(dict(name=name,passed=True));print('PASS',name,flush=True)
def command(kind,**data):
    before=until(lambda: state() if not state()['pending'] else None)
    host='~'+a.host;same=before['host']==host and bool(before['session'])
    request=dict(version=1,host=host,session=before['session'] if same else secrets.token_hex(16),request=before['request']+1 if same else 1,kind=kind,**data)
    started=time.perf_counter();receipt=s.json('/apps/dungeons/hybrid/action',request)
    assert receipt['queued'],receipt
    after=until(lambda: state() if not state()['pending'] else None)
    timings.append(dict(kind=kind,ms=(time.perf_counter()-started)*1000))
    return after['receipt'],request
result=dict(boundary='browser HTTP -> home Grubbery -> Ames -> destination -> home application receipt' if a.home!=a.host else 'same-ship durable Grubbery control; no Ames or WebRTC measurement',home=a.home,host=a.host,checks=checks,timings=timings)
try:
    before=state()
    if before['replica']['value'] and before['replica']['value'].get('active') and before['host']!='~'+a.host:raise RuntimeError('Existing expedition is active at another host; finish it before this test')
    joined,join_request=command('join');check('authenticated '+('foreign' if a.home!=a.host else 'local')+' admission',joined['ok'])
    replay=s.json('/apps/dungeons/hybrid/action',join_request);check('exact completed HTTP retry deduplicated',replay['queued'] and replay['reason']=='already-completed')
    conflict=s.json('/apps/dungeons/hybrid/action',dict(join_request,kind='claim'));check('altered completed identity rejected',not conflict['queued'] and conflict['reason']=='id-conflict')
    lease,_=command('claim');check('absent-owner simulator lease granted',lease['ok'])
    world=lease['room']['world'];epoch=world['epoch'];our='~'+a.home;actor=world['players'][our]
    # A deliberately false position claim must not commit even an empty batch.
    forged=copy.deepcopy(world['players']);forged[our]['hp']=101
    batch=dict(version=1,map=1,epoch=epoch,baseTick=world['tick'],endTick=world['tick']+1,inputs=[],claim=forged)
    rejected,_=command('checkpoint',epoch=epoch,batch=batch);check('forged health rejected by pure replay',not rejected['ok'] and rejected['reason']=='claim-mismatch')
    check('rejected checkpoint did not advance durable tick',rejected['room']['world']['tick']==world['tick'])
    # A resumed expedition may already have moved along the entry boundary.
    # Use its current position; never reset persistent state to fit the fixture.
    direction='west' if actor['x']==1 else 'north' if actor['y']==1 else None
    assert direction,'This smoke requires an actor adjacent to the north or west boundary'
    claim=copy.deepcopy(world['players']);claim[our]['seq']+=1
    entry=dict(tick=world['tick']+1,ship=our,session=actor['session'],seq=claim[our]['seq'],op='move',dir=direction)
    batch.update(inputs=[entry],claim=claim)
    committed,request=command('checkpoint',epoch=epoch,batch=batch);check('collision replay preserves position',committed['ok'] and committed['room']['world']['players'][our]==claim[our])
    duplicate=s.json('/apps/dungeons/hybrid/action',request);check('checkpoint HTTP duplicate not reapplied',duplicate['queued'])
    replica=until(lambda: state()['replica'] if state()['replica']['value'] and state()['replica']['value']['seq']==claim[our]['seq'] else None)
    check('committed incremental home replica applied',replica['value']==claim[our])
    # Finish the admitted expedition without deleting persistent state.
    world=committed['room']['world'];claim=copy.deepcopy(world['players']);claim[our].update(active=False,x=1,y=1,zone='outdoor',seq=claim[our]['seq']+1)
    entry.update(tick=world['tick']+1,seq=claim[our]['seq'],op='return',dir='')
    batch.update(baseTick=world['tick'],endTick=world['tick']+1,inputs=[entry],claim=claim)
    returned,_=command('checkpoint',epoch=epoch,batch=batch);check('return committed',returned['ok'])
    until(lambda:state()['replica']['value'] and not state()['replica']['value']['active'])
    check('home receives committed return',True)
    result['passed']=True
except BaseException as error:
    result.update(passed=False,error=str(error));raise
finally:
    out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,indent=2)+'\n')
