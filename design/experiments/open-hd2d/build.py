#!/usr/bin/env python3
"""Build the portable art lab from checked-in, hash-verified source assets.

Requires Pillow. On the development machine: /usr/bin/python3 build.py.
No network requests. Original art and license files remain unmodified.
"""
from pathlib import Path
import base64
import hashlib
import io
import json
import plistlib
import re
import struct
from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parent


def uri(data, mime):
    return f"data:{mime};base64," + base64.b64encode(data).decode()


def png(image):
    out = io.BytesIO()
    image.save(out, format="PNG", optimize=True)
    return out.getvalue()


def ints(s):
    return list(map(int, re.findall(r"-?\d+", s)))


def build():
    sources = json.loads((ROOT / "sources.json").read_text())
    for entry in sources["files"]:
        data = (ROOT / entry["path"]).read_bytes()
        assert len(data) == entry["bytes"], entry["path"]
        assert hashlib.sha256(data).hexdigest() == entry["sha256"], entry["path"]
    exports = ROOT / "export"
    exports.mkdir(exist_ok=True)
    bundle = {"characters": {}, "models": {}, "textures": {}}
    # These three original atlases have unrotated, untrimmed cells. Fail if an
    # upstream substitution changes that contract rather than silently shifting feet.
    for name in ["f1_general", "f2_general", "f4_general"]:
        original = Image.open(ROOT / f"source/duelyst/{name}.png").convert("RGBA")
        meta = plistlib.loads((ROOT / f"source/duelyst/{name}.plist").read_bytes())
        clips, cells = {}, []
        size = 100 if name == "f1_general" else 80
        for clip in ["idle", "run", "attack"]:
            keys = sorted(k for k in meta["frames"] if f"_{clip}_" in k)
            assert keys
            clips[clip] = {"start": len(cells), "count": len(keys), "fps": 12}
            for key in keys:
                frame = meta["frames"][key]
                assert not frame["rotated"] and ints(frame["offset"]) == [0, 0]
                assert ints(frame["sourceSize"]) == [size, size]
                x, y, w, h = ints(frame["frame"])
                assert [w, h] == [size, size]
                cells.append(original.crop((x, y, x + w, y + h)))
        # A square-ish atlas is cheaper than a long strip on mobile GPUs.
        cols = 8
        sheet = Image.new("RGBA", (cols * size, ((len(cells) + cols - 1) // cols) * size))
        for i, cell in enumerate(cells):
            sheet.paste(cell, ((i % cols) * size, (i // cols) * size))
        data = png(sheet)
        (exports / f"{name}.png").write_bytes(data)
        # Source idle ground lines: 84 px for f1; 64 px for f2/f4. Keep a fixed
        # anchor across all clips (including extended attack frames).
        bundle["characters"][name] = {"image": uri(data, "image/png"), "size": size,
            "columns": cols, "ground": 84 if size == 100 else 64, "clips": clips}
    for name in ["brick_wall_001", "cobblestone_01"]:
        image = Image.open(ROOT / f"source/polyhaven/{name}.jpg").convert("RGB")
        image = image.resize((128, 128), Image.Resampling.LANCZOS)
        image = ImageEnhance.Color(image).enhance(0.45)
        image = image.quantize(colors=48, method=Image.Quantize.MEDIANCUT).convert("RGB")
        data = png(image)
        (exports / f"{name}.png").write_bytes(data)
        bundle["textures"][name] = uri(data, "image/png")
    # Deduplicate the common KayKit texture; preserve mesh data and node transforms.
    for path in sorted((ROOT / "source/kaykit").glob("*.glb")):
        raw = path.read_bytes()
        assert raw[:4] == b"glTF"
        n = struct.unpack_from("<I", raw, 12)[0]
        gltf = json.loads(raw[20:20 + n])
        bin_start = 20 + n + 8
        binary = raw[bin_start:]
        assert len(gltf["images"]) == 1 and "bufferView" in gltf["images"][0]
        view_index = gltf["images"][0]["bufferView"]
        view = gltf["bufferViews"][view_index]
        offset = view.get("byteOffset", 0)
        texture = binary[offset:offset + view["byteLength"]]
        texture_uri = uri(texture, gltf["images"][0]["mimeType"])
        assert "kitTexture" not in bundle or bundle["kitTexture"] == texture_uri
        bundle["kitTexture"] = texture_uri
        gltf["images"] = []  # assigned the shared texture at runtime
        gltf["bufferViews"].pop(view_index)
        end = (offset + view["byteLength"] + 3) & ~3
        removed = end - offset
        for other in gltf["bufferViews"]:
            start = other.get("byteOffset", 0)
            assert start >= end or start + other["byteLength"] <= offset
            if start >= end:
                other["byteOffset"] = start - removed
        for accessor in gltf["accessors"]:
            assert "sparse" not in accessor
            if accessor.get("bufferView", -1) > view_index:
                accessor["bufferView"] -= 1
        binary = binary[:offset] + binary[end:]
        gltf["buffers"] = [{"byteLength": len(binary), "uri": uri(binary, "application/octet-stream")}]
        bundle["models"][path.stem] = gltf
    # Also expose the compiled sprite contract as an ordinary reusable JSON file.
    contract = {k: {**{x: y for x, y in v.items() if x != "image"}, "image": f"{k}.png"}
                for k, v in bundle["characters"].items()}
    (exports / "characters.json").write_text(json.dumps(contract, indent=2) + "\n")
    template = (ROOT / "gallery.template.html").read_text()
    assert template.count("__ASSET_BUNDLE__") == 1
    html = template.replace("__ASSET_BUNDLE__", json.dumps(bundle, separators=(",", ":")))
    (ROOT / "gallery.html").write_text(html)
    print(f"Verified {len(sources['files'])} source files; built {len(bundle['models'])} meshes, "
          f"3 characters, 2 textures; gallery {len(html.encode()):,} bytes.")


if __name__ == "__main__":
    build()
