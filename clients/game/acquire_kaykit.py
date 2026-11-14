"""Fetch selected outdoor KayKit art and its relative dependencies at one pin."""
import hashlib
import json
import posixpath
from pathlib import Path
import urllib.request

ROOT=Path(__file__).resolve().parent
REVISION='84fa4e91af6a88989be7c99e0891cede11f2ca38'
BASE=f'https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0/{REVISION}/'
PREFIX='addons/kaykit_medieval_hexagon_pack/Assets/gltf/'
MODELS={
 'tree_a':'decoration/nature/tree_single_A.gltf','tree_b':'decoration/nature/tree_single_B.gltf',
 'tree_cut':'decoration/nature/tree_single_A_cut.gltf','rock_a':'decoration/nature/rock_single_A.gltf',
 'rock_b':'decoration/nature/rock_single_C.gltf','mountain':'decoration/nature/mountain_A.gltf',
 'reeds':'decoration/nature/waterplant_A.gltf','lily':'decoration/nature/waterlily_A.gltf',
 'castle':'buildings/blue/building_castle_blue.gltf','well':'buildings/blue/building_well_blue.gltf',
 'blacksmith':'buildings/blue/building_blacksmith_blue.gltf',
}


def acquire():
    files={};folder=ROOT/'source/kaykit-outdoor'
    def fetch(path):
        path=posixpath.normpath(path)
        assert not path.startswith('../') and '://' not in path
        dest=folder/path
        if not dest.exists():
            dest.parent.mkdir(parents=True,exist_ok=True)
            request=urllib.request.Request(BASE+path,headers={'User-Agent':'DungeonsClientAssetImport'})
            dest.write_bytes(urllib.request.urlopen(request).read())
        data=dest.read_bytes();files[path]={'path':str(dest.relative_to(ROOT)),'url':BASE+path,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()};return data
    for path in MODELS.values():
        source=PREFIX+path;gltf=json.loads(fetch(source))
        for record in gltf.get('buffers',[])+gltf.get('images',[]):
            if 'uri' in record and not record['uri'].startswith('data:'):fetch(posixpath.join(posixpath.dirname(source),record['uri']))
    fetch('LICENSE.txt')
    (ROOT/'kaykit-outdoor-sources.json').write_text(json.dumps({'revision':REVISION,'models':{key:PREFIX+value for key,value in MODELS.items()},'files':list(files.values())},indent=2)+'\n')
    print('Imported',len(MODELS),'KayKit outdoor models and',len(files),'source/dependency files.')


if __name__=='__main__':acquire()
