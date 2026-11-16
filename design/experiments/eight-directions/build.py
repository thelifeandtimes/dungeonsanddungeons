"""Embed the original LPC walk/run sheets in a portable angle comparison."""
from pathlib import Path
import base64
import json

ROOT = Path(__file__).resolve().parent
SHEETS = {"walk": "LPC_male_diagonal_walkcycle.png", "run": "LPC-male-runcycle.png"}
data = {clip: "data:image/png;base64," + base64.b64encode((ROOT / "source" / filename).read_bytes()).decode()
        for clip, filename in SHEETS.items()}
source = (ROOT / "angle-study.template.html").read_text()
(ROOT / "angle-study.html").write_text(source.replace("__SPRITE_DATA__", json.dumps(data)))
print("Built angle-study.html")
