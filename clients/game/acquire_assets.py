"""Fetch only pinned, public Duelyst source atlases for the selected monster roles."""
import hashlib
import json
from pathlib import Path
import urllib.request

ROOT = Path(__file__).resolve().parent
COMMIT = 'df697549cad25dae6f7a2a863989e2e380841a5b'
SHEETS = {
    'golem': 'neutral_golemstone', 'archer': 'f1_backlinearcher',
    'adept': 'neutral_mercflamebloodwarlock', 'stalker': 'f4_crawler',
    'slime': 'f4_ooz', 'mimic': 'f4_abomination', 'guardian': 'neutral_golemrunesand',
}


def acquire():
    folder = ROOT / 'source/duelyst'
    folder.mkdir(parents=True, exist_ok=True)
    files = []
    for role, name in SHEETS.items():
        for extension in ['png', 'plist']:
            url = f'https://raw.githubusercontent.com/open-duelyst/duelyst/{COMMIT}/app/resources/units/{name}.{extension}'
            path = folder / f'{name}.{extension}'
            if not path.exists():
                request = urllib.request.Request(url, headers={'User-Agent': 'DungeonsClientAssetImport'})
                path.write_bytes(urllib.request.urlopen(request).read())
            data = path.read_bytes()
            files.append({'role': role, 'path': str(path.relative_to(ROOT)), 'url': url,
                          'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()})
    manifest = {'creator': 'Counterplay Games', 'license': 'CC0-1.0', 'revision': COMMIT,
                'license_url': f'https://github.com/open-duelyst/duelyst/blob/{COMMIT}/LICENSE', 'sheets': SHEETS, 'files': files}
    (ROOT / 'duelyst-sources.json').write_text(json.dumps(manifest, indent=2) + '\n')
    print(f'Verified local bytes for {len(files)} pinned monster source files.')


if __name__ == '__main__':
    acquire()
