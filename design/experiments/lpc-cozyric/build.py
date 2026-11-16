"""Build the comparison and room from verified local artwork; no network requests."""
import base64
import hashlib
import io
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
LPC = ROOT.parent / "eight-directions"
ROWS = [0, 7, 6, 5, 4, 3, 2, 1]  # N NE E SE S SW W NW
COZY_ROWS = [4, 3, 2, 1, 0, 7, 6, 5]


def png_uri(image):
    buffer = io.BytesIO()
    image.save(buffer, "PNG", optimize=True)
    return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode()


def compile_lpc():
    manifest = json.loads((LPC / "sources.json").read_text())
    expected = {item["path"]: item["sha256"] for item in manifest["files"]}
    characters = []
    for body in ["male", "female"]:
        sheets = {}
        for clip, filename in {
            "walk": f"LPC_{body}_diagonal_walkcycle.png",
            "run": f"LPC-{body}-runcycle.png",
        }.items():
            path = LPC / "source" / filename
            assert hashlib.sha256(path.read_bytes()).hexdigest() == expected[f"source/{filename}"]
            sheets[clip] = Image.open(path).convert("RGBA")
            assert sheets[clip].size == ((576 if clip == "walk" else 512), 512)
        clips = {}
        for clip in ["stand", "walk", "run"]:
            count = 1 if clip == "stand" else 8
            image = Image.new("RGBA", (64 * count, 512))
            source = sheets["run" if clip == "run" else "walk"]
            for row, source_row in enumerate(ROWS):
                for frame in range(count):
                    column = frame + 1 if clip == "walk" else frame
                    cell = source.crop((column * 64, source_row * 64, column * 64 + 64, source_row * 64 + 64))
                    assert cell.getbbox(), (body, clip, row, frame)
                    image.paste(cell, (frame * 64, row * 64))
            clips[clip] = {"image": png_uri(image), "frames": count, "cell": [64, 64]}
        standing = sheets["walk"].crop((0, 4 * 64, 64, 5 * 64))
        bounds = standing.getbbox()
        characters.append({"id": f"lpc-{body}", "provider": "lpc", "name": f"{body.title()} body base",
                           "anchor": [32, 60], "heightPx": bounds[3] - bounds[1], "clips": clips})
    return characters


def compile_cozyric():
    manifest = json.loads((ROOT / "cozyric-sources.json").read_text())
    for item in manifest["files"]:
        content = (ROOT / item["path"]).read_bytes()
        assert len(content) == item["bytes"] and hashlib.sha256(content).hexdigest() == item["sha256"]
    source = ROOT / "source/cozyric"
    metadata = json.loads((source / "data.json").read_text())
    assert metadata["frame_size"] == [48, 48] and metadata["pivot"] == [24, 40]
    assert metadata["directions"] == ["Down", "DownRight", "Right", "UpRight", "Up", "UpLeft", "Left", "DownLeft"]
    animations = {entry["name"]: entry for entry in metadata["animations"]}
    layers = {}
    for entry in manifest["files"]:
        path = ROOT / entry["path"]
        if path.suffix != ".png":
            continue
        image = Image.open(path).convert("RGBA")
        assert image.size == (288, 4992), path
        clips = {}
        for clip, name in [("stand", "Idle"), ("walk", "Walk"), ("run", "Run")]:
            animation = animations[name]
            count = 1 if clip == "stand" else animation["frames"]
            sheet = Image.new("RGBA", (48 * count, 48 * 8))
            for row, source_row in enumerate(COZY_ROWS):
                y = (animation["first_row"] + source_row) * 48
                sheet.paste(image.crop((0, y, 48 * count, y + 48)), (0, row * 48))
            clips[clip] = {"image": png_uri(sheet), "frames": count, "cell": [48, 48]}
        layers[str(path.relative_to(source / "Layers"))] = clips
    presets = [
        {"name": "Foundry worker", "body": "Body_B", "parts": {"Body": "Body_Brown", "Face": "Dot", "Hair": "Side_Part_Black", "Tops": "Long_Sleeve_Black", "Bottoms": "Pants_Brown", "Shoes": "Boots_Brown", "Weapon": "Pickaxe_Steel"}},
        {"name": "Archivist", "body": "Body_A", "parts": {"Body": "Body_Fair", "Face": "Dot_Smile", "Hair": "Long_Black", "Tops": "Jacket_Navy", "Bottoms": "Pants_Black", "Shoes": "Boots_Black", "Offhand": "Lantern_Brass"}},
        {"name": "Guard", "body": "Body_B", "parts": {"Body": "Body_Tan", "Face": "Angry", "Hair": "Short_Brown", "Tops": "Leather_Armor_Black", "Bottoms": "Pants_Black", "Shoes": "Boots_Brown", "Back": "Cape_Black", "Offhand": "Kite_Shield_Steel", "Weapon": "Sword_Steel"}},
        {"name": "Slim body base", "body": "Body_A", "parts": {"Body": "Body_Fair", "Face": "Dot"}},
        {"name": "Broad body base", "body": "Body_B", "parts": {"Body": "Body_Fair", "Face": "Dot"}},
    ]
    return {"layers": layers, "choices": manifest["choices"], "presets": presets,
            "backOrder": [x.split(" ")[0] for x in metadata["draw_order_back"]],
            "frontOrder": metadata["draw_order_front"],
            "sourcePivot": metadata["pivot"], "anchor": [24, 42], "heightPx": 23}


def compile_room():
    old = ROOT.parent / "open-hd2d"
    manifest = json.loads((old / "sources.json").read_text())
    for item in manifest["files"]:
        data = (old / item["path"]).read_bytes()
        assert len(data) == item["bytes"] and hashlib.sha256(data).hexdigest() == item["sha256"]
    html = (old / "gallery.html").read_text()
    bundle = json.loads(html.split("const A=", 1)[1].split(";\nconst root=", 1)[0])
    del bundle["characters"]
    return bundle


def build():
    characters = compile_lpc()
    cozy = compile_cozyric()
    bundle = {"directions": ["N", "NE", "E", "SE", "S", "SW", "W", "NW"], "characters": characters, "cozyric": cozy}
    template = (ROOT / "comparison.template.html").read_text()
    assert template.count("__COMPARISON_DATA__") == 1
    html = template.replace("__COMPARISON_DATA__", json.dumps(bundle, separators=(",", ":")))
    html = html.replace("__COMPARISON_SCRIPT__", (ROOT / "comparison.mjs").read_text())
    html = html.replace("__ROOM_DATA__", json.dumps(compile_room(), separators=(",", ":")))
    html = html.replace("__ROOM_SCRIPT__", (ROOT / "room.mjs").read_text())
    (ROOT / "comparison.html").write_text(html)
    print(f"Built {len(characters)} LPC bases, {len(cozy['layers'])} CozyRic layers and shared room; {len(html):,} bytes.")


if __name__ == "__main__":
    build()
