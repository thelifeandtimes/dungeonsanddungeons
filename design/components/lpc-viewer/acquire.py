#!/usr/bin/env python3
"""Acquire a small, pinned LPC Revised subset and preserve its provenance."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen
import hashlib
import json

ROOT = Path(__file__).resolve().parent
PIN = "f07f7f5892e67c932c68f70bb04472f2c64e46bc"
BASE = f"https://raw.githubusercontent.com/ElizaWy/LPC/{PIN}/"
CLIPS = {"idle": "Idle", "walk": "Walk", "run": "Run"}
entries = []
jobs = []


def add(rig, slot, key, label, upstream, authors):
    asset_id = f"{rig}/{slot}/{key}"
    entry = dict(id=asset_id, rig=rig, slot=slot, key=key, label=label,
                 authors=authors, license="OGA-BY-3.0", clips={})
    for clip, name in CLIPS.items():
        local = f"assets/{asset_id}/{clip}.png"
        source = upstream + f"/{name}.png"
        entry["clips"][clip] = local
        jobs.append((local, source))
    entries.append(entry)


for rig, word, number in [("feminine", "Feminine", "01"), ("masculine", "Masculine", "02")]:
    for skin in ["Peach", "Bronze", "Coffee"]:
        add(rig, "body", skin.lower(), skin,
            f"Characters/Body/Body {number} - {word}, Thin/{skin}",
            ["Stephen Challener (Redshrike)", "Eliza Wyatt (DeathsDarling)", "Durrani", "BenCreating"])
        add(rig, "head", skin.lower(), skin,
            f"Characters/Head/Head {number} - {word}/{skin}",
            ["Stephen Challener (Redshrike)", "Eliza Wyatt (DeathsDarling)"])
    clothing = f"Characters/Clothing/{word}, Thin"
    for key, label, style, color in [
        ("navy", "Navy buttoned shirt", "Shirt 07 - Buttoned Longsleeve Shirt", "Navy"),
        ("linen", "Linen shirt", "Shirt 01 - Longsleeve Shirt", "Linen"),
        ("wine", "Wine buttoned shirt", "Shirt 07 - Buttoned Longsleeve Shirt", "Wine"),
        ("forest", "Forest shirt", "Shirt 01 - Longsleeve Shirt", "Forest")]:
        add(rig, "torso", key, label, f"{clothing}/Torso/{style}/{color}", ["Eliza Wyatt (DeathsDarling)"])
    for key, color in [("charcoal", "Charcoal"), ("brown", "Brown")]:
        add(rig, "legs", key, color + " trousers", f"{clothing}/Legs/Pants 03 - Pants/{color}", ["Eliza Wyatt (DeathsDarling)"])
        add(rig, "feet", key, color + " boots", f"{clothing}/Feet/Shoes 02 - Boots/{color}", ["Eliza Wyatt (DeathsDarling)"])
    for key, color in [("coffee", "Coffee"), ("gray", "Gray")]:
        add(rig, "outer", key, color + " cardigan", f"{clothing}/Torso 2/Sweater 01 - Cardigan/{color}", ["Eliza Wyatt (DeathsDarling)"])
for key, label, folder in [("parted", "Parted", "Short 02 - Parted"),
                           ("bun", "Bangs and bun", "Medium 04 - Bangs & Bun"),
                           ("locks", "Dreadlocks", "Medium 06 - Dreadlocks")]:
    for color in ["Brown", "Black"]:
        authors = ["Eliza Wyatt (DeathsDarling)"] + ([] if key == "parted" else ["BlueCarrot16"])
        add("any", "hair", key + "-" + color.lower(), label + " · " + color.lower(),
            f"Characters/Hair/{folder}/{color}", authors)
for source, name in [("Credits.txt", "project"), ("Characters/Credits.txt", "characters"),
                     ("Characters/Clothing/Credits.txt", "clothing"), ("Characters/Hair/Credits.txt", "hair")]:
    jobs.append((f"credits/{name}.txt", source))


def download(job):
    local, source = job
    target = ROOT / local
    target.parent.mkdir(parents=True, exist_ok=True)
    url = BASE + quote(source)
    data = urlopen(url, timeout=40).read()
    target.write_bytes(data)
    return dict(path=local, upstream=source, url=url, bytes=len(data), sha256=hashlib.sha256(data).hexdigest())


if __name__ == "__main__":
    with ThreadPoolExecutor(max_workers=6) as pool:
        files = list(pool.map(download, jobs))
    (ROOT / "sources.json").write_text(json.dumps(dict(repository="https://github.com/ElizaWy/LPC",
        revision=PIN, assets=entries, files=files), indent=2) + "\n")
    print(f"Acquired {len(entries)} layer variants, {len(files)} files; {sum(x['bytes'] for x in files):,} bytes.")
