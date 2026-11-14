#!/usr/bin/env python3
"""Reset ONLY the experiment's app asset cache/counters while the lab is idle.
Does not clear Vere/Ames remote-scry caches; never label this network-cold.
"""
import argparse,urllib.parse
from ship import selected
from deploy import find_instance
p=argparse.ArgumentParser();p.add_argument('--config',required=True);p.add_argument('--ship',required=True);p.add_argument('--idle-lab',action='store_true',required=True);a=p.parse_args()
s,_=selected(a.config,a.ship);inst=find_instance(s)
if not inst:raise RuntimeError('game instance missing')
if s.json('/apps/dungeons/assets')['active']:raise RuntimeError('active asset reads; cancel/drain first')
for name in ('cache','assets.noun'):
 action={'action':'delete-folder','foldername':name} if name=='cache' else {'action':'delete-grub','filename':name}
 status,body=s.request('/grubbery/ball'+inst,urllib.parse.urlencode(action),'application/x-www-form-urlencoded')
 if status not in (200,303):raise RuntimeError(f'{name}: {status} {body[:200]!r}')
status,_=s.request('/apps/grubbery/permits/reload',{'app':inst});assert status==200
metrics=s.json('/apps/dungeons/assets');assert metrics['active']==0 and metrics['cached']==0
listing=s.json('/grubbery/ball'+inst+'/cache?list=1')
if listing['children']:raise RuntimeError('cache directory still contains blobs; reset is not app-cold')
print('App cache and its counters reset; runtime namespace cache remains warm.')
