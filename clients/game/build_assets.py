"""Reproducibly compile verified local art. Network acquisition is separate."""
import base64
import hashlib
import importlib.util
import io
import json
import plistlib
import re
from pathlib import Path
from PIL import Image

ROOT=Path(__file__).resolve().parent
ROWS=[4,3,2,1,0,7,6,5]
CLIPS={'stand':'Idle','walk':'Walk','run':'Run','attack':'Slash','cast':'Cast','shoot':'Shoot','pickup':'Pickup','hurt':'Hurt','death':'Death'}


def png_uri(image):
    out=io.BytesIO();image.save(out,'PNG',optimize=True)
    return uri(out.getvalue(),'image/png')


def uri(data,mime):return f'data:{mime};base64,'+base64.b64encode(data).decode()
def integers(text):return list(map(int,re.findall(r'-?\d+',text)))


def verify(name):
    manifest=json.loads((ROOT/name).read_text())
    for item in manifest['files']:
        data=(ROOT/item['path']).read_bytes()
        assert len(data)==item['bytes'] and hashlib.sha256(data).hexdigest()==item['sha256'],item['path']
    return manifest


def cozyric():
    manifest=verify('cozyric-sources.json');source=ROOT/'source/cozyric'
    metadata=json.loads((source/'data.json').read_text());animations={a['name']:a for a in metadata['animations']}
    layers={}
    for entry in manifest['files']:
        path=ROOT/entry['path']
        if path.suffix!='.png':continue
        original=Image.open(path).convert('RGBA');assert original.size==(288,4992)
        result={}
        for key,name in CLIPS.items():
            animation=animations[name];count=animation['frames'];sheet=Image.new('RGBA',(48*count,384))
            for row,source_row in enumerate(ROWS):
                y=(animation['first_row']+source_row)*48
                sheet.paste(original.crop((0,y,48*count,y+48)),(0,row*48))
            result[key]=png_uri(sheet)
        layers[str(path.relative_to(source/'Layers'))]=result
    presets=[
      {'name':'Wayfarer','body':'Body_B','parts':{'Body':'Body_Brown','Face':'Dot','Hair':'Side_Part_Black','Tops':'Long_Sleeve_Black','Bottoms':'Pants_Brown','Shoes':'Boots_Brown','Back':'Backpack_Brown'}},
      {'name':'Arcanist','body':'Body_A','parts':{'Body':'Body_Fair','Face':'Dot_Smile','Hair':'Long_Black','Outfits':'Wizard_Robe_Navy','Bottoms':'Pants_Black','Shoes':'Boots_Black','Headwear':'Witch_Hat_Navy'}},
      {'name':'Ironbound','body':'Body_B','parts':{'Body':'Body_Tan','Face':'Angry','Hair':'Short_Brown','Tops':'Leather_Armor_Black','Bottoms':'Pants_Black','Shoes':'Boots_Black','Back':'Cape_Black'}},
      {'name':'Ranger','body':'Body_A','parts':{'Body':'Body_Tan','Face':'Dot','Hair':'Braid_Gray','Tops':'Leather_Armor_Olive','Bottoms':'Pants_Brown','Shoes':'Boots_Brown','Headwear':'Hood_Green','Back':'Quiver_Brown'}},
      {'name':'Night watch','body':'Body_B','parts':{'Body':'Body_Brown','Face':'Dot','Hair':'Afro_Black','Tops':'Chainmail_Steel','Bottoms':'Greaves_Dark','Shoes':'Sabatons_Dark','Headwear':'Knight_Helmet_Dark'}},
    ]
    return {'layers':layers,'choices':manifest['choices'],'presets':presets,'backOrder':[x.split(' ')[0] for x in metadata['draw_order_back']],
            'frontOrder':metadata['draw_order_front'],'anchor':[24,42],'heightPx':23,'cell':48,
            'clips':{key:{'frames':animations[value]['frames'],'fps':animations[value]['fps'],'loop':animations[value]['loop']} for key,value in CLIPS.items()}}


def duelyst():
    manifest=verify('duelyst-sources.json');result={}
    for role,name in manifest['sheets'].items():
        original=Image.open(ROOT/f'source/duelyst/{name}.png').convert('RGBA')
        metadata=plistlib.loads((ROOT/f'source/duelyst/{name}.plist').read_bytes())
        cells=[];clips={};idle_bounds=[]
        sizes={tuple(integers(f['sourceSize'])) for key,f in metadata['frames'].items() if any('_'+clip+'_' in key for clip in ['idle','run','attack','death'])};assert len(sizes)==1
        width,height=sizes.pop();assert width==height
        for clip in ['idle','run','attack','death']:
            keys=sorted(key for key in metadata['frames'] if '_'+clip+'_' in key)
            if not keys:continue
            clips[clip]={'start':len(cells),'count':len(keys),'fps':10 if clip=='death' else 12}
            for key in keys:
                frame=metadata['frames'][key];assert not frame['rotated'] and integers(frame['offset'])==[0,0]
                x,y,w,h=integers(frame['frame']);assert (w,h)==(width,height)
                cell=original.crop((x,y,x+w,y+h));cells.append(cell)
                if clip=='idle' and cell.getbbox():idle_bounds.append(cell.getbbox())
        assert all(key in clips for key in ['idle','run','attack'])
        sheet=Image.new('RGBA',(8*width,((len(cells)+7)//8)*height))
        for i,cell in enumerate(cells):sheet.paste(cell,((i%8)*width,(i//8)*height))
        bottom=max(b[3] for b in idle_bounds);top=min(b[1] for b in idle_bounds)
        result[role]={'source':name,'image':png_uri(sheet),'cell':width,'columns':8,'anchor':[width/2,bottom],
                      'heightPx':bottom-top,'directions':'horizontal-mirror','clips':clips}
    return result


def environment():
    path=ROOT.parent.parent/'design/experiments/lpc-cozyric/build.py'
    spec=importlib.util.spec_from_file_location('room_build',path);module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    room=module.compile_room();models={key:{'gltf':value,'family':'dungeon','texture':'dungeon'} for key,value in room['models'].items()}
    textures={'dungeon':room['kitTexture']}
    manifest=verify('kaykit-outdoor-sources.json');source=ROOT/'source/kaykit-outdoor'
    for key,name in manifest['models'].items():
        path=source/name;gltf=json.loads(path.read_text());texture_keys=[]
        for buffer in gltf.get('buffers',[]):
            if not buffer['uri'].startswith('data:'):buffer['uri']=uri((path.parent/buffer['uri']).read_bytes(),'application/octet-stream')
        for image in gltf.get('images',[]):
            img=Image.open(path.parent/image['uri']).convert('RGBA');img.thumbnail((256,256),Image.Resampling.NEAREST)
            data=png_uri(img);texture_key='outdoor-'+hashlib.sha256(data.encode()).hexdigest()[:12];textures[texture_key]=data;texture_keys.append(texture_key)
        assert len(texture_keys)==1
        gltf['images']=[];models['kay_'+key]={'gltf':gltf,'family':'outdoor','texture':texture_keys[0]}
    return {'models':models,'kitTextures':textures,'details':room['textures']}


def build():
    art={'cozyric':cozyric(),'monsters':duelyst(),**environment()}
    target=ROOT/'assets';target.mkdir(exist_ok=True)
    text=json.dumps(art,separators=(',',':'));(target/'art.json').write_text(text)
    summary={'schema':1,'bytes':len(text.encode()),'sha256':hashlib.sha256(text.encode()).hexdigest(),
             'characters':'CozyRic Pixel Character Creator 8-Dir','monsterCount':len(art['monsters']),
             'modelCount':len(art['models']),'layerCount':len(art['cozyric']['layers']),
             'groups':['player-cosmetics','monsters','shared-fortress','interiors','outdoor-nature'],
             'notes':'Source digests are verified; images decode lazily. Runtime source bundles are local, not foreign-scry traffic.'}
    (target/'manifest.json').write_text(json.dumps(summary,indent=2)+'\n')
    print(json.dumps(summary,indent=2))


if __name__=='__main__':build()
