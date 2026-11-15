#!/usr/bin/env python3
"""Measure project allocation and stop only its bound disposable containers.

No pruning, automatic restart, pier deletion or global Docker operations. A
latched stop requires human review. Configuration and samples stay outside Git.
"""
import argparse
import concurrent.futures
import fcntl
import glob
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import time


def allocated_bytes(roots):
    seen = set()
    totals = {}
    for root in roots:
        root = Path(root)
        total = 0
        pending = [root]
        while pending:
            path = pending.pop()
            try:
                info = path.lstat()
            except FileNotFoundError:
                if path == root:
                    raise
                # Files may be atomically replaced while observing a live tree.
                continue
            inode = (info.st_dev, info.st_ino)
            if inode in seen:
                continue
            seen.add(inode)
            total += info.st_blocks * 512
            # Symlinks are counted, never followed into unrelated data.
            if stat.S_ISDIR(info.st_mode):
                try:
                    pending.extend(path.iterdir())
                except FileNotFoundError:
                    if path == root:
                        raise
        totals[str(root)] = total
    return totals


def validate_config(config):
    assert re.fullmatch(r'project-[a-f0-9]{32}', config['project_id'])
    assert re.fullmatch(r'runner-[a-f0-9]{32}', config['runner_id'])
    assert set(config['members']) == {'dnd-zod', 'dnd-nec', 'dnd-bud'}
    for name, member in config['members'].items():
        assert member['ship'] == '~' + name.removeprefix('dnd-')
        assert re.fullmatch(r'[a-f0-9]{32}', member['runtime_id'])
    assert 0 < config['stop_bytes'] < config['budget_bytes'] <= 40_000_000_000
    assert config['shared_allowance_bytes'] >= 0
    assert all(Path(p).is_absolute() for p in config['roots'])


def select_members(containers, config):
    selected = []
    observed = set()
    prefix = 'org.urbit-runner.project.'
    for container in containers:
        labels = container['Config'].get('Labels') or {}
        if labels.get(prefix + 'project') != config['project_id']:
            raise ValueError('container belongs to another project')
        if labels.get(prefix + 'runner') != config['runner_id']:
            raise ValueError('container belongs to another runner')
        name = labels.get(prefix + 'instance')
        if name is None:  # Namespace anchor: charged, never stopped by the guard.
            continue
        if name not in config['members']:
            raise ValueError('unexpected project member')
        if name in observed:
            raise ValueError('duplicate project member runtime')
        if labels.get(prefix + 'runtime') != config['members'][name]['runtime_id']:
            raise ValueError('project member storage binding changed')
        observed.add(name)
        selected.append(container)
    if observed != set(config['members']):
        raise ValueError('incomplete project runtime observation')
    return selected


def violations(config, sample, previous):
    reasons = []
    if sample['allocated_bytes'] >= config['stop_bytes']:
        reasons.append('project allocation reached the stop threshold')
    if (previous and isinstance(previous.get('event_bytes'), (int, float))
            and sample['timestamp'] >= config['growth_watch_after']):
        seconds = sample['timestamp'] - previous['timestamp']
        if 20 <= seconds <= 180:
            rate = max(0, sample['event_bytes'] - previous['event_bytes']) * 60 / seconds
            sample['event_growth_bytes_per_minute'] = rate
            if rate > config['event_growth_bytes_per_minute']:
                reasons.append('event history is growing abnormally fast')
    return reasons


def atomic_json(path, data):
    path = Path(path)
    temporary = path.with_suffix(path.suffix + '.new')
    with temporary.open('w') as stream:
        json.dump(data, stream, indent=2)
    temporary.chmod(0o600)
    temporary.replace(path)


def inspect_project(config):
    docker = ['docker', '-H', config['docker_socket']]
    ids = subprocess.check_output(docker + [
        'ps', '-aq', '--no-trunc', '--filter',
        'label=org.urbit-runner.project.project=' + config['project_id'],
    ], text=True, timeout=20).split()
    if not ids:
        raise ValueError('no containers for the pinned project')
    containers = json.loads(subprocess.check_output(
        docker + ['inspect', '--size', *ids], timeout=30))
    return docker, containers, select_members(containers, config)


def measure(config, containers):
    roots = list(config['roots'])
    for pattern in config.get('artifact_globs', []):
        roots.extend(glob.glob(pattern))
    for container in containers:
        path = container.get('LogPath')
        if path and Path(path).exists():
            roots.append(path)
    totals = allocated_bytes(roots)
    layers = sum(max(0, c.get('SizeRw', 0)) for c in containers)
    event_paths = []
    for pier in config['piers']:
        event_paths.extend(Path(pier).glob('.urb/log/*/data.mdb'))
        if (Path(pier) / '.urb/log/data.mdb').exists():
            event_paths.append(Path(pier) / '.urb/log/data.mdb')
    return {
        'timestamp': time.time(), 'project_id': config['project_id'],
        'allocated_bytes': sum(totals.values()) + layers + config['shared_allowance_bytes'],
        'event_bytes': sum(allocated_bytes(event_paths).values()),
        'budget_bytes': config['budget_bytes'], 'stop_bytes': config['stop_bytes'],
        'shared_allowance_bytes': config['shared_allowance_bytes'],
        'container_layer_bytes': layers, 'roots': totals,
    }


def stop_selected(docker, selected):
    def stop(container):
        identity = container['Id']
        fresh = json.loads(subprocess.check_output(docker + ['inspect', identity], timeout=20))[0]
        if fresh['Config']['Labels'] != container['Config']['Labels']:
            raise ValueError('runtime binding changed before stop')
        if fresh['State']['Running']:
            # Emergency capacity brake, confined to the verified disposable
            # project; independent of a failed management API. SIGTERM first,
            # with 120 seconds to checkpoint before Docker's bounded stop.
            subprocess.run(docker + ['stop', '--time', '120', identity],
                           check=True, capture_output=True, timeout=145)
        return {'container_id': identity, 'stopped': True}
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        return list(pool.map(stop, selected))


def check(config, enforce):
    path = Path(config['state_file'])
    previous = json.loads(path.read_text()) if path.exists() else None
    docker, containers, selected = inspect_project(config)
    try:
        sample = measure(config, containers)
        sample['reasons'] = violations(config, sample, previous)
    except OSError as error:
        sample = {
            'timestamp': time.time(), 'project_id': config['project_id'],
            'allocated_bytes': None, 'event_bytes': None,
            'budget_bytes': config['budget_bytes'], 'stop_bytes': config['stop_bytes'],
            'reasons': ['storage measurement unavailable: ' + str(error)],
        }
    sample['latched'] = bool(previous and previous.get('latched'))
    if sample['latched']:
        sample['stop_results'] = previous.get('stop_results')
        sample['original_reasons'] = previous.get('original_reasons', previous.get('reasons'))
        if enforce:
            # A partial/failed stop must not turn the durable latch into a
            # reason to skip the remaining ships on the next timer tick.
            sample['stop_results'] = stop_selected(docker, selected)
    elif sample['reasons'] and enforce:
        sample['latched'] = True
        sample['original_reasons'] = sample['reasons']
        atomic_json(path, sample)  # Retain intent before any shutdown request.
        sample['stop_results'] = stop_selected(docker, selected)
    atomic_json(path, sample)
    print(json.dumps({k: sample.get(k) for k in (
        'project_id', 'allocated_bytes', 'event_bytes', 'budget_bytes', 'stop_bytes',
        'event_growth_bytes_per_minute', 'reasons', 'latched')}))
    return 2 if sample['latched'] or sample['reasons'] else 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--config', required=True)
    parser.add_argument('--enforce', action='store_true')
    args = parser.parse_args()
    config = json.loads(Path(args.config).read_text())
    validate_config(config)
    lock_path = Path(config['state_file']).with_suffix('.lock')
    with lock_path.open('a') as lock:
        lock_path.chmod(0o600)
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            return 0  # An earlier check already owns measurement/shutdown.
        return check(config, args.enforce)


if __name__ == '__main__':
    raise SystemExit(main())
