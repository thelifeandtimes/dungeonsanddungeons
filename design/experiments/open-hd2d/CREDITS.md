# Asset credits and provenance

All imported art selected for this experiment is offered under **CC0 1.0**. Credit is retained for provenance and to distinguish source artwork from the scene experiment. This statement applies to the selected art, not every dependency in the upstream game projects.

## Duelyst

Creator: **Counterplay Games**, distributed through the [OpenDuelyst source release](https://github.com/open-duelyst/duelyst).

Pinned revision: `df697549cad25dae6f7a2a863989e2e380841a5b`.

Selected originals: `app/resources/units/f1_general`, `f2_general`, `f4_general`, each as PNG plus plist. [Source license](https://github.com/open-duelyst/duelyst/blob/df697549cad25dae6f7a2a863989e2e380841a5b/LICENSE); [local copy](licenses/duelyst-CC0.txt).

Changes: idle/run/attack frames repacked into compact atlases; fixed ground anchors recorded; display scale and lighting set by the study. Original pixel drawings are retained. The roles “Armored sentinel,” “Blade adept” and “Ash witch” are descriptive study labels, not original character names or newly commissioned artwork.

## KayKit Dungeon Remastered 1.0

Creator: **Kay Lousberg**. [Creator's repository](https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0); [current Dungeon Pack page](https://kaylousberg.itch.io/kaykit-dungeon-pack).

Pinned revision: `b0ca9bd96a8072ab36a3a5464f00ed1e06a16d07`.

17 selected GLBs, including arches, gated windows, cracked/broken walls, shelves, pillars, floor pieces, stairs, chest, barrels, table, chair, torch and banner. Exact upstream paths, URLs and digests are recorded in [sources.json](sources.json). [Local license](licenses/kaykit-CC0.txt).

Changes: scale, placement, lighting and shader material treatment. The build deduplicates the embedded common texture while preserving original mesh buffers, node transforms and animation metadata. The source GLBs remain unmodified. This uses the free 1.0 repository, not a purchased EXTRA or SOURCE tier.

## Poly Haven

- [Brick Wall 001](https://polyhaven.com/a/brick_wall_001): **Dimitrios Savva** (photography), **Rob Tuytel** (processing).
- [Cobblestone 01](https://polyhaven.com/a/cobblestone_01): **Rob Tuytel**.

[Poly Haven asset license](https://polyhaven.com/license): CC0. The [CC0 legal text](https://creativecommons.org/publicdomain/zero/1.0/legalcode) is also reproduced in the local Duelyst license file. Original 1K diffuse JPEGs are retained. Changes: resized to 128 × 128, reduced saturation and a 48-color palette, then sampled as surface detail in the renderer. No normal maps or displacement maps are used.

## Rendering dependency

[Three.js](https://github.com/mrdoob/three.js/tree/r180), version 0.180.0, MIT. Copyright © 2010–2025 three.js authors. [License copy](licenses/three-MIT.txt). Includes official GLTFLoader and postprocessing modules from the same pinned release.

## Study additions

Room composition, furnace and pipe geometry, water, lights, UI, export script and material treatment were added for this project experiment. No artwork from Octopath Traveler, Final Fantasy, Diablo or RuneScape is bundled.
