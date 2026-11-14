#!/usr/bin/env python3
"""Build an offline, portable viewer from locally verified LPC assets."""
from pathlib import Path
import base64
import hashlib
import json
from PIL import Image

ROOT = Path(__file__).resolve().parent
manifest = json.loads((ROOT / "sources.json").read_text())
for entry in manifest["files"]:
    data = (ROOT / entry["path"]).read_bytes()
    assert len(data) == entry["bytes"]
    assert hashlib.sha256(data).hexdigest() == entry["sha256"], entry["path"]
by_path = {v["path"]: v for v in manifest["files"]}
catalog = []
for asset in manifest["assets"]:
    item = {**asset, "clips": {}}
    for clip, path in asset["clips"].items():
        image = Image.open(ROOT / path)
        assert image.size == ((3 if clip == "idle" else 8) * 64, 256), path
        item["clips"][clip] = "data:image/png;base64," + base64.b64encode((ROOT / path).read_bytes()).decode()
    item["source"] = by_path[asset["clips"]["idle"]]["url"]
    catalog.append(item)
(ROOT / "catalog.json").write_text(json.dumps(catalog, separators=(",", ":")) + "\n")
core = (ROOT / "contract.mjs").read_text()
component = (ROOT / "viewer.mjs").read_text()
component = component[component.index("\n") + 1:]  # remove the single local import for the portable build
template = (ROOT / "viewer.template.html").read_text()
html = template.replace("__CORE__", core).replace("__COMPONENT__", component).replace("__CATALOG__", json.dumps(catalog, separators=(",", ":")))
(ROOT / "viewer.html").write_text(html)
print(f"Verified {len(manifest['files'])} inputs; built {len(catalog)} layer variants; viewer {len(html.encode()):,} bytes.")
