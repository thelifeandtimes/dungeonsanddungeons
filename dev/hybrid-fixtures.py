#!/usr/bin/env python3
"""Replay the portable JS/Hoon fixtures in the actual pinned Hoon runtime."""
import argparse,json,pathlib
from ship import selected
p=argparse.ArgumentParser();p.add_argument('--config',required=True);p.add_argument('--ship',required=True);p.add_argument('--output',required=True)
a=p.parse_args();s,_=selected(a.config,a.ship);out=pathlib.Path(a.output)
if out.exists():raise RuntimeError('Refusing to overwrite evidence')
checks=[]
for fixture in json.loads(pathlib.Path('protocol/fixtures/hybrid-v2.json').read_text())['cases']:
    result=s.json('/apps/dungeons/hybrid/replay',dict(world=fixture['world'],batch=fixture['batch']))
    assert result['reason']==fixture['reason'],(fixture['name'],result)
    if fixture['reason']=='accepted':
        assert result['world']['players']==fixture['batch']['claim'],fixture['name']
        assert result['world']['tick']==fixture['batch']['endTick'],fixture['name']
    else:assert result['world']==fixture['world'],fixture['name']
    checks.append(dict(name=fixture['name'],passed=True));print('PASS',fixture['name'],flush=True)
masks=json.loads(pathlib.Path('clients/network/map.mjs').read_text().split('export const COLLISION=',1)[1].strip().removesuffix(';'))
assert s.json('/apps/dungeons/hybrid/map')==masks, 'Hoon/browser collision masks differ'
checks.append(dict(name='all 2232 fine-grid collision cells match Hoon',passed=True))
assert s.json('/apps/dungeons/hybrid-test')==10
assert s.json('/apps/dungeons/hybrid-control-test')==32
assert s.json('/apps/dungeons/hybrid-state-test')==12
out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(dict(ship=a.ship,boundary='actual Hoon pure replay; no transport performance claim',checks=checks,ruleAssertions=10,controlAssertions=32,migrationAssertions=12),indent=2)+'\n')
