#!/usr/bin/env python3
"""Real mixed-version compatibility probe; no deployment or transport mocks.

Deploy one selected app first, run this probe, then upgrade the remaining apps.
The caller provides both immutable source trees so a mixed rollout cannot be
mistaken for a latency comparison of identical builds.
"""
import argparse,datetime,hashlib,json,pathlib,time
from ship import selected
from deploy import find_instance
from driver import Player

p=argparse.ArgumentParser();p.add_argument('--config',required=True)
p.add_argument('--home',required=True);p.add_argument('--host',required=True)
p.add_argument('--home-code',required=True);p.add_argument('--host-code',required=True)
p.add_argument('--output',required=True);a=p.parse_args()
out=pathlib.Path(a.output)
if out.exists():raise RuntimeError('refusing to overwrite evidence')
record=dict(startedUtc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
    transport='real mixed-version local fakes; compatibility, not a matched latency trial',sources=[],checks=[])
def save():out.write_text(json.dumps(record,indent=2)+'\n')
def check(name,passed,detail=None):
    record['checks'].append(dict(check=name,passed=bool(passed),detail=detail));save();assert passed,name
ships=[]
for name,source in [(a.home,a.home_code),(a.host,a.host_code)]:
    ship,_=selected(a.config,name);ships.append(ship);inst=find_instance(ship);code=pathlib.Path(source)
    version=json.loads((code/'version.json').read_text());digest=hashlib.sha256()
    for file in sorted(code.rglob('*')):
        if file.is_file():digest.update(str(file.relative_to(code)).encode()+b'\0'+file.read_bytes())
    protocol=ship.json('/grubbery/api/peek'+inst+'/protocol.json')
    record['sources'].append(dict(ship=name,version=version,codeTreeSha256=digest.hexdigest(),protocol=protocol))
    check('installed '+name+' source matches',ship.json('/grubbery/api/peek'+inst.rsplit('/data/',1)[0]+'/code/version.json')==version)
    check(name+' supports command protocol 1',protocol['protocol']==1)
home,host=ships;host.json('/apps/dungeons/cadence',dict(windowMs=0))
player=Player(home,a.host);player.ready()
check('mixed-version admission',player.state['result']['accepted'] and player.state['result']['active'])
for n in range(20):
    state,_,command=player.intent('move','east' if n%2==0 else 'west')
    check('mixed-version move '+str(n),state['result']['accepted'] and state['result']['x']==2-n%2)
before=state['result'];duplicate,_=player.send(command)
check('exact retry is deduplicated',duplicate['result']==before)
for ship in ships:
    status,_=ship.request('/apps/grubbery/permits/reload',dict(app=find_instance(ship)))
    check('selected app reload accepted',status==200)
time.sleep(1);player.intent('sync');after=player.state['result']
check('snapshot after mixed-version reload preserves the session',all(before[k]==after[k] for k in ('epoch','seq','revision','zone','x','y','active')))
state,_,_=player.intent('move','east')
check('fresh command after reload',state['result']['accepted'] and state['result']['revision']==before['revision']+1)
player.intent('return');check('return closes mixed-version admission',not player.state['result']['active'])
record['finishedUtc']=datetime.datetime.now(datetime.timezone.utc).isoformat();save()
print(json.dumps(dict(checks=len(record['checks']),passed=all(c['passed'] for c in record['checks']))))
