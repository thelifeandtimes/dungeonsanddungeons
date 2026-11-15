#!/usr/bin/env python3
"""Private Lens stdin adapter bound to one disposable Omabit project member."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
from storage_guard import validate_config, inspect_project


def loopback_port(ports):
    candidates = [int(words[0]) for line in ports.splitlines()
                  if (words := line.split()) and words[-1] == 'loopback']
    if len(candidates) != 1 or not 1024 <= candidates[0] <= 65535:
        raise ValueError('expected exactly one private Lens listener')
    return candidates[0]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--config', required=True)
    parser.add_argument('--member', choices=['dnd-zod', 'dnd-nec', 'dnd-bud'], required=True)
    args = parser.parse_args()
    config = json.loads(Path(args.config).read_text())
    validate_config(config)
    docker, _, members = inspect_project(config)
    member = next(c for c in members if c['Config']['Labels'][
        'org.urbit-runner.project.instance'] == args.member)
    if not member['State']['Running']:
        raise RuntimeError('selected disposable ship is stopped')
    expected_ship = config['members'][args.member]['ship']
    ports = subprocess.check_output(docker + ['exec', member['Id'], 'cat',
        '/urbit/' + expected_ship.removeprefix('~') + '/.http.ports'], text=True, timeout=20)
    port = loopback_port(ports)
    payload = sys.stdin.buffer.read(1024 * 1024 + 1)
    if len(payload) > 1024 * 1024:
        raise ValueError('administrative expression exceeds 1 MiB')
    json.loads(payload)
    command = docker + ['exec', '-i', member['Id'], 'curl', '-sfS',
        '--max-time', '115', '-H', 'Content-Type: application/json',
        '--data-binary', '@-', f'http://127.0.0.1:{port}/']
    identity = subprocess.run(command, input=b'{"source":{"dojo":"our"},"sink":{"stdout":null}}',
        stdout=subprocess.PIPE, check=True, timeout=120)
    actual_ship = json.loads(identity.stdout)
    if not isinstance(actual_ship, str) or actual_ship.strip() != expected_ship:
        raise ValueError('private Lens identity differs from the selected fake')
    result = subprocess.run(command,
        input=payload, stdout=subprocess.PIPE, check=True, timeout=120)
    sys.stdout.buffer.write(result.stdout)


if __name__ == '__main__':
    main()
