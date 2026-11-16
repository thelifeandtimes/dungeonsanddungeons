# LPC Revised character viewer and authoring contract

Proposed component for visual experimentation. Open [viewer.html](viewer.html) directly in a modern browser; it works offline and does not require a server. The selected art and component code are embedded in that generated file.

The viewer contains **38 layer variants, two body rigs, three skin colors, four example characters, four facings and three animations**. It supports mixing clothes and hair, zoom, contrasting backgrounds, frame stepping, local PNG import and character-pack export/import. The samples use the actual LPC Revised layers, not generated approximations.

## Can players create compatible assets?

Yes. There are three practical paths:

1. **Construct a character:** choose compatible body, skin, hair and clothing layers. The viewer composites their matching frames.
2. **Design a new part:** download the body guide for the chosen body and animation; draw a shirt, coat, hairstyle or other supported layer in a pixel editor. Keep the guide on a separate layer, hide it before export, and save a transparent PNG.
3. **Import a complete character:** arrange its images on the same grid and import it as a full character. A full-character import replaces the assembled character. PNG imports can also replace an individual clothing or hair slot.

Matching dimensions are necessary but not sufficient: a sleeve must follow the arm positions of the selected body rig, and the drawings must use the same perspective, scale and animation phase. The viewer checks the file structure, then lets the artist inspect alignment. It cannot verify anatomy, automatically redraw unrelated art or generate missing angles from a single picture.

The viewer's contract is a deliberately small subset of **LPC Revised**, pinned at `f07f7f5892e67c932c68f70bb04472f2c64e46bc`. Other collections called “LPC,” including the Universal LPC generator, can have different animation counts and placement conventions. They may require an adapter or manual alignment.

## Sheet format

| Property | Requirement |
| --- | --- |
| File | PNG, at most 1 MiB; transparent background for layer artwork |
| Cell | 64 × 64 pixels; do not trim individual frames |
| Row order | North/back, west/left, south/front, east/right |
| Column order | Consecutive animation frames |
| Idle | 3 columns × 4 rows: 192 × 256 pixels |
| Walk | 8 columns × 4 rows: 512 × 256 pixels |
| Run | 8 columns × 4 rows: 512 × 256 pixels |
| Placement | Common viewer ground anchor at `[32, 63]`; preserve the guide's placement in each cell |
| Body compatibility | Masculine thin, feminine thin, or both if the artist has checked both |

These are four supplied sprite facings, not arbitrary rotations of a 3D character. The library contains other animations, but they are outside this component's current import contract. Preview playback speed is cosmetic and does not define gameplay timing.

For a multi-animation imported part, reuse its **name, layer, body, artist and license** when importing another sheet. The viewer combines those sheets into the same local asset. Animations missing from any selected layer are disabled. Imported layers for one body are removed from the active selection when changing to an incompatible body.

The initial import slots are shirt, outer layer, hair/headwear, trousers, boots and full character. Equipment requiring ordering changes around the hands, body or hair will need additional foreground/background slots; the current fixed layer order is not a complete weapon or armor system.

## Save and share

“Save pose PNG” exports the current cell. “Save animation PNG” exports the current animation with all four facing rows. “Export character pack” creates a `lpc-viewer-character-v1` JSON file containing flattened animation PNGs, the rig/grid/anchor, source credits, license links and a description of compositing. It can be reimported as a full character, with identical composed pixels. It does not preserve editable layer selections as a project recipe.

Imports remain in browser memory and are lost on reload. Export before leaving. This prototype accepts up to 20 local imported assets and a 2 MiB character JSON file. PNGs are checked by signature and dimensions before decoding; the browser must then successfully decode them. JSON packs accept embedded PNG data only, not remote images, shaders or scripts.

For adapted LPC art, preserve the original artists and identify your changes. Give original user artwork its own author and license declaration. The selected library files use OGA-BY 3.0: attribution is required. Raw PNG exports need accompanying credits when shared; character JSON exports retain the metadata. The viewer records declared rights; it does not establish ownership. See [CREDITS.md](CREDITS.md).

## Reuse the component

`viewer.mjs` registers the native `<lpc-asset-viewer>` element with styles scoped to its shadow root. No framework, rendering library or runtime package dependency is needed. In the app's normal module/bundler environment:

```js
import './design/components/lpc-viewer/viewer.mjs';
// Load catalog.json through the app's asset loader, then:
const viewer = document.createElement('lpc-asset-viewer');
mount.append(viewer);
await viewer.loadCatalog(catalog);
viewer.addEventListener('character-change', event => {
  console.log(event.detail.selection, event.detail.clips);
});
const characterPack = viewer.exportCharacter();
```

`loadCatalog(catalog)` takes the developer-controlled bundled catalog. `importFile(file, metadata)` is the local user import path; `choosePreset(index)`, `setFacing(direction)` and `step(delta)` control inspection. `addImport({name, slot, rig, clips, author, license})` supports programmatic local imports with the same PNG checks. Exported packs should pass server-side validation as well before publication.

For the Urbit app, this component belongs in the client. A future publishing agent can store a validated manifest, content hashes and credits, with image bytes distributed through the asset transport. User artwork must not supply collision rules, item stats, executable code or shaders. This viewer has no ship connection and does not change the production asset protocol. The existing room approach can consume the exported sprite sheets after adapting its actor loader.

## Reproduce and verify

```sh
# Rebuild from checked-in originals; requires Pillow. No network access.
/usr/bin/python3 design/components/lpc-viewer/build.py

# Reacquire the pinned originals only when needed; uses the network.
python3 design/components/lpc-viewer/acquire.py

# Import contract checks.
node --test design/components/lpc-viewer/contract.test.mjs
```

`sources.json` records source URLs, authors, file sizes and SHA-256 hashes; `build.py` verifies them and the sheet dimensions. `browser-checks.mjs` exercises the real component through 48 preset/animation/facing combinations, PNG imports, missing animation handling, body compatibility, guide generation, a pixel-preserving JSON roundtrip, attribution and rejected-file behavior. The component was also visually inspected at desktop and narrow widths.

Current art preferences: LPC Revised is under exploration. Flare, Quaternius characters and KayKit Adventurers are excluded from this character study. KayKit room geometry remains a separate, useful environment choice.
