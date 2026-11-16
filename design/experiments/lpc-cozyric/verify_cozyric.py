"""Check layer order against independent vendor-supplied finished characters."""
import io
import json
from pathlib import Path
import sys
import zipfile
from PIL import Image, ImageChops

with zipfile.ZipFile(Path(sys.argv[1])) as archive:
    prefix = "PixelCharacterCreator8D/"
    metadata = json.loads(archive.read(prefix + "data.json"))
    names = set(archive.namelist())
    for name in ["Knight", "Wizard", "Explorer"]:
        preset = next(p for p in metadata["presets"] if p["name"] == name)
        parts = {"Body": "Body_" + preset["skin"], "Face": preset["face"].replace(":", "_")}
        if preset["blush"]:
            parts["Blush"] = preset["blush"]
        for item in preset["items"]:
            category, style = item.split("/")
            parts[category] = style.replace(":", "_")
        base = prefix + "Layers/" + preset["body"] + "/"
        paths = []
        for category in [x.split(" ")[0] for x in metadata["draw_order_back"]]:
            if category in parts:
                path = base + category + "/" + parts[category] + "_back.png"
                if path in names:
                    paths.append(path)
        paths += [base + category + "/" + parts[category] + ".png"
                  for category in metadata["draw_order_front"] if category in parts]
        composed = Image.new("RGBA", (288, 4992))
        for path in paths:
            composed.alpha_composite(Image.open(io.BytesIO(archive.read(path))).convert("RGBA"))
        reference = Image.open(io.BytesIO(archive.read(prefix + "Characters/" + name + ".png"))).convert("RGBA")
        assert ImageChops.difference(composed, reference).getbbox(alpha_only=False) is None, name
        print(f"PASS: {name} matches the vendor reference sheet pixel for pixel.")
