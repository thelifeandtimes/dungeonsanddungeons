# Selected client artwork and reproducible source pipeline

The art direction was selected by the user on 2026-11-14. This client uses **KayKit
environments**, **CozyRic modular players**, and **Duelyst monsters**. Flare,
Quaternius, KayKit Adventurers and LPC player sheets are not included.

| Runtime content | Source | Source contract and use |
|---|---|---|
| 17 dungeon/keep pieces | [KayKit Dungeon Remastered](https://kaylousberg.itch.io/kaykit-dungeon-remastered) | CC0. Existing source digests and compilation in `design/experiments/open-hd2d/` and `lpc-cozyric/build.py`; floor, walls, pillars, furniture, chests, shelves and lights. |
| 11 outdoor props | [KayKit Medieval Hexagon Pack](https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0) | CC0. Pinned commit `84fa4e91af6a88989be7c99e0891cede11f2ca38`; individual trees, rocks, reeds, buildings and well. The game uses continuous coordinates, not a hex movement grid. |
| 197 selected modular layers | Purchased `PixelCharacterCreator8D.zip`, supplied by the user | CozyRic Pixel Character Creator 8-Dir. Two body rigs, five presets and interchangeable parts; nine exported action clips. Exact supplied notice is preserved in `licenses/cozyric-original-notice.txt`. |
| Seven monster atlases | [Counterplay Games / Open Duelyst](https://github.com/open-duelyst/duelyst) | CC0. Pinned commit `df697549cad25dae6f7a2a863989e2e380841a5b`; idle, run, attack and death clips parsed from source plists. |
| Surface detail | [Poly Haven cobblestone](https://polyhaven.com/a/cobblestone_01), [brick wall](https://polyhaven.com/a/brick_wall_001) | CC0 surface textures from the previously verified room pipeline. Procedural soil grain and biome coloring are original client code. |
| Renderer | [Three.js](https://github.com/mrdoob/three/tree/r180) | MIT. Version 0.180.0, loaded from a pinned CDN import; notice retained locally. |

CozyRic's supplied notice calls the license CC0 1.0 and permits personal/commercial
project use, but also says: “You may not resell or redistribute the asset pack
itself as an asset pack.” Preserve this exact notice. The imported subset is used
in the local game application; it should not be published as a standalone resale
or download of the original pack. No purchase session, download credential or
complete ZIP is stored in this repository.

## Monster role mapping

These are our gameplay roles, not assertions about the original Duelyst names.

| Role | Source sheet |
|---|---|
| Shield sentinel | `neutral_golemstone` |
| Bone archer | `f1_backlinearcher` |
| Ember adept | `neutral_mercflamebloodwarlock` |
| Cave stalker | `f4_crawler` |
| Mire slime | `f4_ooz` |
| Hoard mimic | `f4_abomination` |
| Rune guardian | `neutral_golemrunesand` |

CozyRic is genuinely eight-direction animation. Canonical direction rows are
N, NE, E, SE, S, SW, W, NW; 48 px cells, feet anchor (24,42), nominal body height
23 source pixels. The source pivot is retained in its original metadata.
Duelyst sheets are **side-facing**, mirrored horizontally; additional angles are
not fabricated. Each atlas records its source cell, anchor, nominal height and
clip offsets. Gameplay size/reach is independent from these visual dimensions.

## Build and runtime boundaries

`cozyric-sources.json`, `duelyst-sources.json` and
`kaykit-outdoor-sources.json` record individual byte lengths, SHA-256 digests,
source locations and pinned revisions. Acquisition scripts are separate from the
reproducible local build. The CozyRic importer reads the user-provided local ZIP.

`build_assets.py` verifies sources, composites normalized clip layers, packs
Duelyst frames, embeds glTF buffer dependencies, and writes `assets/art.json` and
its digest/count manifest. The HTML contains the art; running it does not contact
itch.io or another user's ship. It contains 28 model definitions, 197 layer
variants and seven monster sheets. Selected layers decode lazily, composed looks
use a bounded cache, and the exterior retires meshes as chunks leave view.

The application bundle intentionally favors a portable review build. For backend
integration, split these groups into digest-addressed, revision-pinned packs
(environment, room, nearby character/equipment, monster family) using the existing
asset scheduler and remote-scry path through the home ship. Do not substitute
foreign HTTP for that transport. Keep private puzzle answers and mutable ownership
records outside public asset manifests.
