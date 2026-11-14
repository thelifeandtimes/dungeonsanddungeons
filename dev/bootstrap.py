#!/usr/bin/env python3
"""Install the locked framework on an explicitly configured disposable fake."""
import argparse
import pathlib
import shutil
import subprocess
import time
from ship import selected

PIN = 'ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b'
p = argparse.ArgumentParser()
p.add_argument('--config', required=True)
p.add_argument('--ship', required=True)
p.add_argument('--framework', required=True)
p.add_argument('--disposable-fake', action='store_true', required=True)
a = p.parse_args()
s, cfg = selected(a.config, a.ship)
source = pathlib.Path(a.framework).resolve()
assert subprocess.check_output(['git', '-C', str(source), 'rev-parse', 'HEAD'], text=True).strip() == PIN
assert not subprocess.check_output(['git', '-C', str(source), 'status', '--porcelain'])
status, identity = s.request('/~/host')
assert status == 200 and identity.decode() == '~' + a.ship
assert len(a.ship) == 3, 'bootstrap only supports disposable fake galaxies'
# The caller must attest the selected pier is a disposable fake; an identity alone
# cannot distinguish a fake galaxy from a real galaxy.
mount = pathlib.Path(cfg['pier']) / 'grubbery'
if not mount.exists():
    print('creating framework desk', flush=True)
    print(s.lens('+hood/new-desk %grubbery', 'hood'))
    print(s.lens('+hood/mount %grubbery', 'hood'))
end = time.monotonic() + 60
while not (mount / 'sys.kelvin').exists():
    if time.monotonic() > end: raise TimeoutError('desk mount')
    time.sleep(1)
shutil.copytree(source / 'desk', mount, dirs_exist_ok=True)
print('committing framework', flush=True)
print(s.lens('[%grubbery %.n]', 'hood', 'kiln-commit'))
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
        status, _ = s.request('/grubbery/ball/?list=1', timeout=5)
        if status == 200: break
    except (TimeoutError, OSError): pass
    if time.monotonic() > end: raise TimeoutError('framework did not become ready')
    time.sleep(2)
print('framework explorer ready; run deploy/check to qualify the game paths')
