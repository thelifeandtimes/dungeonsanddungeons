"""Embed the pinned, credited LPC layers. Python standard library only."""
import base64
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sources = json.loads((ROOT / "lpc/sources.json").read_text())
assets = {}
credits = []
for asset in sources["assets"]:
    data = (ROOT / "lpc" / asset["file"]).read_bytes()
    if hashlib.sha256(data).hexdigest() != asset["sha256"]:
        raise ValueError(f"Source digest changed: {asset['file']}")
    assets[asset["name"]] = "data:image/png;base64," + base64.b64encode(data).decode()
    credits.append(f"{asset['filename']}: {asset['authors'].strip()} ({asset['selectedLicense']}). Original sources: {asset['urls'].strip()}")
template = (ROOT / "study.template.html").read_text()
assert template.count("__LPC_ASSETS__") == 1
assert template.count("__LPC_CREDITS__") == 1
html = template.replace("__LPC_ASSETS__", json.dumps(assets)).replace(
    "__LPC_CREDITS__", json.dumps("; ".join(credits))
)
html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>Interior rendering study</title></head><body>' + html + '</body></html>\n'
(ROOT / "study.html").write_text(html)
(ROOT / "CREDITS.md").write_text(
    "# Interior study art credits\n\n"
    "LPC character layers are pinned to commit `" + sources["upstreamCommit"] + "`. "
    "Source PNGs are unmodified; the example composites layers, selects frames and tints the shirt. "
    "Authorship, original work URLs, upstream notes and SHA-256 digests are retained in [sources.json](lpc/sources.json).\n\n"
    "The first five layers use [OGA-BY 3.0](lpc/OGA-BY-3.0.txt); the hair uses [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).\n\n"
    + "\n\n".join("- " + credit for credit in credits) + "\n\n"
    "Room geometry and textures are original procedural study fixtures. "
    "Three.js 0.180.0 and PixiJS 8.13.2 use the MIT license; their source libraries load from jsDelivr.\n"
)
print(f"Built study.html ({len(html.encode()):,} bytes); six source digests verified.")
