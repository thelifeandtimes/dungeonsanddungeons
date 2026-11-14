#!/usr/bin/env python3
"""Qualify an advertised direct writer inbox without granting state reads.

Requires the direct-inbox candidate, not the compatibility baseline. The test
distinguishes successful transport consumption from any accepted game effect.
"""
import argparse,datetime,json,pathlib
from ship import selected
from deploy import find_instance

p=argparse.ArgumentParser();p.add_argument('--config',required=True)
p.add_argument('--home',required=True);p.add_argument('--host',required=True)
p.add_argument('--code',required=True);p.add_argument('--output',required=True)
p.add_argument('--idle-lab',action='store_true',required=True);a=p.parse_args()
out=pathlib.Path(a.output)
if out.exists():raise RuntimeError('refusing to overwrite evidence')
home,_=selected(a.config,a.home);host,_=selected(a.config,a.host)
version=json.loads((pathlib.Path(a.code)/'version.json').read_text())
record=dict(startedUtc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
    version=version,home=a.home,host=a.host,checks=[])
def check(name,condition,detail=None):
    record['checks'].append(dict(check=name,passed=bool(condition),detail=detail))
    out.write_text(json.dumps(record,indent=2)+'\n');assert condition,name
for ship in (home,host):
    inst=find_instance(ship)
    check('installed version matches source',ship.json('/grubbery/api/peek'+inst.rsplit('/data/',1)[0]+'/code/version.json')==version)
    check('direct inbox advertised',ship.json('/grubbery/api/peek'+inst+'/protocol.json').get('inbox')=='state.noun')
    check('idle home outbox',not ship.json('/apps/dungeons/state')['pending'])
before=host.json('/apps/dungeons/state');cadence=host.json('/apps/dungeons/cadence')
if cadence==2000:raise RuntimeError('select a different cadence before the negative configure probe')
acks=home.json('/apps/dungeons/peer-inbox-negative/~'+a.host,{})
check('malformed and forged controls receive only transport consumption ACKs',
      set(acks)=={'malformedTransportAck','configureTransportAck','forgedEnvelopeTransportAck','submitTransportAck'} and all(acks.values()),acks)
after=host.json('/apps/dungeons/state')
check('remote local-only controls and forged origin do not mutate game state',before==after)
check('remote configure does not change cadence',host.json('/apps/dungeons/cadence')==cadence)
check('state reads and private queue pokes remain capability denied',
      home.json('/apps/dungeons/peer-check/~'+a.host)==dict(publicReadable=True,privateReadable=False,privateWritable=False))
procs=host.json('/grubbery/api/procs'+find_instance(host))['procs']
check('writer did not crash on invalid input',not any(p['crashed'] for p in procs))
print(json.dumps(dict(checks=len(record['checks']),passed=sum(c['passed'] for c in record['checks']))),flush=True)
