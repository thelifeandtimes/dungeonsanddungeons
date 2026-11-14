#!/usr/bin/env python3
"""Summarize raw attempts and draw distributions; never invent missing trials."""
import argparse, json, pathlib, statistics
p=argparse.ArgumentParser();p.add_argument('directory');a=p.parse_args();root=pathlib.Path(a.directory)
trials=[]
def stats(values):
 values=sorted(values)
 def q(x):return values[int((len(values)-1)*x)] if values else None
 return {'n':len(values),'p50':q(.5),'p95':q(.95),'p99':q(.99),'max':max(values,default=None)}
for name in ['explicit-1','explicit-2','cold-load','warm-load','window-250','window-500','window-1000','window-2000']:
 file=root/(name+'.jsonl')
 if not file.exists():continue
 raw=[json.loads(line) for line in file.read_text().splitlines()];meta=next(x for x in raw if x['kind']=='metadata');rows=[x for x in raw if x['kind']=='command'];asset=next((x for x in raw if x['kind']=='asset'),None)
 if not rows:continue
 row={'name':name,**stats([x['latencyMs'] for x in rows]),'windowMs':meta['windowMs'],'appVersion':meta['appVersion'],'sourceSha256':meta['sourceSha256'],'home':meta['home'],'host':meta['host'],'complete':any(x['kind']=='summary' for x in raw),'failures':sum(bool(x.get('error')) for x in rows),'rejections':sum(x.get('accepted') is False for x in rows),'corrections':sum(x.get('predictionCorrection',False) for x in rows),'maxQueue':max(x.get('timing',{}).get('queueDepth',0) for x in rows),'late':stats([x.get('timing',{}).get('lateMs',0) for x in rows]),'blocks':[]}
 for n in range(0,len(rows),100):row['blocks'].append({'first':n,**stats([x['latencyMs'] for x in rows[n:n+100]])})
 if meta['windowMs']:
  row['withinWindowMs']=sum(x['latencyMs']<=meta['windowMs'] for x in rows)
  row['within16msOfBoundary']=sum(x.get('timing',{}).get('lateMs',float('inf'))<=16 for x in rows)
 if asset:
  spec=json.loads(pathlib.Path('assets/manifest.json').read_text())['packs'][asset['pack']]
  row['asset']=asset;row['assetVerified']=(asset['status']==200 and asset['bytes']==spec['bytes'] and asset['sha256']==spec['sha256']);end=asset['startedMs']+asset['latencyMs']
  overlap=[x for x in rows if x['elapsedMs']<end and x['elapsedMs']+x['latencyMs']>asset['startedMs']]
  row['commandsOverlappingAsset']=stats([x['latencyMs'] for x in overlap])
 trials.append(row)
(root/'summary.json').write_text(json.dumps(trials,indent=2)+'\n')
lines=['| Trial | n | p50 ms | p95 ms | p99 ms | max ms | failures / rejections / corrections | queue max |','|---|---:|---:|---:|---:|---:|---|---:|']
for r in trials:lines.append(f"| {r['name']} | {r['n']} | {r['p50']:.0f} | {r['p95']:.0f} | {r['p99']:.0f} | {r['max']:.0f} | {r['failures']} / {r['rejections']} / {r['corrections']} | {r['maxQueue']} |")
(root/'table.md').write_text('\n'.join(lines)+'\n')
if not trials:raise SystemExit('No real command samples found')
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
fig,axes=plt.subplots(2,2,figsize=(13,8),layout='constrained');names=[r['name'] for r in trials];xs=range(len(trials))
axes[0,0].bar(xs,[r['p50'] for r in trials],color='#397c73',label='p50')
axes[0,0].scatter(xs,[r['p95'] for r in trials],color='#ae6228',label='p95',marker='D',zorder=3)
axes[0,0].scatter(xs,[r['p99'] for r in trials],color='#713d79',label='p99',marker='_',zorder=4)
axes[0,0].set(xticks=list(xs),xticklabels=names,ylabel='Client round trip (ms)',title='Every attempt, including recorded failures');axes[0,0].tick_params(axis='x',rotation=35);axes[0,0].legend()
for r in trials:
 raw=[json.loads(line) for line in (root/(r['name']+'.jsonl')).read_text().splitlines()];v=sorted(x['latencyMs'] for x in raw if x['kind']=='command')
 axes[0,1].plot(v,[(i+1)/len(v) for i in range(len(v))],label=f"{r['name']} (n={len(v)})")
 if r['windowMs']==0:
  commands=[x for x in raw if x['kind']=='command'];axes[1,0].plot([x['index'] for x in commands],[x['latencyMs'] for x in commands],alpha=.7,label=r['name'])
axes[0,1].set(xlabel='Client round trip (ms)',ylabel='Cumulative fraction',title='Latency distributions');axes[0,1].legend(fontsize=8)
axes[1,0].set(xlabel='Command index',ylabel='Round trip (ms)',title='Latency during each explicit trial');axes[1,0].legend(fontsize=8)
scheduled=[r for r in trials if r['windowMs']]
axes[1,1].bar([str(r['windowMs']) for r in scheduled],[r['late']['p95'] for r in scheduled],color='#ae6228')
axes[1,1].set(xlabel='Candidate window (ms)',ylabel='Host p95 lateness (ms)',title='Resolution after assigned boundary')
fig.suptitle('Experiment 01 · actual transport between local fakes · not public Urbit performance')
fig.savefig(root/'latency.png',dpi=160);plt.close(fig)
print('\n'.join(lines))
