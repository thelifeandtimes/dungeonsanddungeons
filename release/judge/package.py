#!/usr/bin/env python3
"""Build self-contained, platform-specific judge downloads from a clean brass pill."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tarfile
import tempfile
import urllib.request
import zipfile

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]


def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def download(spec, cache):
    path = cache / spec['name']
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        temporary = path.with_suffix(path.suffix + '.partial')
        with urllib.request.urlopen(spec['url'], timeout=120) as source, temporary.open('wb') as dest:
            shutil.copyfileobj(source, dest)
        temporary.replace(path)
    if sha(path) != spec['sha256'].removeprefix('sha256:'):
        raise ValueError('Dependency hash mismatch: ' + spec['name'])
    return path


def bundle():
    return {'version': 1, 'appVersion': json.loads((REPO / 'code/version.json').read_text()),
        'code': {str(p.relative_to(REPO / 'code')): p.read_text() for p in sorted((REPO / 'code').rglob('*')) if p.is_file()},
        'assets': {name: base64.b64encode((REPO / 'assets' / name).read_bytes()).decode() for name in ['tiny.png', 'hearth.png']}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pill', type=Path, default=REPO / 'artifacts/dungeons.pill')
    parser.add_argument('--cache', type=Path, default=Path('/tmp/dnd-judge-downloads'))
    parser.add_argument('--output', type=Path, default=REPO / 'artifacts')
    parser.add_argument('--platform', action='append', choices=['linux-x86_64', 'macos-aarch64', 'macos-x86_64'])
    args = parser.parse_args()
    if not args.pill.is_file() or args.pill.stat().st_size < 1_000_000:
        parser.error('Supply a clean +pill/brass %base %grubbery %dungeons pill; see release/judge/README.txt')
    dependencies = json.loads((HERE / 'dependencies.json').read_text())
    three = json.loads((HERE / 'three.json').read_text())
    args.output.mkdir(parents=True, exist_ok=True)
    revision = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=REPO, text=True).strip()
    game = json.dumps(bundle(), separators=(',', ':')).encode()
    for platform in args.platform or list(dependencies['platforms']):
        deps = dependencies['platforms'][platform]
        vere, python = (download(deps[name], args.cache) for name in ('vere', 'python'))
        with tempfile.TemporaryDirectory(prefix='dnd-judge-package-') as temporary:
            root = Path(temporary) / 'DungeonsAndDungeons'
            runtime = root / 'runtime'
            runtime.mkdir(parents=True)
            with tarfile.open(python) as archive:
                archive.extractall(runtime, filter='data')
            with tarfile.open(vere) as archive:
                members = [m for m in archive if m.isfile()]
                if len(members) != 1:
                    raise ValueError('Unexpected Vere archive layout')
                with archive.extractfile(members[0]) as source, (runtime / 'urbit').open('wb') as dest:
                    shutil.copyfileobj(source, dest)
            (runtime / 'urbit').chmod(0o755)
            for name in ['Play.command', 'launcher.py', 'README.txt']:
                shutil.copy2(HERE / name, root / name)
            shutil.copy2(REPO / 'LICENSE', root / 'LICENSE')
            (root / 'Play.command').chmod(0o755)
            shutil.copy2(root / 'Play.command', root / 'play.sh')
            (root / 'helpers').mkdir()
            for name in ['ship.py', 'deploy.py', 'publish.py']:
                shutil.copy2(REPO / 'dev' / name, root / 'helpers' / name)
            (root / 'game.json').write_bytes(game)
            shutil.copyfile(args.pill, root / 'dungeons.pill')
            for name, digest in three.items():
                source = download({'name': 'three/' + name, 'sha256': digest,
                    'url': 'https://cdn.jsdelivr.net/npm/three@0.180.0/' + name}, args.cache)
                dest = root / 'vendor' / name
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(source, dest)
            shutil.copytree(HERE / 'licenses', root / 'licenses')
            shutil.copytree(REPO / 'clients/game/licenses', root / 'licenses/art', dirs_exist_ok=True)
            manifest = {'releaseVersion': 'v0.0.1-rc1', 'appVersion': bundle()['appVersion'], 'sourceRevision': revision,
                'platform': platform, 'vereVersion': dependencies['vereVersion'],
                'frameworkRevision': 'ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b',
                'sha256': {name: sha(root / name) for name in ['dungeons.pill', 'game.json']},
                'dependencies': deps, 'three': three}
            (root / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
            dest = args.output / ('dungeons-and-dungeons-' + platform + '.zip')
            # Dereference the Python archive's internal symlinks for portable ZIP extraction.
            with zipfile.ZipFile(dest, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
                for path in sorted(root.rglob('*')):
                    if path.is_file():
                        archive.write(path, str(path.relative_to(root.parent)))
            print(dest.name, dest.stat().st_size, sha(dest), flush=True)
    pill = args.output / 'dungeons.pill'
    if args.pill.resolve() != pill.resolve():
        shutil.copyfile(args.pill, pill)
    shutil.copyfile(HERE / 'README.txt', args.output / 'README.txt')
    assets = sorted(p for p in args.output.iterdir() if p.is_file() and p.suffix in {'.zip', '.pill', '.png', '.txt'})
    (args.output / 'SHA256SUMS').write_text(''.join(sha(p) + '  ' + p.name + '\n' for p in assets))


if __name__ == '__main__':
    main()
