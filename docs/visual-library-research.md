# Proposed visual libraries and production pipeline

**Status: research and experiments, not an architecture decision.** Researched 2026-11-13. Read with the [visual brief](visual-design.md) and [proposed architecture](architecture.md).

Start with **Three.js, modular LPC characters, Aseprite, and a small room kit authored in Blender**. Use **Tiled** for room layout and semantic placement if a map editor helps. Keep **PixiJS** as the simpler 2D comparison and **Godot** as the strongest alternative if we choose a shared native game client. This combination gives us a practical way to explore pixel characters in textured, lit rooms without coupling art choices to Grubbery's game rules.

The [interactive interior study](../design/experiments/interior-study/study.html) implements both Three.js and PixiJS examples. It assembles a real character from six licensed LPC layers and places that character in a procedural workshop. Change the renderer, palette, UI layout, facing, coat tint, placement and illumination. The [source and build instructions](../design/experiments/interior-study/README.md) are included.

## What to take from the references

The strongest combined direction is a soot-dark industrial fantasy diorama: worn stone, oxidized metal, timber and brass, with warm practical lights and a crisp pixel character. The references suggest four separate decisions:

| Reference | Useful ingredient | Experiment |
|---|---|---|
| Final Fantasy VI mood | Muted earth and metal colors; mechanical infrastructure; material wear | Brass pipes, soot, furnaces, blue-gray shadows, small amber highlights |
| Diablo interiors | Elevated angled camera, local pools of light, heavy material contrast, readable equipment | Corner room, occluding furniture, dark perimeter, distinct interactable silhouettes |
| Octopath-style diorama | Pixel characters against dimensional scenery; layered depth and selective focus | Sprite on a lit plane, real room geometry, modest bloom and optional background blur |
| RuneScape interface | Persistent inventory, nearby interactions, chat and world awareness | A docked backpack versus a compact HUD; keep hazards visible with panels open |

These are interpretations of the supplied images, not exact reconstructions of those games. “HD-2D” here describes the desired visual direction; it does not identify a library we can import. Increasing sprite resolution or applying a pixelation filter alone will not create it.

Keep camera and art density independent. A 2:1 diamond grid is a useful dimetric convention, not the only angled camera. Test a fixed orthographic camera around 45° azimuth and 30–35° elevation, then a shallow perspective alternative. A 2D tile painted from one angle cannot be freely rotated into another. Four character facings can serve an initial fixed camera; eight facings and direction-specific equipment are a separate art investment.

Start with 64 × 64 character frames, matching the included LPC material. Frame size includes transparent space; it is not the character's visible height. Compare custom silhouettes occupying approximately 32 × 48 and 48 × 64 pixels before choosing a production grid. These are proposed test sizes, not claimed Octopath specifications. Keep sprites nearest-filtered, render text at display resolution, and test the world at more than one internal resolution. Pixel art can be sharp without forcing inventory labels to be pixel fonts.

## Rendering libraries

| Candidate | What it supplies | Fit and production cost | Recommendation |
|---|---|---|---|
| **Three.js** | 3D scene graph, orthographic/perspective cameras, materials, lights, loaders | Best direct fit for a web diorama experiment. We supply scene organization, input, navigation, UI and asset adapters. It does not generate character art. | First experiment and likely web renderer |
| **Godot** | Scene editor, animation tools, 2D sprites in 3D, UI and export tooling | Strong integrated authoring workflow if a shared game runtime is desirable. Adopting it changes more of the client workflow than selecting a JavaScript renderer. | Native/client strategy alternative |
| **PixiJS** | 2D sprites, containers, textures, filters and event handling | Good for atlases, deterministic screen projection and a lightweight presentation layer. We own isometric sorting and room import. Spatial lighting/depth effects need additional techniques. | 2D control experiment |
| **Phaser** | A fuller web game framework, scenes, animation, input and tilemaps | Useful if we prefer a framework-managed 2D game. Isometric tilemap support does not supply an Octopath-style 3D environment. | Alternative to PixiJS, not another layer to add |

Three.js's [orthographic camera](https://threejs.org/docs/pages/OrthographicCamera.html) preserves apparent object size with distance. For a character affected by room lighting, use an upright camera-facing mesh with a [lit material](https://threejs.org/docs/pages/MeshStandardMaterial.html), nearest-filtered color texture and alpha cutout. The basic [SpriteMaterial](https://threejs.org/docs/pages/SpriteMaterial.html) lacks the lighting response needed here. The example uses this mesh approach and a separate contact shadow; it does not pretend the flat sprite has a volumetric body.

Godot's [SpriteBase3D](https://docs.godotengine.org/en/stable/classes/class_spritebase3d.html) exposes shading, billboard modes, pixel size, nearest texture filtering and alpha-cut options. These map closely to this art direction. However, its [web export](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) uses WebGL 2 and the Compatibility renderer; Forward+/Mobile rendering is unavailable there. Native visual effects do not automatically imply browser parity. The documentation also excludes Godot 4 C# projects from current web export. Evaluate a GDScript slice on both phones before choosing it for shared delivery.

PixiJS [sprites](https://pixijs.com/8.x/guides/components/scene-objects/sprite) can display individual images or atlas frames. In this project, a small renderer consuming snapshots is a useful fit: game authority already belongs elsewhere. Phaser's [Tiled integration](https://docs.phaser.io/phaser-editor/scene-editor/game-objects/tilemap-object) supports orthogonal, isometric, hexagonal and staggered maps. Its [current repository](https://github.com/phaserjs/phaser) should be the version reference when starting a Phaser spike; older tutorials are not a substitute for a pinned major version.

Three.js and PixiJS use MIT licensing, as does [Godot](https://godotengine.org/license/). Keep software license notices with bundled runtime code. That is separate from licensing the artwork. [Three.js license](https://github.com/mrdoob/three.js/blob/dev/LICENSE), [PixiJS license](https://github.com/pixijs/pixijs/blob/dev/LICENSE).

## Sprite and environment libraries

| Library | Concrete use | Visual fit and limitations | Cost and license considerations |
|---|---|---|---|
| **Universal LPC Spritesheet Character Generator** | Assemble body, head, clothing, boots, hair and equipment into consistent frames | Excellent for testing modular loadouts. Its proportions and outline language need art direction to approach our references. Do not assume every item supports every body/action. | Free; licenses vary by individual layer. Export selected credits with each character. |
| **Kenney assets** | Room blockout, props, UI placeholders and silhouettes | Fast, coherent starting material. Its clean aesthetic needs replacement textures and surface wear for our mood. | Freely available packs; paid all-in-one convenience bundle. Official bundle identifies CC0. |
| **Quaternius Medieval Village Pack** | A later exterior scale study and reusable buildings/props | Useful 3D construction vocabulary. It is not a complete interior or pixel-character kit. Retexturing is substantial. | Pack is CC0; FBX, OBJ and Blend formats. |
| **Winlu Fantasy Tileset Interior** | Detailed stone, wood, furnishings and interior composition studies | Strongest ready-made interior candidate in this shortlist for dense, textured fantasy. Its 48 × 48 tile basis and painted perspective need adaptation; do not paste an entire room image onto a floor. | Paid; observed $20 list / $14 promotional price. Commercial use and editing permitted; redistribution/resale prohibited. |
| **Anokolisa Pixel Crawler** | A compact alternative with dungeon props, heroes, monsters and weapons | Good for a deliberately simpler 16 × 16 direction. Less detail than the preferred references; some directional animation coverage is marked WIP. | Free pack exists; terms are separate. Treat redistribution rights as unresolved until its actual terms are reviewed. |

The [LPC repository](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator) provides a per-file credit inventory and downloadable selected credits. Its artwork is not uniformly covered by the repository's code license. The study selects OGA-BY 3.0 for five layers and CC0 for the hair, retaining authors, source URLs and immutable hashes. Other selections can introduce attribution/share-alike obligations; a different outfit needs a fresh per-layer check.

[Kenney's official bundle](https://kenney.itch.io/kenney-game-assets) includes 2D, 3D and UI assets and lists CC0. The observed all-in-one price is $19.95; individual free packs can avoid that purchase. [Quaternius's pack page](https://quaternius.com/packs/medievalvillage.html) identifies the formats and CC0 terms. Neither's default appearance settles our final art style.

[Winlu's product page](https://winlu.itch.io/winlu-fantasy-tileset-interior) includes an “Other Engines” download and explicit commercial-use, modification and redistribution terms. **Do not publish this pack into a public repository or assume ship-to-ship asset distribution is covered.** Our remote-scry architecture makes that a concrete issue: obtain permission that covers our distribution model before adopting it, or use original/appropriately open assets. Prices are a research snapshot, not a purchasing commitment.

[Pixel Crawler's page](https://anokolisa.itch.io/free-pixel-art-asset-pack-topdown-tileset-rpg-16x16-sprites) lists workstations and animation coverage, and links its terms separately. It is a useful comparison candidate, but “free to download” alone is insufficient for our asset-sharing design.

Avoid mixing these packs indiscriminately. Character proportions, pixel density, outline thickness, baked light direction and projection must agree. A dark color grade will not fix mismatched geometry or incompatible animation anchors.

## Authoring and generation tools

**Aseprite is the recommended sprite finishing tool.** Author equipment as aligned layers, name animations with tags, and export PNG plus frame metadata. Its [CLI](https://aseprite.org/docs/cli/) supports batch export, layer/tag metadata, packing, padding and edge extrusion. Preserve foot anchors when trimming frames. Its [FAQ](https://aseprite.org/faq/) distinguishes the editor's licensing from the right to sell artwork made with it. It is an artist/build tool, not a runtime dependency.

**Tiled is the recommended initial map editor.** Its [documented support](https://docs.mapeditor.org/en/stable/manual/introduction/) includes isometric maps, custom properties and object layers. Use those object layers for doors, spawn points, interaction footprints and occlusion groups. Export JSON, then compile it into our own schema instead of making every client interpret editor internals. Its [export CLI](https://docs.mapeditor.org/en/stable/manual/export/) can run in builds; headless Linux exports may need Xvfb.

**LDtk is a useful alternative for orthogonal layouts.** It provides typed entity fields, JSON, automatic tile placement and Aseprite integration. Its [own feature page](https://ldtk.io/) explicitly focuses on platformers/top-downs and excludes isometric 3D. It could author a logical top-down floor plan later projected by our renderer, but it would not preview the chosen isometric composition. That is why Tiled leads this shortlist.

**Blender belongs in the 3D art lane.** Use it to build a small consistent kit of wall, floor, doorway, column, pipe and furniture modules. Export approved meshes through a pinned glTF workflow. An existing [Blender glTF exporter project](https://github.com/KhronosGroup/glTF-Blender-IO) provides the integration point; our semantic IDs, collision metadata and packaging are additional project work. For the first experiment, bundled geometry or procedural primitives avoid adding a new cross-ship mesh format.

**PixelLab is an optional generation experiment.** Its [official feature page](https://www.pixellab.ai/) advertises directional characters, animation and isometric support; its [API page](https://www.pixellab.ai/pixellab-api) documents image generation with palettes/references, transparency, animation and normal-map operations. These are vendor capabilities, not proof of consistent finished assets. Test a single original ironworker, four facings and one walk cycle; inspect foot sliding, gear continuity and silhouette stability. Generate during authoring, retain approved outputs and provenance, and never depend on live generation for player movement. No paid API calls or account setup were used for this report. Confirm current output/distribution terms before publishing generated art.

An example generation brief is: “Original furnace keeper, full body, dark blue work coat, brass buckles, leather boots, clear free hands, 64 × 64 transparent frame, restrained pixel clusters, fixed foot anchor, neutral diffuse shading, no ground shadow.” Generate directions from an approved base, then add equipment as separately reviewed layers. A single attractive character image is not an animation library.

## How these fold into our code pipeline

The existing repository is still an architecture baseline. Its working tree also contains a minimal web page and transport-test atlases. Those deliberately padded atlas fixtures measure networking; they should not become our production art budget. The new study lives under `design/experiments/`, without modifying them.

1. **Choose one art contract.** Record frame dimensions, foot pivot, tile scale, projection, palette ramps, facing order, material scale and animation names. Name a representative character, workshop and inventory state as the visual reference. Equipment must share anchors and have direction-specific layer ordering; mirroring a sword can change which hand appears to hold it.
2. **Author source material.** Keep our `.aseprite`, `.blend`, `.tmx` and character recipe files in `design/`. Keep purchased source packs outside a public checkout unless their terms allow it. Store per-file provenance and a chosen license, not just a store URL.
3. **Export deterministically.** Pin tools and dependency versions. Export sprites/metadata with Aseprite, room data with Tiled, and optional room modules from Blender. Normalize units and pivots. Atlas packing may change rectangles; it must preserve semantic IDs.
4. **Validate and pack.** Check digest, MIME, decoded dimensions, atlas bounds, alpha, frames, pivots, required facings, gear compatibility and credits. Use small packs for interior essentials, common actors and optional cosmetics. Extrude atlas borders when appropriate and test mip/filter settings for seams. Do not pack every biome into the first room's download.
5. **Publish through the existing asset design.** Publish immutable bytes before advertising a manifest, pin scene revisions, and obtain cross-ship sprite bytes through remote scry into the home ship's cache. The browser reads validated bytes from its own ship. No asset vendor CDN or image-generation API should replace that production route.
6. **Render through a narrow adapter.** Resolve `actor/sentinel/idle`, `interior/vault` and `structure/keep/door` into local textures and scene nodes. Feed the renderer approved map data and authoritative events; send player intent back through the existing client adapter. Footsteps, particles and animation interpolation remain cosmetic.
7. **Review the same fixture on all clients.** Compare screenshots, readability, first-use loading and frame times on actual target phones. The clients can share assets/contracts without sharing rendering technology. Preserve missing-art placeholders, pending intent, corrected position and low-detail modes.

**The 3D extension needs an explicit decision.** Current sprite publication is PNG-oriented. Initially ship a tiny geometry kit with each client and exchange approved textures/placement data. Supporting remote GLB meshes later needs new format validation, decoded-size limits, native-client agreement and publication tests. Do not silently add GLB, arbitrary shader code or executable behavior to the existing sprite manifest. Remote art is data, not code to execute.

Illustrative authoring commands, after creating the named source files and output directory:

```sh
aseprite --batch design/characters/sentinel.aseprite \
  --sheet build/art/sentinel.png --data build/art/sentinel.json \
  --format json-array --sheet-type packed --shape-padding 2 \
  --extrude --list-tags --list-layers --list-slices

tiled --export-map json design/rooms/cinder-keep.tmx build/art/cinder-keep.json
```

These are pipeline recipes; the sample `.aseprite` and `.tmx` files are not delivered. The included study has its own working `build.py`, which embeds six verified source PNGs and their credits without any downloads.

A proposed renderer sidecar could carry this shape; it is **not a change to the current manifest schema**:

```json
{
  "assetId": "actor/sentinel/idle",
  "frameSize": [64, 64],
  "anchorPixels": [32, 60],
  "facingOrder": ["north", "west", "south", "east"],
  "mode": "interior",
  "render": {"kind": "upright-sprite", "filter": "nearest", "alphaCutoff": 0.5},
  "creditsFile": "credits/sentinel.json"
}
```

The pivot is an example to verify against every animation. Atlas rectangle, content digest, actual publication path and revision still come from the publisher manifest. Collision, reach, shield direction, storage protection and animation deadlines remain gameplay data. A steel texture does not make a chest protected.

## Examples of generating a character inside a room

### Implemented example A Three.js diorama

The study loads six pinned LPC PNG layers: body, head, pants, shirt, boots and hair. It selects a 64 × 64 frame from the requested facing and composites the layers into a canvas texture. The shirt receives a preview tint. The scene constructs an eight-by-six workshop from textured boxes, adds cool fill light and a warm furnace, and places the character with its feet at ground level.

The essential rendering pattern is:

```js
const texture = new THREE.CanvasTexture(composedCharacterCanvas);
texture.colorSpace = THREE.SRGBColorSpace;
texture.magFilter = texture.minFilter = THREE.NearestFilter;
texture.generateMipmaps = false;
const character = new THREE.Mesh(
  new THREE.PlaneGeometry(2.1, 2.1).translate(0, 1.05, 0),
  new THREE.MeshStandardMaterial({
    map: texture, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1
  })
);
character.rotation.y = Math.atan2(camera.position.x, camera.position.z);
scene.add(character);
```

This excerpt assumes the study's fixed camera looking toward the room center. A moving camera needs to recalculate the horizontal billboard orientation and choose a matching facing. Alpha cutout lets furniture occlude the opaque character pixels without the usual blended-transparent sorting problem. The included character uses a blob contact shadow; production could use a separate shadow proxy, with care not to produce a visibly rectangular card shadow.

Replace procedural room boxes with our approved modular meshes later. Add subtle bloom only to selected emissive surfaces. Evaluate depth of field around the character's ground depth, keeping the active floor and interactables sharp. These effects are proposed next steps, not features implemented in this sample.

### Implemented example B PixiJS isometric room

The same composed character becomes a Pixi sprite. Room surfaces are projected into 2D polygons; shading is assigned to faces. Objects are ordered by their ground position, and the “behind table” placement exposes occlusion behavior.

```js
const project = (x, y, z) => ({
  x: 320 + (x - z) * 36,
  y: 228 + (x + z) * 18 - y * 40
});
const character = new PIXI.Sprite(PIXI.Texture.from(composedCharacterCanvas));
character.texture.source.scaleMode = 'nearest';
character.anchor.set(0.5, 1);
world.sortableChildren = true;
character.zIndex = groundX + groundZ;
world.addChild(character);
```

This is a genuine PixiJS rendering example, not a screenshot of the 3D version. Simple depth keys are sufficient for this small fixture, but long walls, bridges and overlapping multi-tile objects require split art, explicit layers or an occlusion graph. Y-sorting alone is not a general isometric visibility solution. Painted lighting and normal-map effects could improve this route, but they would be additional work.

### Proposed example C Godot equivalent

Build a `Node3D` room containing a `Camera3D`, room meshes, lights and an `AnimatedSprite3D`. Import the same composited PNG frames into `SpriteFrames`. Set nearest filtering, enable shading, use alpha discard, choose a fixed-Y billboard, and align the sprite's foot with the actor node. Add a contact shadow and collision from the independent map contract. Use `Control` nodes for the backpack.

This is an implementation recipe, not a tested Godot project. First validate the room in the Compatibility renderer and web export as well as native builds; then decide whether its editing workflow outweighs adopting a separate client runtime.

## Experiments that will settle the direction

| Experiment | Hold constant | Compare | Decision evidence |
|---|---|---|---|
| Room presentation | Character, furniture and palette | Three.js geometry vs PixiJS projection | Can we read feet, furniture overlap and room depth? |
| Sprite density | Camera, room and screen size | Two custom silhouette sizes, four versus eight directions | Are equipped hands and shield facing readable on a phone? |
| Material/lighting | Geometry and silhouette | Soot & brass, cold crypt, amber keep | Mood survives without hiding doors, enemies or loot |
| Interface | Same room and inventory contents | Compact HUD, desktop dock, mobile panel | Can players notice a threat and dismiss a panel promptly? |
| Loading | Same manifest and room | Cold cache, warm cache, missing optional art | Visible placeholders, usable controls and honest pending state |

The current study covers the first comparison, three palettes and two UI layouts, plus static facing/occlusion inspection. It does not measure performance or demonstrate network behavior. Visual checks exercised both renderers and the controls at desktop and narrow preview sizes; these are software-rendered previews, not device qualification.

For a production slice, collect draw calls, decoded texture memory, frame-time percentiles, startup bytes and time to a usable first room on one representative Android phone and one iPhone. A 2048 × 2048 RGBA8 texture is 16 MiB before mipmaps; PNG transfer size does not represent GPU memory. A full mip chain adds about one-third. Treat 60 fps / 16.7 ms and a 30 fps / 33.3 ms fallback as proposed targets, not measured capabilities.

My recommended next art slice is one original ironworker with idle/walk and sword/shield facings, a twelve-piece industrial keep kit, and one live inventory/trade layout. Keep the protected vault and lootable chest visually distinct through shape and text as well as color. Use original or suitably open art for shared assets. Purchase a commercial interior pack only after deciding that its visual language fits and its license covers our distribution model.
