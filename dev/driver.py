#!/usr/bin/env python3
"""Real client -> home -> foreign host driver; never emulates peer transport."""
import argparse, concurrent.futures, datetime, hashlib, json, pathlib, statistics, time
from ship import selected

class Player:
    def __init__(self, ship, host):
        self.ship, self.host, self.state = ship, '~'+host.removeprefix('~'), None
    def send(self, command):
        start=time.perf_counter()
        status,body=self.ship.request('/apps/dungeons/command',dict(host=self.host,**command),timeout=25)
        if status not in (200,202):raise RuntimeError(f'command HTTP {status}: {body[:160]!r}')
        deadline=time.monotonic()+35
        while status==202:
            if time.monotonic()>deadline:raise TimeoutError('outcome unresolved after 60 seconds')
            time.sleep(.1)
            self.state=self.ship.json('/apps/dungeons/state',timeout=5)
            if not self.state['pending']:break
        else:self.state=json.loads(body)
        if self.state['pending']:raise RuntimeError('pending returned as completed')
        return self.state,(time.perf_counter()-start)*1000
    def intent(self,op,dir='',**override):
        r=(self.state or {}).get('result') or {}
        cmd=dict(epoch=r.get('epoch',0)+(op=='admit'),seq=1 if op=='admit' else r.get('seq',0)+1,
                 expected=r.get('revision',0),op=op,dir=dir)
        cmd.update(override)
        state,ms=self.send(cmd)
        return state,ms,cmd
    def ready(self):
        held=self.ship.json('/apps/dungeons/state')
        deadline=time.monotonic()+60
        while held['pending']:
            if time.monotonic()>deadline:raise TimeoutError('existing durable intent needs recovery')
            time.sleep(.25);held=self.ship.json('/apps/dungeons/state',timeout=5)
        if (held.get('result') or {}).get('active') and held['host']!=self.host:
            wanted=self.host;self.host=held['host'];self.state=held
            self.intent('sync');self.intent('return');self.host=wanted;self.state=None
        self.intent('sync')
        if self.state['result']['active']:self.intent('return')
        self.intent('admit')
        assert self.state['result']['accepted'],self.state


def summarize(rows):
    values=sorted(r['latencyMs'] for r in rows)
    def p(q):return values[min(len(values)-1,int((len(values)-1)*q))] if values else None
    return dict(samples=len(rows),p50=p(.50),p95=p(.95),p99=p(.99),max=max(values,default=None),
                missed50=sum(v>50 for v in values),missed100=sum(v>100 for v in values),
                corrections=sum(bool(r.get('predictionCorrection')) for r in rows),
                failures=sum(bool(r.get('error')) for r in rows),rejections=sum(r.get('accepted') is False for r in rows),
                queueMax=max((r['timing']['queueDepth'] for r in rows if 'queueDepth' in (r.get('timing') or {})),default=None),
                lateMax=max((r['timing']['lateMs'] for r in rows if 'lateMs' in (r.get('timing') or {})),default=None))


def run(a):
    out=pathlib.Path(a.output)
    if out.exists():raise RuntimeError('refusing to overwrite evidence')
    s,_=selected(a.config,a.home);host,_=selected(a.config,a.host)
    from deploy import find_instance
    code=pathlib.Path(a.code)
    expected_version=json.loads((code/'version.json').read_text())
    for target in (s,host):
        inst=find_instance(target)
        actual=target.json('/grubbery/api/peek'+inst.rsplit('/data/',1)[0]+'/code/version.json')
        if actual!=expected_version:raise RuntimeError(f'deployed app {actual} differs from measurement source {expected_version}')
    window=host.json('/apps/dungeons/cadence',{'windowMs':a.window})
    assert window==a.window,window
    player=Player(s,a.host);player.ready()
    for i in range(a.warmup):player.intent('move','east' if i%2==0 else 'west')
    # Begin all trials at x=1, y=1 regardless of warmup parity.
    player.ready()
    out.parent.mkdir(parents=True,exist_ok=True)
    rows=[];started=time.perf_counter();asset_future=None
    before_assets=s.json('/apps/dungeons/assets')
    source=hashlib.sha256()
    for f in sorted(code.rglob('*')):
        if f.is_file():source.update(str(f.relative_to(code)).encode()+b'\0'+f.read_bytes())
    pool=concurrent.futures.ThreadPoolExecutor(max_workers=1)
    if a.asset:
        def fetch():
            asset_ship,_=selected(a.config,a.home)
            begin=time.perf_counter();status,data=asset_ship.request(f'/apps/dungeons/asset/~{a.host}/{a.asset}',timeout=45)
            return dict(kind='asset',pack=a.asset,status=status,bytes=len(data),sha256=hashlib.sha256(data).hexdigest(),startedMs=(begin-started)*1000,latencyMs=(time.perf_counter()-begin)*1000)
        asset_future=pool.submit(fetch)
    with out.open('w') as f:
        def record(row):f.write(json.dumps(row,separators=(',',':'))+'\n');f.flush()
        record(dict(kind='metadata',timestamp=datetime.datetime.now(datetime.timezone.utc).isoformat(),home=a.home,host=a.host,windowMs=a.window,warmup=a.warmup,asset=a.asset,appVersion=expected_version,sourceSha256=source.hexdigest(),sourceHashDefinition='sorted code-relative path + NUL + bytes; includes generated web client',assetsBefore=before_assets,transport='Grubbery/Ames, real local fakes; client HTTP to home only'))
        for i in range(a.count):
            begin=time.perf_counter()
            row=dict(kind='command',index=i,startedMonotonicNs=time.perf_counter_ns(),elapsedMs=(begin-started)*1000)
            try:
                previous=player.state['result']
                state,ms,cmd=player.intent('move','east' if i%2==0 else 'west')
                r=state['result'];row.update(latencyMs=ms,command=cmd,accepted=r['accepted'],reason=r['reason'],revision=r['revision'],x=r['x'],y=r['y'],transportAck=state['transportAck'],timing=state['timing'],homeStateReads=state.get('homeStateReads'),predictionCorrection=(r['x']!=2-i%2 or r['y']!=1))
                if r['accepted'] and (r['seq']!=cmd['seq'] or r['revision']!=previous['revision']+1):
                    raise RuntimeError('Accepted receipt did not advance exactly this command once')
            except Exception as e:
                row.update(latencyMs=(time.perf_counter()-begin)*1000,error=str(e))
                # An unresolved intent must be reconciled, never replaced by a new id.
                record(row);rows.append(row);break
            record(row);rows.append(row)
            if (i+1)%100==0:print(json.dumps(summarize(rows)),flush=True)
        if asset_future:record(asset_future.result())
        record(dict(kind='assetsAfter',metrics=s.json('/apps/dungeons/assets')))
        record(dict(kind='summary',**summarize(rows),durationMs=(time.perf_counter()-started)*1000))
    pool.shutdown()
    if not any(r.get('error') for r in rows):player.intent('return')
    print(json.dumps(summarize(rows),indent=2))
    if len(rows)!=a.count or any(r.get('error') or not r.get('accepted') or r.get('predictionCorrection') for r in rows):raise SystemExit('trial failed; retained all attempts')

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--config',required=True);p.add_argument('--home',required=True);p.add_argument('--host',required=True);p.add_argument('--count',type=int,default=1000);p.add_argument('--warmup',type=int,default=20);p.add_argument('--window',type=int,choices=[0,8,16,33,50,250,500,1000,2000],default=0);p.add_argument('--asset',choices=['tiny','64k','256k','1m']);p.add_argument('--output',required=True)
    p.add_argument('--code',default='code',help='Immutable source snapshot matching both deployed app versions')
    run(p.parse_args())
