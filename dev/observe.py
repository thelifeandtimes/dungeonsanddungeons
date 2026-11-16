#!/usr/bin/env python3
"""Read-only game/Grubbery queue observations, without cookies or payloads."""
import argparse,concurrent.futures,datetime,json,pathlib
from ship import selected
from deploy import find_instance

def observe(config,name):
    ship,_=selected(config,name);inst=find_instance(ship)
    if not inst:raise RuntimeError('game instance missing')
    procs=ship.json('/grubbery/api/procs'+inst,timeout=10)['procs']
    return dict(ship=name,utc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                appVersion=ship.json('/grubbery/api/peek'+inst.rsplit('/data/',1)[0]+'/code/version.json'),
                state=ship.json('/apps/dungeons/state',timeout=10),
                assets=ship.json('/apps/dungeons/assets',timeout=10),
                frameworkQueue=ship.json('/grubbery/api/queue',timeout=10),
                fibers=[dict(path=p['where'].removeprefix(inst+'/'),crashed=p['crashed'],
                             skipped=p['skip'],next=p['next'],kinds=p['skipped']) for p in procs])

def fleet(config,names):
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(names)) as pool:
        return list(pool.map(lambda name:observe(config,name),names))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--config',required=True)
    p.add_argument('--ships',nargs='+',default=['zod','nec','bud']);p.add_argument('--output',required=True)
    a=p.parse_args();out=pathlib.Path(a.output)
    if out.exists():raise RuntimeError('refusing to overwrite evidence')
    out.write_text(json.dumps(fleet(a.config,a.ships),indent=2)+'\n')
