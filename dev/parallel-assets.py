#!/usr/bin/env python3
"""Read two real immutable packs concurrently and verify bodies and namespace traces."""
import argparse, concurrent.futures, hashlib, json, pathlib, threading, time
from ship import selected

p = argparse.ArgumentParser()
p.add_argument('--config', required=True)
p.add_argument('--home', required=True)
p.add_argument('--publisher', required=True)
p.add_argument('--output', required=True)
a = p.parse_args()
s, _ = selected(a.config, a.home)
manifest = json.loads(pathlib.Path('assets/manifest.json').read_text())
before = s.json('/apps/dungeons/assets')
assert before['active'] == 0, 'Run only on an idle home ship'
gate = threading.Barrier(2)
start = time.monotonic()

def fetch(pack):
    client, _ = selected(a.config, a.home)
    gate.wait(timeout=10)
    began = time.monotonic()
    status, body = client.request('/apps/dungeons/asset/~' + a.publisher + '/' + pack, timeout=45)
    spec = manifest['packs'][pack]
    return {'pack': pack, 'startedMs': (began-start)*1000,
            'elapsedMs': (time.monotonic()-began)*1000, 'status': status,
            'bytes': len(body), 'sha256': hashlib.sha256(body).hexdigest(),
            'exactLocalBytes': body == pathlib.Path('assets/'+pack+'.png').read_bytes(),
            'expectedPath': spec['path']}

observed = []
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
    pending = [pool.submit(fetch, pack) for pack in ('64k', '256k')]
    while not all(f.done() for f in pending):
        observed.append(s.json('/apps/dungeons/assets')['active'])
        time.sleep(.1)
    reads = [f.result() for f in pending]
after = s.json('/apps/dungeons/assets')
checks = {
    'bothExact': all(r['status'] == 200 and r['exactLocalBytes'] and
                     r['sha256'] == manifest['packs'][r['pack']]['sha256'] for r in reads),
    'twoNewRemoteReads': after['remoteReads'] - before['remoteReads'] == 2,
    'observedTwoBoundedWorkers': max(observed, default=0) == 2 and after['active'] == 0,
    'immutableRemoteScryTraces': all(any(t['ship'] == '~'+a.publisher and
         t['path'] == r['expectedPath'] and t['transport'] == 'remote-scry' and
         t['status'] == 'ready' and t['bytes'] == r['bytes'] for t in after['trace']) for r in reads),
}
result = {'home': '~'+a.home, 'publisher': '~'+a.publisher,
          'reads': reads, 'checks': checks, 'observedActive': observed, 'before': before, 'after': after}
pathlib.Path(a.output).write_text(json.dumps(result, indent=2)+'\n')
assert all(checks.values()), checks
print(json.dumps({'reads': reads, 'checks': checks}, indent=2))
