#!/usr/bin/env python3
"""Publish only numeric/check metadata from PRIVATE hybrid browser evidence.

Raw reports include SDP ICE credentials and session records. Never copy them
into Git. This explicit allowlist deliberately omits all home/state/request data.
"""
import argparse,collections,hashlib,json,math,pathlib
p=argparse.ArgumentParser();p.add_argument('--output',required=True);p.add_argument('reports',nargs='+');a=p.parse_args()
def distribution(values):
 values=sorted(values)
 if not values:return dict(n=0)
 return dict(n=len(values),min=round(values[0],2),p50=round(values[math.ceil(len(values)*.5)-1],2),p95=round(values[math.ceil(len(values)*.95)-1],2),p99=round(values[math.ceil(len(values)*.99)-1],2),max=round(values[-1],2))
def failures(rows):
 return dict(collections.Counter('data-channel-error' if r['reason'].startswith('Data channel error') else 'checkpoint-rejected' if r['reason'].startswith('Checkpoint rejected') else 'other' for r in rows))
trials=[]
for path in a.reports:
 raw=pathlib.Path(path).read_bytes();j=json.loads(raw)
 row=dict(evidenceSha256=hashlib.sha256(raw).hexdigest(),source=j['source'],startedUtc=j['startedUtc'],finishedUtc=j['finishedUtc'],boundary=j['boundary'],passed=j['passed'],samples=j['samples'],checkpointTicks=j['checkpointTicks'],checks=j['checks'],browserErrorCount=len(j['errors']))
 if 'visitor' in j:
  live=j['visitor']['metrics']['live'][-j['samples']:];ids={r['seq'] for r in live}
  fanout=[r for r in j['visitor']['metrics']['fanout'] if r['seq'] in ids]
  row.update(liveOutcomeMs=distribution([r['ms'] for r in live if r['accepted']]),liveRejections=sum(not r['accepted'] for r in live),twoParticipantConfirmationMs=distribution([r['ms'] for r in fanout]),checkpointReceiptMs=distribution([r['ms'] for r in j['visitorHosting']['metrics']['commits']]),unsavedTickHigh=j['visitorHosting']['metrics']['queueHigh'],movementFailures=failures(j['visitor']['metrics']['failures']+j['visitorHosting']['metrics']['failures']),rtc=j['visitor']['rtc'])
 if 'threeParticipants' in j:row['threeParticipantConfirmationMs']=distribution([r['ms'] for r in j['threeParticipants']['fanout']])
 if 'finalMoveToHomeReplicaObservedMs' in j:row['waitAfterTrialForFinalHomeReplicaMs']=round(j['finalMoveToHomeReplicaObservedMs'],2)
 if 'finalInputToHomeReplicaObservedMs' in j:row['finalInputToHomeReplicaObservedMs']=round(j['finalInputToHomeReplicaObservedMs'],2)
 if 'recovery' in j:row['recoveryRollbacks']=j['recovery']['metrics']['rollbacks']
 if 'final' in j:row['fullJourneyDiagnostics']={ship:dict(failures=failures(v['metrics']['failures']),rtc=v.get('rtcDiagnostics',{}),queueHigh=v['metrics']['queueHigh']) for ship,v in j['final'].items()}
 trials.append(row)
out=pathlib.Path(a.output);out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(dict(quantiles='nearest-rank; no timeouts silently excluded',trials=trials),indent=2)+'\n')
print('Wrote sanitized trial summary:',out)
