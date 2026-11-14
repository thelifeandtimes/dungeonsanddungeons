#!/usr/bin/env python3
"""Plot real loading observations and selected-container resource samples."""
import argparse,datetime,json,pathlib,re,statistics
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
p=argparse.ArgumentParser();p.add_argument('directory');a=p.parse_args();root=pathlib.Path(a.directory)
summary=json.loads((root/'summary.json').read_text());loads=[x for x in summary if x.get('asset')]
fig,ax=plt.subplots(1,2,figsize=(11,4),layout='constrained')
cold=json.loads((root/'smoke-0.3.2.json').read_text());warm=json.loads((root/'smoke.json').read_text());names=['tiny','64k','256k','1m']
def timing(rows,n):return next(x['detail']['ms'] for x in rows if x['check']=='remote sprite '+n)
xs=range(4);ax[0].bar([x-.18 for x in xs],[timing(cold,n) for n in names],width=.36,label='first complete reads (0.3.2)',color='#397c73');ax[0].bar([x+.18 for x in xs],[timing(warm,n) for n in names],width=.36,label='later app-cache reads (0.4.4)',color='#ae6228');ax[0].set(xticks=list(xs),xticklabels=['204 B','64 KiB','256 KiB','1 MiB'],ylabel='HTTP-to-home elapsed (ms)',title='Individual observations, n=1 per bar');ax[0].legend(fontsize=8)
ax[1].bar([x['name'] for x in loads],[x['asset']['latencyMs'] for x in loads],color=['#397c73','#ae6228']);ax[1].set(ylabel='HTTP-to-home elapsed (ms)',title='Same pair, same build: 1 MiB, n=1 each')
for i,r in enumerate(loads):ax[1].text(i,r['asset']['latencyMs'],f"{r['asset']['latencyMs']/1000:.2f} s",ha='center',va='bottom')
fig.suptitle('Remote-scry cold reads and home-cache delivery · every successful body digest verified');fig.savefig(root/'loading.png',dpi=160);plt.close(fig)
p=root/'resources.jsonl'
if p.exists():
 rows=[json.loads(l) for l in p.read_text().splitlines()];start=datetime.datetime.fromisoformat(rows[0]['timestamp']);times=[(datetime.datetime.fromisoformat(x['timestamp'])-start).total_seconds()/60 for x in rows]
 fig,axes=plt.subplots(2,1,figsize=(11,6),sharex=True,layout='constrained');result={}
 def mib(s):
  m=re.fullmatch(r'([0-9.]+)([A-Za-z]+)',s.split(' / ')[0]);return float(m[1])*{'B':1/1048576,'kB':1000/1048576,'KiB':1/1024,'MB':1000000/1048576,'MiB':1,'GB':1000000000/1048576,'GiB':1024}[m[2]]
 for name in ['zod','nec','bud']:
  data=[next(s for s in r['ships'] if s['ship']==name) for r in rows];cpu=[float(x['CPUPerc'].rstrip('%')) for x in data];memory=[mib(x['MemUsage']) for x in data]
  axes[0].plot(times,cpu,label=name);axes[1].plot(times,memory,label=name)
  result[name]={'samples':len(data),'cpuMedianPercent':statistics.median(cpu),'cpuMaxPercent':max(cpu),'memoryFirstMiB':memory[0],'memoryLastMiB':memory[-1],'memoryMaxMiB':max(memory)}
 axes[0].set(ylabel='Docker CPU % (100 ≈ one core)',title='Selected ship containers during the exploratory matrix');axes[0].legend();axes[1].set(xlabel='Minutes since resource sampling began',ylabel='Container memory (MiB)');axes[1].legend();fig.savefig(root/'resources.png',dpi=160);plt.close(fig)
 (root/'resources-summary.json').write_text(json.dumps(result,indent=2)+'\n')
