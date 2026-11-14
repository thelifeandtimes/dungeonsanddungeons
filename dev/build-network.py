#!/usr/bin/env python3
"""Bundle the network mode; all imports are repository-owned JS modules."""
from pathlib import Path
import re,json
ROOT=Path(__file__).resolve().parents[1]
modules={};order=[]
def collect(path):
    path=path.resolve()
    if path in modules:return
    source=path.read_text();key=str(path.relative_to(ROOT))
    def replace(match):
        names,relative=match.groups();dep=(path.parent/relative).resolve();collect(dep);depkey=str(dep.relative_to(ROOT))
        if names.startswith('* as '):return f'const {names[5:]}=Modules[{json.dumps(depkey)}];'
        inner=re.sub(r'\b(\w+)\s+as\s+(\w+)\b',r'\1:\2',names[1:-1])
        return f'const {{{inner}}}=Modules[{json.dumps(depkey)}];'
    source=re.sub(r"import\s+(\*\s+as\s+\w+|\{[^}]*\})\s+from\s+['\"]([^'\"]+)['\"];?",replace,source)
    exports=re.findall(r'export\s+(?:async\s+)?(?:function|class|const|let|var)\s+(\w+)',source)
    source=re.sub(r'\bexport\s+(?=(?:async\s+)?(?:function|class|const|let|var)\b)','',source)
    modules[path]=f'Modules[{json.dumps(key)}]=(()=>{{\n{source}\nreturn {{{",".join(exports)}}};\n}})();';order.append(path)
collect(ROOT/'clients/network/boot.mjs')
code='const Modules={};\n'+'\n'.join(modules[p] for p in order)
html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The Hearth · network exploration</title><body style="margin:0"><main id="game"></main><script type="module">'+code.replace('</script','<\\/script')+'</script></body></html>\n'
(ROOT/'code/nex/dungeons/network.html').write_text(html)
print('Built network client:',len(html.encode()),'bytes;',len(order),'modules')
