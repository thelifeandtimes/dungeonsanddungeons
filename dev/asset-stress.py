#!/usr/bin/env python3
"""Bounded real remote-scry reads, cancellation, and reload while reads are pending."""
import argparse,concurrent.futures,json,pathlib,time
from ship import selected
from deploy import find_instance
p=argparse.ArgumentParser();p.add_argument('--config',required=True);p.add_argument('--home',required=True);p.add_argument('--publishers',nargs=2,required=True);p.add_argument('--output',required=True);a=p.parse_args()
s,_=selected(a.config,a.home);result=[]
def check(name,ok,detail=None):
 result.append({'check':name,'passed':bool(ok),'detail':detail});pathlib.Path(a.output).write_text(json.dumps(result,indent=2)+'\n');assert ok,name
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
 def fetch(pub):
  client,_=selected(a.config,a.home)
  try:return client.request('/apps/dungeons/asset/~'+pub+'/missing',timeout=40)[0]
  except (TimeoutError,OSError):return 'HTTP interrupted by reload'
 futures=[pool.submit(fetch,pub) for pub in a.publishers]
 deadline=time.monotonic()+10
 while s.json('/apps/dungeons/assets')['active']<2:
  if time.monotonic()>deadline:raise TimeoutError('two remote workers not active')
  time.sleep(.1)
 status,body=s.request('/apps/dungeons/asset/~'+a.publishers[1]+'/tiny')
 # This publisher must not already have a cached tiny pack in this home.
 check('third uncached fetch is bounded',status==503 and body==b'busy',{'status':status,'body':body.decode()})
 inst=find_instance(s);s.request('/apps/grubbery/permits/reload',{'app':inst})
 time.sleep(.5)
 check('remote work remains bounded across app reload',s.json('/apps/dungeons/assets')['active']<=2)
 for pub in a.publishers:s.request('/apps/dungeons/asset-cancel/~'+pub+'/missing',{})
 deadline=time.monotonic()+10
 while s.json('/apps/dungeons/assets')['active']:
  if time.monotonic()>deadline:raise TimeoutError('canceled workers did not drain')
  time.sleep(.1)
 metrics=s.json('/apps/dungeons/assets');check('canceled transfers drain after reload',metrics['active']==0 and metrics['maxActive']==2,metrics)
 # HTTP request fibers are intentionally transient; reload can drop those callers.
 check('interrupted HTTP callers cannot become successful art',all(f.result()!=200 for f in futures))
print(json.dumps(result,indent=2))
