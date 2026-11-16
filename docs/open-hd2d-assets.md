# Open asset libraries for HD-2D experiments

Status: **proposed visual direction**, researched 2026-11-13. These experiments do not select a production renderer or change gameplay rules.

**Use Duelyst characters, KayKit dungeon meshes and Poly Haven materials for the next visual experiments.** This combination gives us detailed animated pixel characters in genuinely three-dimensional interiors, with assets we can modify and redistribute. The [working gallery](../design/experiments/open-hd2d/gallery.html) contains three characters and three room compositions built from those libraries.

Here, “open” means openly licensed art files that can be edited and redistributed, including between ships. It does not necessarily mean the original layered drawing or Blender project is available. None of the libraries below is a complete, drop-in Octopath world kit. The HD-2D result comes from combining sprites, geometry, material treatment, camera composition and lighting. The Octopath II developers describe that same underlying separation: 2D characters in backgrounds made almost entirely in 3D. [Developer interview](https://www.unrealengine.com/developer-interviews/octopath-traveler-ii-builds-a-bigger-bolder-world-in-its-stunning-hd-2d-style)

## Libraries worth using

| Library | What we get | License and source availability | Proposed use and limitation |
| --- | --- | --- | --- |
| **[Duelyst open release](https://github.com/open-duelyst/duelyst)** | Detailed pixel characters, monsters and animation atlases with frame metadata | [CC0](https://github.com/open-duelyst/duelyst/blob/main/LICENSE); PNG and plist files available | Best immediate test of richer character detail. The three selected sets have idle, run and attack clips, but no full exploration direction set or separate equipment layers. **Used in the gallery.** |
| **[KayKit Dungeon Pack](https://kaylousberg.itch.io/kaykit-dungeon-pack)** | Modular walls, arches, stairs, furnishings and props; the current free pack lists 200 assets | CC0; FBX, glTF and OBJ exports. Original Blender source belongs to a separate paid tier | Strong environment construction kit. Default materials and silhouettes are stylized; weathering and a consistent pixel texture treatment are needed. **The gallery uses the creator’s pinned, free Dungeon Remastered 1.0 repository.** |
| **[Poly Haven](https://polyhaven.com/license)** | Weathered surface textures, including diffuse and normal maps | CC0; redistribution expressly permitted | Material reference and texture input, not finished pixel art. Downsample, simplify color and repaint where needed. **Two diffuse textures are used in the gallery.** |
| **[LPC Revised](https://github.com/ElizaWy/LPC)** | Curated character, object, structure and terrain assets in a coherent 32-pixel style | CC-BY-3.0 or OGA-BY-3.0, with per-directory author credits | Better starting point for an exploration-oriented character pipeline. Its three-quarter top-down perspective and brighter palette need adaptation. Check compatibility of the selected body, gear and animation layers before committing. |
| **[Kenney Modular Dungeon Kit](https://opengameart.org/content/modular-dungeon-kit)** | Modular dungeon models in FBX, OBJ and glTF | CC0, including the downloaded archive’s license | Useful alternate room construction kit. Geometry is reusable; it still needs our material and camera treatment. Researched and archive inspected, not used in this gallery. |
| **[Quaternius Modular Dungeons](https://quaternius.com/packs/modulardungeon.html)** | 48 modular models | CC0; FBX, OBJ and Blender files listed | Useful when editable Blender source is a priority. A separate geometry option rather than another style to mix into the first scenes. |
| **[Flare Empyrean Campaign](https://github.com/flareteam/flare-game)** | Isometric fantasy art, game data and raw art sources | Art/data CC-BY-SA-3.0; engine GPL-3.0-or-later; fonts have separate licenses | Strong candidate for a darker Diablo-oriented comparison. Retain author credits and the applicable share-alike terms for adapted art. Its rendered 2D presentation differs from the 3D interior approach above. [Project license notes](https://github.com/flareteam/flare-game/blob/master/README) |

For LPC Revised, use its actual per-directory credit files rather than assuming every asset found under the broader “LPC” name has the same license. Its own [project description](https://github.com/ElizaWy/LPC/blob/main/README.md) identifies the curated collection’s licenses and perspective.

## The sample characters and scenes

The three character examples are existing Duelyst artwork, repacked into smaller atlases. The role names below are labels for this study, not claims that these are newly drawn characters. Frame counts were inspected in the pinned source files.

| Study label | Source asset | Cell size | Idle / run / attack frames | What to assess |
| --- | --- | --- | --- | --- |
| Armored sentinel | `f1_general` | 100 × 100 | 11 / 8 / 23 | Armor readability, bright edges and grounded silhouette |
| Blade adept | `f2_general` | 80 × 80 | 14 / 8 / 18 | Taller proportions and weapon silhouette |
| Ash witch | `f4_general` | 80 × 80 | 11 / 8 / 12 | Dark clothing, fine limbs and magical color accents |

Transparent padding is included in those cell sizes. The first idle silhouettes are approximately 44, 55 and 49 source pixels tall, respectively. That visible height is the useful comparison when choosing our eventual sprite resolution. The sample plays clips at an illustrative 12 fps; animation timing does not determine combat timing.

The [gallery](../design/experiments/open-hd2d/gallery.html) lets any of the three characters appear in:

- **Ember foundry:** brick arches, iron pipework, a furnace, floor grate and stored supplies. Tests warm light against industrial surfaces.
- **Candlelit hall:** loaded shelves, long tables and candles against cooler ambient light. Tests a furnished social interior and sprite readability near furniture.
- **Sunken cloister:** broken walls, columns and a stone crossing over dark water. Tests a colder dungeon palette and an interrupted floor layout.

Select a character, inspect its animation or make it cross the room. Switch between the original KayKit colors and the weathered treatment. The scene compositions, simple furnace/pipe additions, water and light effects were authored for the experiment; the imported characters and dungeon meshes come from the credited libraries.

The renderer uses lit sprite planes, ordinary 3D depth occlusion, shadowed geometry and mild bloom. It does not implement depth of field. Character grounding uses a fixed sprite anchor and a contact-shadow decal. Crossing the room follows a presentation path, without collision or pathfinding. These are art studies, not networked gameplay.

## How the assets enter production

1. **Acquire and record.** Store original files alongside source URL, author, license, revision and SHA-256. The study’s [sources.json](../design/experiments/open-hd2d/sources.json) records every imported art file. Pin source revisions so an upstream update cannot silently alter a published pack.
2. **Normalize characters.** Read the atlas metadata, preserve the ground anchor and repack only the required clips. The study exports three PNG atlases and a [character manifest](../design/experiments/open-hd2d/export/characters.json). Add explicit facing and equipment compatibility metadata before treating any set as a production player character.
3. **Normalize rooms.** Assemble geometry at a common scale; establish a fixed camera and shared texel density. Keep authoring geometry separate from collision and interaction footprints. Export presentation meshes as glTF/GLB, keeping mesh dependencies bounded and explicit.
4. **Apply art direction.** The sample reduces two Poly Haven images to 128 × 128 with 48 colors and applies them as surface detail over the kit materials. A final pass should paint coherent stone, timber and metal textures, simplify noisy details and adjust the characters’ brighter colors. Simply downsampling photographs does not produce hand-authored pixel art.
5. **Publish runtime packs.** Give an appearance a stable semantic ID and content digest. Publish PNGs, metadata and approved mesh assets, rather than the entire experimental HTML or source archives. Preserve a license/credit manifest with each pack.

For original character edits, **[Pixelorama](https://github.com/Orama-Interactive/Pixelorama)** is an MIT-licensed editor with layers, palettes, animation and sprite-sheet export. It fits the character authoring stage; it is not an asset library. Keep its editable project alongside exported PNGs. Blender can handle room composition and mesh editing. Export tools do not replace the need to choose a consistent art style.

## Fit with the Urbit app

**These assets can be used with the Urbit backend.** Image formats and visual style do not require the backend to render the world. The browser draws sprites and geometry, while the ship owns world state, inventory, permissions and authoritative actions. The selected CC0 assets are also suitable for the redistribution needed by the proposed asset-sharing design.

In the current client, [validateBytes](../clients/web/core.mjs) accepts only the tiny 64 × 16 PNG fixture and imposes a 1 MiB per-file ceiling. The new atlases therefore need a versioned asset specification and a corresponding decoder/validation change. Those fixture dimensions are an application constraint, not an Urbit graphics limit. Keep byte limits, hash verification, decoded-image bounds and the bounded fetch queue when expanding the format.

The smallest integration step would be to bundle a known room mesh set with the web client, replace the placeholder actor with a validated atlas, and map confirmed positions to the existing scene. Later, add versioned mesh packs with explicit limits and local dependencies. Keep scene materials and shaders in trusted client code; remote manifests should select supported materials rather than supply executable JavaScript.

The gallery has no live Urbit connection and does not change the current protocol. It establishes a reusable art input and rendering example. Source art is embedded for review convenience; the Three.js modules currently load from a pinned CDN. Production should package those dependencies with the client.

## What to choose after this round

Use **Duelyst plus KayKit** to decide whether the desired character density, room scale and light contrast work together. Use **LPC Revised** for a subsequent equipment and directional-movement prototype if those systems matter more than the Duelyst silhouettes. Use **Flare** for a separate Diablo-oriented visual comparison.

The remaining choice is the character production model: complete illustrated characters, modular pixel layers, or a custom sprite family. None of the selected Duelyst atlases provides interchangeable helmets, armor and weapons, so adopting them unchanged would not satisfy the equipment presentation described in the visual brief. They are useful visual samples while that decision remains open.

Build instructions, asset credits and the precise limits of the study are in the [experiment README](../design/experiments/open-hd2d/README.md).
