#!/usr/bin/env python3
"""Two real visitors share one host; preserve per-player timing and tie ordering."""
import argparse,concurrent.futures,json,pathlib,time
from ship import selected
from driver import Player
p=argparse.ArgumentParser();p.add_argument('--config',required=True);p.add_argument('--output',required=True);a=p.parse_args()
host,_=selected(a.config,'bud');assert host.json('/apps/dungeons/cadence',{'windowMs':1000})==1000
players=[Player(selected(a.config,n)[0],'bud') for n in ['zod','nec']]
for player in players:player.ready()
rows=[]
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
 for i in range(20):
  futures=[pool.submit(player.intent,'move','east' if i%2==0 else 'west') for player in players]
  pair=[]
  for name,f in zip(['zod','nec'],futures):
   state,ms,cmd=f.result();assert state['result']['accepted'];pair.append({'ship':name,'latencyMs':ms,'timing':state['timing'],'result':state['result']})
  same=pair[0]['timing']['turn']==pair[1]['timing']['turn']
  if same:assert pair[0]['result']['worldRevision']<pair[1]['result']['worldRevision'],'same-window numeric ship tie order'
  rows.append({'iteration':i,'sameWindow':same,'players':pair});pathlib.Path(a.output).write_text(json.dumps(rows,indent=2)+'\n')
for player in players:player.intent('return')
assert host.json('/apps/dungeons/cadence',{'windowMs':0})==0
print('two visitors,',len(rows)*2,'accepted moves, stable tie order in',sum(r['sameWindow'] for r in rows),'shared windows')
