#!/usr/bin/env python3
"""Upload local source art, request Gall publication, and verify from another ship."""
import argparse,pathlib,hashlib,json
from ship import selected
from deploy import find_instance

def upload(s,folder,path):
    data=path.read_bytes();boundary='dnd-asset-boundary-104'
    body=(f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{path.name}"\r\nContent-Type: image/png\r\n\r\n'.encode()+data+f'\r\n--{boundary}--\r\n'.encode())
    status,reply=s.request('/grubbery/ball'+folder,body,'multipart/form-data; boundary='+boundary)
    if status not in (200,303):raise RuntimeError(f'upload {path}: {status} {reply[:200]!r}')

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--config',required=True);p.add_argument('--ship',required=True);p.add_argument('--reader');a=p.parse_args()
    s,_=selected(a.config,a.ship);inst=find_instance(s)
    if not inst:raise RuntimeError('No game instance')
    for f in pathlib.Path('assets').glob('*.png'):
        expected=f.read_bytes();status,body=s.request('/grubbery/api/peek'+inst+'/sources/'+f.name)
        if status==200:
            if body!=expected:raise RuntimeError('Refusing to replace immutable published source: '+f.name)
        else:upload(s,inst+'/sources',f)
        print('source',f.name,hashlib.sha256(expected).hexdigest(),flush=True)
    print(s.request('/apps/dungeons/publish',{})[0],flush=True)
    if a.reader:
        reader,_=selected(a.config,a.reader)
        for name,spec in json.loads(pathlib.Path('assets/manifest.json').read_text())['packs'].items():
            status,data=reader.request('/apps/dungeons/asset/~'+a.ship+'/'+name,timeout=45)
            assert status==200,(name,status,data[:100])
            assert data==pathlib.Path('assets/'+name+'.png').read_bytes(),name
            print('remote-scry equality',name,len(data),hashlib.sha256(data).hexdigest(),flush=True)
        print(json.dumps(reader.json('/apps/dungeons/assets'),indent=2))
