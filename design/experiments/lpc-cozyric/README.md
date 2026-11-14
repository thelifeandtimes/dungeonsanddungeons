# LPC and CozyRic comparison experiment

Proposed visual experiment using the purchased CozyRic pack and the older eight-direction LPC body extension. Open [comparison.html](comparison.html) directly; no server is needed. Sprite inspection works offline. The shared 3D room requires WebGL2 and network access to pinned Three.js 0.180.0 modules on jsDelivr.

The experiment includes two LPC body bases, 79 original CozyRic front/back layer files, two CozyRic body types, three dressed presets (foundry worker, archivist and guard), and two bare-body presets. Expand the customization controls to mix skin, face, hair, tops, trousers, boots, back items, off-hand items and tools/weapons. Changes update both the large preview and room actor.

The LPC sources have no matching diagonal clothes or hair: these are unfinished body bases. Use CozyRic's body-base presets to compare anatomy without the wardrobe advantage.

## Comparison method

- Heading is shared, using canonical rows N/NE/E/SE/S/SW/W/NW.
- Movement cycles are synchronized by phase over one second: LPC has eight frames and CozyRic six. These are comparison timings, not gameplay speeds or CozyRic's original animation rates.
- Standing is static on both sides. CozyRic's animated idle and additional actions are outside the shared subset.
- Matched height scales the bare body to 160 screen pixels; hair and equipment can extend it. Native pixels ×4 preserves original pixel density and integer scaling.
- Room actors share body height, camera and lighting. Toggle either actor alone to compare it at the same central position. Room size is independent of the large-preview scale setting.
- The Ember foundry and Candlelit hall reuse actual KayKit meshes and Poly Haven materials from the earlier study. Walking follows a presentation path, without collision-aware gameplay.

## Rebuild and provenance

Run `/usr/bin/python3 design/experiments/lpc-cozyric/build.py` to rebuild from imported originals with Pillow and no network requests. To reacquire the selected subset, run `python3 design/experiments/lpc-cozyric/import_cozyric.py /absolute/path/PixelCharacterCreator8D.zip`. The authorized ZIP remains outside the repository. The import preserves source metadata, notices and SHA-256 digests, without keeping purchase links or account details.

The builder verifies source hashes, strips unused animation rows and reorders directions without repainting pixels. CozyRic uses 48×48 cells and six columns. Its supplied pivot is `[24,40]`; this experiment uses `[24,42]` as the ground anchor because the standing feet extend to that boundary, preventing the bottom two pixel rows entering the room floor. LPC uses 64×64 cells, anchor `[32,60]`, a stationary column and eight movement columns.

The compositor follows the supplied back-layer order before the body, then front-layer order, with every part drawn from the same body rig. [comparison.mjs](comparison.mjs) owns selection and composition; [room.mjs](room.mjs) consumes the same composite. Those modules and [comparison.template.html](comparison.template.html) are editable; `comparison.html` embeds the code and compiled art. This internal format is not a production asset protocol.

## Licensing and verification

The included CozyRic [LICENSE.txt](source/cozyric/LICENSE.txt) labels the pack CC0 and also states: “You may not resell or redistribute the asset pack itself as an asset pack.” Preserve the notice and clarify the intended terms before designing a shared asset catalog around unrestricted redistribution. See [CREDITS.md](CREDITS.md) and [cozyric-sources.json](cozyric-sources.json).

The layer-order check recomposed the vendor's Knight, Wizard and Explorer directly from the archive: all three match the supplied finished sheets pixel for pixel. Run `/usr/bin/python3 design/experiments/lpc-cozyric/verify_cozyric.py /absolute/path/PixelCharacterCreator8D.zip` to repeat it.

Browser checks cover 168 body/preset/clip/facing combinations, every movement frame, all customization options, back-layer ordering, body-rig switching, scale, phase scrubbing, two rooms, actor visibility, movement and stable arrival. Desktop and narrow layouts were visually inspected.

This experiment has no Urbit connection, production-client changes, combat or collision system. Room rendering is an exploratory lighting study, not a measured performance target. No artwork has been redrawn to bridge the style difference between the two libraries.
