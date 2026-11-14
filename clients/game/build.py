"""Bundle the local client into one portable HTML file; no runtime file server."""
from pathlib import Path
import json,re,hashlib
ROOT=Path(__file__).resolve().parent
modules={};order=[]
def collect(path):
 path=path.resolve()
 if path in modules:return
 source=path.read_text();key=str(path.relative_to(ROOT.parent.parent))
 imports=[]
 def replace(match):
  names,relative=match.groups();dep=(path.parent/relative).resolve();collect(dep);depkey=str(dep.relative_to(ROOT.parent.parent))
  if names.startswith('* as '):return f'const {names[5:]}=Modules[{json.dumps(depkey)}];'
  inner=names[1:-1];inner=re.sub(r'\b(\w+)\s+as\s+(\w+)\b',r'\1:\2',inner)
  return f'const {{{inner}}}=Modules[{json.dumps(depkey)}];'
 source=re.sub(r"import\s+(\*\s+as\s+\w+|\{[^}]*\})\s+from\s+['\"]([^'\"]+)['\"];?",replace,source)
 exports=re.findall(r'export\s+(?:async\s+)?(?:function|class|const|let|var)\s+(\w+)',source)
 source=re.sub(r'\bexport\s+(?=(?:async\s+)?(?:function|class|const|let|var)\b)','',source)
 # The earlier terrain module also exports aliases in one declaration.
 for match in re.finditer(r'export\s*\{([^}]+)\};?',source):
  exports.extend(x.strip() for x in match.group(1).split(','))
 source=re.sub(r'export\s*\{[^}]+\};?','',source)
 modules[path]=f'Modules[{json.dumps(key)}]=(()=>{{\n{source}\nreturn {{{",".join(exports)}}};\n}})();'
 order.append(path)
collect(ROOT/'main.mjs')
art=(ROOT/'assets/art.json').read_text();css=(ROOT/'style.css').read_text();code='const Modules={};\n'+'\n'.join(modules[p] for p in order)
html='''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>Dungeons & Dungeons · The Hearth</title><style>'''+css+'''</style><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/"}}</script></head><body><main id="game"></main><script id="game-art" type="application/json">'''+art.replace('</','<\\/')+'''</script><script type="module">'''+code.replace('</script','<\\/script')+'''</script></body></html>'''
(ROOT/'index.html').write_text(html)
(ROOT/'assets/build.json').write_text(json.dumps({'bytes':len(html.encode()),'sha256':hashlib.sha256(html.encode()).hexdigest(),'modules':len(order),'entry':'index.html'},indent=2)+'\n')
print(f'Built {ROOT / "index.html"}: {len(html.encode()):,} bytes, {len(order)} modules')
