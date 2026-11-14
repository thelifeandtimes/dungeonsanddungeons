#!/usr/bin/env python3
"""Destructive only to the selected disposable game sessions, never other apps."""
import argparse, concurrent.futures, hashlib, json, pathlib, time
from ship import selected, Ship
from deploy import find_instance
from driver import Player


def smoke(config,home,host,output,state_migration=False,cadence_math=False,timing_observer=False):
    s,cfg=selected(config,home);peer,_=selected(config,host);p=Player(s,host)
    checks=[]
    def check(name,condition,detail=None):
        row={'check':name,'passed':bool(condition)}
        if detail is not None:row['detail']=detail
        checks.append(row);print(json.dumps(row),flush=True)
        pathlib.Path(output).write_text(json.dumps(checks,indent=2)+'\n')
        assert condition,name
    check('pure Hoon rules on home and host',s.json('/apps/dungeons/test')==18 and peer.json('/apps/dungeons/test')==18)
    if state_migration:check('state migration: fresh, legacy pending, reload',s.json('/apps/dungeons/test-state')==5 and peer.json('/apps/dungeons/test-state')==5)
    if cadence_math:check('strict absolute cadence deadlines, including submillisecond arrivals',s.json('/apps/dungeons/test-cadence')==48 and peer.json('/apps/dungeons/test-cadence')==48)
    if timing_observer:check('optional timing preserves old pending state and never reports invalid spans as zero RTT',s.json('/apps/dungeons/test-observer')==3 and peer.json('/apps/dungeons/test-observer')==3)
    peer.json('/apps/dungeons/cadence',{'windowMs':0})
    anon=Ship(cfg['url'],'/nonexistent-dnd-cookie-file')
    check('unauthenticated state forbidden',anon.request('/apps/dungeons/state')[0] in (401,403,307))
    check('actual foreign private read and write veto',s.json('/apps/dungeons/peer-check/~'+host)=={'publicReadable':True,'privateReadable':False,'privateWritable':False})
    p.ready();r=p.state['result']
    state,_,cmd=p.intent('move','north');wall=state['result']
    check('host rejects wall without changing revision',wall['reason']=='collision' and wall['revision']==r['revision'])
    retry,_=p.send(cmd);check('rejected command deduplicates',retry['result']==wall)
    conflict,_=p.send(dict(cmd,dir='east'));check('same id altered payload rejected',conflict['result']['reason']=='id-conflict')
    state,_,cmd=p.intent('move','east');moved=state['result']
    check('host accepts cardinal movement',moved['accepted'] and moved['x']==2)
    retry,_=p.send(cmd);check('accepted command deduplicates',retry['result']==moved)
    state,_,_=p.intent('move','east',expected=0);check('stale revision corrects snapshot',state['result']['reason']=='stale-revision' and state['result']['x']==2)
    state,_,_=p.intent('move','diagonal');check('invalid direction rejected',state['result']['reason']=='invalid-direction')
    status,_=s.request('/apps/dungeons/command',{'host':'~'+host,'epoch':-1,'seq':1,'expected':0,'op':'move','dir':'east'})
    check('invalid HTTP envelope rejected',status==400)
    p.ready()
    for d in ['south','south','east','east']:p.intent('move',d)
    check('fortress boundary keeps outdoor coordinates',p.state['result']['zone']=='outdoor' and (p.state['result']['x'],p.state['result']['y'])==(3,3))
    for d in ['east','east']:p.intent('move',d)
    p.intent('enter');check('keep door changes to interior scale',p.state['result']['zone']=='keep')
    p.intent('exit')
    for d in ['east','east','east']:p.intent('move',d)
    p.intent('enter');check('dungeon entrance changes mode',p.state['result']['zone']=='dungeon')
    p.intent('move','east');p.intent('move','south')
    before=dict(p.state['result'])
    for target in (s,peer):
        inst=find_instance(target);status,_=target.request('/apps/grubbery/permits/reload',{'app':inst});check('reload accepted',status==200)
    time.sleep(1)
    p.intent('sync');after=p.state['result']
    check('reload and fresh snapshot preserve session',all(after[k]==before[k] for k in ('zone','x','y','revision','epoch','seq','active')))
    state,_,cmd=p.intent('move','east');before=state['result']
    peer.request('/apps/grubbery/permits/reload',{'app':find_instance(peer)})
    s.request('/apps/grubbery/permits/reload',{'app':find_instance(s)})
    state,_=p.send(cmd);check('duplicate after both reloads applies once',state['result']==before)
    # Simulate a lost browser connection by timing out only the HTTP caller.
    peer.json('/apps/dungeons/cadence',{'windowMs':2000})
    r=p.state['result'];lost=dict(host='~'+host,epoch=r['epoch'],seq=r['seq']+1,expected=r['revision'],op='move',dir='west')
    try:s.request('/apps/dungeons/command',lost,timeout=.03)
    except (TimeoutError,OSError):pass
    time.sleep(.2)
    s.request('/apps/grubbery/permits/reload',{'app':find_instance(s)})
    deadline=time.monotonic()+40
    while True:
        state=s.json('/apps/dungeons/state')
        if not state['pending'] and state['result']['seq']==lost['seq']:break
        if time.monotonic()>deadline:raise TimeoutError('reload pending command did not reconcile')
        time.sleep(.25)
    p.state=state
    check('pending intent survives browser disconnect and home reload',state['result']['revision']==r['revision']+1 and state['result']['x']==r['x']-1)
    peer.json('/apps/dungeons/cadence',{'windowMs':0})
    state,_=p.send({k:v for k,v in lost.items() if k!='host'})
    check('retry after lost response is deduplicated',state['result']['revision']==r['revision']+1)
    p.intent('move','west');p.intent('move','north');p.intent('exit')
    check('dungeon exit restores outdoor door',p.state['result']['zone']=='outdoor' and (p.state['result']['x'],p.state['result']['y'])==(8,3))
    p.intent('return');check('return closes admission',not p.state['result']['active'])
    manifest=json.loads(pathlib.Path('assets/manifest.json').read_text())
    for pack in ('tiny','64k','256k','1m'):
        start=time.perf_counter();status,data=s.request('/apps/dungeons/asset/~'+host+'/'+pack,timeout=45)
        check('remote sprite '+pack,status==200 and data==pathlib.Path('assets/'+pack+'.png').read_bytes(),{'status':status,'bytes':len(data),'ms':(time.perf_counter()-start)*1000,'sha256':hashlib.sha256(data).hexdigest()})
    before=s.json('/apps/dungeons/assets');s.request('/apps/dungeons/asset/~'+host+'/tiny');after=s.json('/apps/dungeons/assets')
    check('warm ship cache avoids new remote read',before['remoteReads']==after['remoteReads'] and after['cacheHits']>before['cacheHits'])
    for pack in ('wrong-mark','malformed','wrong-digest','oversized','extra-bytes'):
        status,data=s.request('/apps/dungeons/asset/~'+host+'/'+pack,timeout=45)
        check('reject '+pack,status==503,{'response':data.decode()})
    # Missing immutable revision remains a failed remote read; cancellation must unwind.
    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
        other,_=selected(config,home)
        future=pool.submit(other.request,'/apps/dungeons/asset/~'+host+'/missing',None,'application/json',45)
        time.sleep(.5);s.request('/apps/dungeons/asset-cancel/~'+host+'/missing',{})
        status,data=future.result();check('missing revision cancellation',status==503)
    metrics=s.json('/apps/dungeons/assets')
    check('asset failures drain bounded work',metrics['active']==0 and metrics['maxActive']<=2 and metrics['cancellations']>=1,metrics)
    # Art failure does not prevent authoritative movement.
    p.ready();p.intent('move','east');check('movement independent of art',p.state['result']['accepted']);p.intent('return')
    return checks

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--config',required=True);p.add_argument('--home',required=True);p.add_argument('--host',required=True);p.add_argument('--output',required=True);p.add_argument('--state-migration',action='store_true');p.add_argument('--cadence-math',action='store_true');p.add_argument('--timing-observer',action='store_true');a=p.parse_args();smoke(a.config,a.home,a.host,a.output,a.state_migration,a.cadence_math,a.timing_observer)
