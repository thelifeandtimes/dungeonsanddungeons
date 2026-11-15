#!/usr/bin/env python3
"""Install the locked framework on an explicitly selected disposable test ship."""
import argparse
import pathlib
import subprocess
import time
from ship import selected
from bootstrap_guard import validate_identity, commit_framework

PIN = 'ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b'
p = argparse.ArgumentParser()
p.add_argument('--config', required=True)
p.add_argument('--ship', required=True)
p.add_argument('--framework', required=True)
kind = p.add_mutually_exclusive_group(required=True)
kind.add_argument('--disposable-fake', action='store_true')
kind.add_argument('--disposable-comet', action='store_true')
a = p.parse_args()
s, cfg = selected(a.config, a.ship)
source = pathlib.Path(a.framework).resolve()
if subprocess.check_output(['git', '-C', str(source), 'rev-parse', 'HEAD'], text=True).strip() != PIN:
    raise ValueError('framework checkout does not match the locked commit')
if subprocess.check_output(['git', '-C', str(source), 'status', '--porcelain']):
    raise ValueError('framework checkout has local changes')
status, identity = s.request('/~/host')
validate_identity(a.ship, status, identity, fake=a.disposable_fake, comet=a.disposable_comet)
# The explicit flag is the caller's attestation of a disposable test pier.
# Runtime identity must match the exact selected configuration key above.
mount = pathlib.Path(cfg['pier']) / 'grubbery'
print('committing framework through a temporary Unix mount', flush=True)
commit_framework(s, source, mount)
print('framework source unmounted', flush=True)
print('installing framework', flush=True)
try:
    print(s.lens(f'[%grubbery ~{a.ship} %grubbery]', 'hood', 'kiln-install'))
except (subprocess.TimeoutExpired, subprocess.CalledProcessError):
    # Initial compilation can outlast the administrative HTTP connection.
    # A lost response is not evidence that installation failed or succeeded.
    print('administrative response ended; checking framework readiness', flush=True)
end = time.monotonic() + 900
while True:
    try:
        status, _ = s.request('/grubbery/ball?list=1', timeout=5)
        if status == 200: break
    except (TimeoutError, OSError): pass
    if time.monotonic() > end: raise TimeoutError('framework did not become ready')
    time.sleep(2)
print('framework explorer ready; run deploy/check to qualify the game paths')
