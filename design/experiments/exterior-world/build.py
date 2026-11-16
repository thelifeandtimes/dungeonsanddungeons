"""Compile the exterior demo from the verified art used by the comparison."""
import base64
import importlib.util
import io
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('comparison_build', ROOT.parent / 'lpc-cozyric/build.py')
comparison = importlib.util.module_from_spec(spec)
spec.loader.exec_module(comparison)


def build():
    characters = comparison.compile_lpc()
    kit = comparison.compile_cozyric()
    for i, preset in enumerate(kit['presets'][:3]):
        paths = []
        for suffix, order in [('_back', kit['backOrder']), ('', kit['frontOrder'])]:
            for category in order:
                part = preset['parts'].get(category)
                path = f"{preset['body']}/{category}/{part}{suffix}.png"
                if path in kit['layers']:
                    paths.append(path)
        clips = {}
        for name in ['stand', 'walk', 'run']:
            shape = kit['layers'][paths[0]][name]
            result = Image.new('RGBA', (shape['frames'] * 48, 48 * 8))
            for path in paths:
                png = base64.b64decode(kit['layers'][path][name]['image'].split(',', 1)[1])
                result.alpha_composite(Image.open(io.BytesIO(png)).convert('RGBA'))
            for row in range(8):
                for frame in range(shape['frames']):
                    assert result.crop((frame * 48, row * 48, frame * 48 + 48, row * 48 + 48)).getbbox()
            clips[name] = {**shape, 'image': comparison.png_uri(result)}
        characters.append({'id': f'cozy-{i}', 'provider': 'cozyric', 'name': preset['name'],
                           'anchor': kit['anchor'], 'heightPx': kit['heightPx'], 'clips': clips})
    art = comparison.compile_room()
    keep = ['floor_tile_large', 'wall_broken', 'wall_cracked', 'pillar_decorated',
            'banner_patternA_red', 'barrel_large_decorated', 'chest']
    art['models'] = {k: art['models'][k] for k in keep}
    data = {'characters': characters, **art}
    template = (ROOT / 'exterior.template.html').read_text()
    for token, value in [('__ART_DATA__', json.dumps(data, separators=(',', ':'))),
                         ('__WORLD_SCRIPT__', (ROOT / 'world.mjs').read_text().replace('export ', '')),
                         ('__SCENE_SCRIPT__', (ROOT / 'scene.mjs').read_text())]:
        assert template.count(token) == 1, token
        template = template.replace(token, value)
    (ROOT / 'exterior.html').write_text(template)
    print(f'Built {len(characters)} characters, {len(art["models"])} shared models; {len(template):,} bytes. No world chunks embedded.')


if __name__ == '__main__':
    build()
