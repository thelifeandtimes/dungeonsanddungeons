"""Import a selected local experiment subset from the user's purchased archive."""
import argparse
import hashlib
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parent
CHOICES = {
    "Body": ["Body_Fair", "Body_Tan", "Body_Brown"],
    "Face": ["Dot", "Dot_Smile", "Angry"],
    "Hair": ["Short_Brown", "Side_Part_Black", "Long_Black"],
    "Tops": ["Long_Sleeve_Black", "Jacket_Navy", "Jacket_Brown", "Leather_Armor_Black"],
    "Bottoms": ["Pants_Brown", "Pants_Black"],
    "Shoes": ["Boots_Brown", "Boots_Black"],
    "Back": ["Cape_Black", "Backpack_Brown"],
    "Offhand": ["Lantern_Brass", "Kite_Shield_Steel"],
    "Weapon": ["Pickaxe_Steel", "Sword_Steel"],
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    args = parser.parse_args()
    records = []
    with zipfile.ZipFile(args.archive) as archive:
        prefix = "PixelCharacterCreator8D/"
        names = set(archive.namelist())
        wanted = ["data.json", "README.txt", "LICENSE.txt"]
        for rig in ["Body_A", "Body_B"]:
            for category, values in CHOICES.items():
                for value in values:
                    path = f"Layers/{rig}/{category}/{value}"
                    wanted.append(path + ".png")
                    if prefix + path + "_back.png" in names:
                        wanted.append(path + "_back.png")
        for name in wanted:
            content = archive.read(prefix + name)
            path = ROOT / "source/cozyric" / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)
            records.append({"path": str(path.relative_to(ROOT)), "bytes": len(content),
                            "sha256": hashlib.sha256(content).hexdigest()})
    manifest = {"creator": "CozyRic", "source": "https://cozyric.itch.io/pixel-character-creator-8-dir-modular-chibi-characters",
                "archiveSha256": hashlib.sha256(args.archive.read_bytes()).hexdigest(),
                "licenseNotice": "source/cozyric/LICENSE.txt",
                "licenseNote": "CC0 label with an additional asset-pack redistribution restriction in the supplied notice. Preserve notice; do not describe unrestricted redistribution as resolved.",
                "choices": CHOICES, "files": records}
    (ROOT / "cozyric-sources.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"Imported {len(records)} selected original files, including license and metadata; archive remains outside repository.")


if __name__ == "__main__":
    main()
