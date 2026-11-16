#!/usr/bin/env python3
"""Compose two selected client clips into a small immutable network atlas.

Requires Pillow 13.0.0. Source/layer selection and licensing remain owned by the
imported client asset pipeline. This script changes no collision or game rules.
"""
import base64, hashlib, io, json, pathlib
from PIL import Image
ROOT=pathlib.Path(__file__).resolve().parents[1]
source=ROOT/'clients/game/assets/art.json'
art=json.loads(source.read_text())['cozyric'];look=art['presets'][0]
atlas=Image.new('RGBA',(288,768))
for clip,y in [('stand',0),('walk',384)]:
    image=Image.new('RGBA',(48*art['clips'][clip]['frames'],384))
    for kind,back in [(k,True) for k in art['backOrder']]+[(k,False) for k in art['frontOrder']]:
        value=look['parts'].get(kind)
        if not value:continue
        data=art['layers'].get(f"{look['body']}/{kind}/{value}{'_back' if back else ''}.png",{}).get(clip)
        if data:image.alpha_composite(Image.open(io.BytesIO(base64.b64decode(data.split(',',1)[1]))).convert('RGBA'))
    atlas.paste(image,(0,y))
out=ROOT/'assets/hearth.png';atlas.save(out,optimize=False,compress_level=9)
metadata={'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'bytes':out.stat().st_size,'width':288,'height':768,'cell':48,'anchor':[24,42],'heightPx':23,'preset':look['name'],'clips':{clip:{**art['clips'][clip],'y':y} for clip,y in [('stand',0),('walk',384)]},'license':'../clients/game/licenses/cozyric-original-notice.txt','builder':'Pillow 13.0.0'}
(ROOT/'assets/hearth.json').write_text(json.dumps(metadata,indent=2)+'\n')
print(json.dumps({k:metadata[k] for k in ['bytes','sha256','width','height']}))
