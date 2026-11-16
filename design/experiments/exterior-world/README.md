# Exterior world experiment

**Status: visual and streaming prototype, 2026-11-14. Backend integration below is proposed, not an architecture decision.**

Open [exterior.html](exterior.html). It demonstrates the purchased CozyRic characters and eight-direction LPC body bases on an explorable woodland road with ruined checkpoints. Click ground, use WASD/arrows after focusing the scene, or use the directional buttons. Shift runs. **Follow the road** travels through successive regions. **World loading** reveals live residency counts, chunk edges, a simulated slow-loading option, and distant destinations.

Yes: our existing environment library can support an extensive exterior. Art is reusable geometry and textures; world size is controlled by spatial data loading and rendering. The current [KayKit Dungeon Remastered subset](../open-hd2d/CREDITS.md) supplies floors, broken/cracked walls, pillars, banners, barrels and chests. Its modular pieces work as exterior fortifications as well as rooms. The [creator's repository](https://github.com/KayKit-Game-Assets/KayKit-Dungeon-Remastered-1.0) describes these as modular CC0 dungeon assets.

The present subset does **not** supply a complete outdoor biome. The trees, rocks, grass, ground geometry, braziers, gate lintel and layout here are original procedural study additions. This is not a demonstration of an already-imported forest pack. For production vegetation, the compatible [KayKit Forest Nature Pack](https://kaylousberg.itch.io/kaykit-forest) is a candidate: its free tier lists 100+ tree, rock, bush and grass models; modular terrain is in its EXTRA tier. It is not downloaded or included here. This does not reintroduce KayKit Adventurers or the rejected character libraries.

| Part | Implemented in this experiment |
|---|---|
| World extent | 128 × 128 possible chunks; each 24 × 24 world units. A 3,072 × 3,072-unit bounded world, not an infinite map. |
| Live neighborhood | Current chunk plus its eight neighbors, fewer at world boundaries. Near sections are requested first. |
| Loading | At most two asynchronous requests at once. Chunk descriptors are generated only when requested; no full-world array is embedded. Optional 700 ms delay is simulated per request. |
| Residency | At most nine mounted chunks and 24 cached descriptors. Cached descriptors contain no Three.js objects. Returning beyond the cache regenerates identical world data. |
| Artwork | Seven shared imported meshes, shared materials/textures and five character sheets loaded once. Repeated models use per-chunk instancing. This demo streams world descriptions, not art bundles. |
| Cleanup | Retiring a chunk releases its terrain/edge geometry and instance buffers. Shared model geometry, materials and textures remain reusable. |
| Movement | Eight-direction walk/run, matched body heights, basic circle/box collision and no movement into unloaded sections. Click movement is direct steering, not navigation-mesh pathfinding. |
| Failure handling | Obsolete requests are cancelled; stale replies do not mount. Failed chunks expose an explicit retry. |

The terrain/path functions use world coordinates so adjoining chunks agree at their boundaries. Changing the generator requires a new revision: otherwise an old cached region could disagree with a new one. The repeated checkpoints are test content, not an authored campaign. There are no persistent edits, harvesting, combat, multiplayer, navigable water, cliff traversal or interior door transitions in this demo. World units are not a measured real-world distance, and bounded object counts are not a frame-rate guarantee on every device.

The proposed production connection is to keep this separation:

1. **Shared art manifests:** semantic IDs resolve to vetted, versioned meshes, sprite atlases and materials. Keep large files separate from world state. Load the current biome's shared art once; request other biome packs when approaching them.
2. **Region snapshots:** the app supplies one revisioned descriptor for `(world, regionX, regionZ)` with placements, collision and relevant entity IDs. The client requests a neighborhood, prefetches its edge, and drops distant views. Mutable objects need stable IDs and revisions; this prototype only has immutable generated content.
3. **Urbit authority:** the owning/hosting ship persists authored layout, edits, permissions and authoritative interactions. Subscribe to nearby region changes and reconcile them onto the snapshot; do not broadcast or download the whole world or send sprite animation frames as game state. Neighborhood size, prediction and update budgets need the project's network/performance experiments.
4. **Transport adapter:** replace `localProvider` with an app-backed provider without changing the scene renderer. `httpProvider` is included as a small, tested browser adapter for revisioned JSON paths; the corresponding route is **not implemented**. Foreign-ship asset acquisition should follow the project's existing validated `keen` path in [dungeons-assets.hoon](../../../code/lib/dungeons-assets.hoon), rather than introducing an unrelated foreign-fetch protocol. The browser-facing route and region subscription protocol still need agreement and implementation.

Example provider wiring, once an app endpoint exists:

```js
const stream = new ChunkStream({
  provider: httpProvider('/apps/dungeons/world'),
  mount: mountChunk,
  unmount: unmountChunk,
  changed: updateStats,
});
stream.focus(player.x, player.z);
// Example request: /apps/dungeons/world/ash-road-1/0/-1.json
```

The public HTTP helper is an integration seam, not proof of real Urbit throughput. Current source inspection, local generation and browser tests cannot establish those network numbers.

Rebuild and check from the repository root:

```sh
/usr/bin/python3 design/experiments/exterior-world/build.py
node --test design/experiments/exterior-world/world.test.mjs
node design/experiments/exterior-world/verify-browser.mjs
```

The Python build needs Pillow and verifies the prior studies' original asset digests. The browser runner needs Playwright and Chromium; `PLAYWRIGHT_MODULE` may point to an existing Playwright `index.mjs`, and `CHROMIUM_PATH` to an installed browser. The HTML embeds its art and scripts but loads pinned Three.js 0.180.0 modules from jsDelivr, so its first opening needs network access. No development server is needed.

Validation: six Node tests cover deterministic generation, negative coordinates, seams, bounds, 100 distant regions, cache reuse, cancellation, late replies, errors/retry, collision and the HTTP adapter. A headless Chromium pass checked all 584 sprite frames, all five character choices, eight distinct facings per clip, movement, extended road travel, delayed ground, distant jumps, return stability, visibility and chunk edges. During that pass, residency peaked at nine chunks and 24 descriptors; 93 chunks retired; GPU geometry count was 26 initially and peaked at 28, while texture count stayed at 20. These are observed resource counts, not byte-memory or frame-rate benchmarks. Desktop and 390px mobile layouts were inspected separately.

Provenance: [CREDITS.md](CREDITS.md). No Octopath, Final Fantasy, Diablo or RuneScape artwork is used. The LPC characters are older eight-direction **body bases**, not clothed LPC Revised characters. CozyRic is the purchased pack; it is not being represented as an open-source character library.
