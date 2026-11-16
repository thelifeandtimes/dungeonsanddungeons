#!/usr/bin/env python3
"""Sequential trials; keep browser/tests closed to avoid unlabelled contention."""
import argparse,json,pathlib,subprocess,sys
p=argparse.ArgumentParser();p.add_argument('--config',required=True);p.add_argument('--output-dir',required=True);p.add_argument('--samples',type=int,default=1000);p.add_argument('--window-samples',type=int,default=1000);a=p.parse_args()
out=pathlib.Path(a.output_dir);out.mkdir(parents=True,exist_ok=True)
trials=[('explicit-1','bud','nec',0,None,a.samples),('explicit-2','bud','nec',0,None,a.samples),('cold-load','bud','nec',0,'1m',a.samples),('warm-load','bud','nec',0,'1m',a.samples)]
trials += [(f'window-{w}','bud','nec',w,None,a.window_samples) for w in (250,500,1000,2000)]
for name,home,host,window,asset,count in trials:
    dest=out/(name+'.jsonl')
    if dest.exists():raise SystemExit('Refusing to overwrite a trial: '+str(dest))
    args=[sys.executable,'dev/driver.py','--config',a.config,'--home',home,'--host',host,'--window',str(window),'--count',str(count),'--output',str(dest)]
    if asset:args+=['--asset',asset]
    print('START',name,flush=True);subprocess.run(args,check=True);print('DONE',name,flush=True)
# Return to explicit action-response for human review.
from ship import selected
for name in ('zod','nec','bud'):
    s,_=selected(a.config,name);assert s.json('/apps/dungeons/cadence',{'windowMs':0})==0
