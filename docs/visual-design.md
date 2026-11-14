# Visual design brief and backend handoff

This brief allows visual asset and screen mockups to proceed from the game-design
baseline before the backend exists. It specifies subjects, spatial relationships
and interaction states. The asset families below were selected on 2026-11-14;
camera, resolution, animation timing and remaining content treatment are still
subject to iteration.

## Selected asset direction

The user selected **KayKit for environments**, **CozyRic Pixel Character Creator
8-Dir for player characters**, and **Duelyst pixel characters for non-player
monsters** on 2026-11-14. This supersedes the earlier LPC character investigation.
KayKit Adventurers, Flare and Quaternius character sets remain excluded. LPC
studies remain useful historical comparisons, not the selected player library.

The complete local client is implemented under `clients/game/`, following
its [document coverage plan](../clients/game/PLAN.md). Multiplayer and cross-player
synchronization are explicit local stubs until the performance branch's backend
integration loop is ready. Other proposed game balance and protocol choices in
the design documents are not made final by this asset decision.

## Stable design requirements

- Six world biomes: Arctic Tundra, Mountain, Desert, Rain Forest,
  Prairie / River Valley, and Swampy Marshland.
- Two interaction modes: outdoor for exterior plus fortress grounds; interior for
  keeps plus dungeons. A fortress boundary does not change scale. Keep doors and
  dungeon entrances transition between modes.
- Fortress grounds hold walls, structure items, crafting, alchemy and manufacturing
  stations. A keep structure's door leads to its home interior.
- The keep holds the core vault, living space, displays and arcade consoles.
  Displays and ordinary containers are lootable; vault storage alone is protected.
- Characters have head/chest/legs/feet/hands and main/off-hand equipment. Two-hand
  occupancy, weapon reach and shield facing must remain readable.
- Trading uses backpack contents; characters remain vulnerable to attack while
  the interface is open. Visitor bans and item-creator bans are distinct controls.
- One puzzle can appear in an arcade and as a dungeon escape challenge.

Detailed rules and proposed material families live in [game-engine.md](game-engine.md).
Do not treat an art mockup as a new source of collision, item stats or safety rules.

## First mockup scenes

1. **Exterior and fortress together:** one biome scene shows open terrain flowing
   into a bounded building area, walls/gate, workshops, alchemy bench, processing
   station and a keep structure. Include a build-boundary overlay visible in build
   mode; crossing it in exploration does not produce a loading screen.
2. **Keep door transition:** paired outdoor/interior views with matching entrance
   identity, spawn direction and return affordance. Show a room with a protected
   vault, ordinary chest, displayed trophy, equipment stand and arcade console.
   The distinction between vault storage and stealable displays must be explicit.
3. **Foreign dungeon exploration:** entry, small room, collision edges, monster,
   chest and puzzle door. Use the same camera/input conventions as the keep.
   Include placeholder terrain/art and a pending movement indication for slow loads.
4. **Risky trade:** two characters in the world with paired backpack offers,
   quantities, provenance inspection, changed-offer state, confirmations and
   committed/pending settlement states. Keep incoming attacks visible. Include a
   death interruption showing which items now belong to the victim's loot cache.
5. **Travel and world policy:** destination biome, expected resources, carried
   cargo risk, blocked visitor and rejected-item states. Name the blocked creator
   separately from the current owner. Provide a path back to cargo preparation.
6. **The same puzzle twice:** one arcade panel and one escape panel using the same
   rules and inputs. Escape mode adds context, progress, unlock and surrender
   consequences; it must not hide the ability to recover player control.

Start with a single readable biome and a greybox dungeon; create six biome
variants after the outdoor/interior proportions and silhouette vocabulary work.
Resource motifs can vary by biome while common interactable cues remain legible.

## Initial asset inventory

- Outdoor terrain edges, water, paths and cliffs; biome-specific trees, rocks,
  harvest nodes and depletion states.
- Fortress boundary overlay, wall segments/corners, gate, keep exterior, keep
  door, crafting bench, forge, alchemy station and manufacturing station.
- Interior floors/walls, doorways, vault, ordinary chests, display furniture,
  trophies and arcade console. Include opened/locked/looted or occupied states
  where relevant, without making every visual variant a separate gameplay item.
- Modular character base plus equipment layers, one representative sprite per
  archetype, and the proposed monster silhouettes. A template's look does not
  enforce permanent class restrictions.
- Resource and inventory icons for foreign materials, equipment and consumables;
  policy/provenance, pending action, trade confirmation and loot-cache indicators.
- Shared puzzle pieces, controls, success/failure and escape-door feedback.

## Proposed asset contract

Use stable semantic keys such as `terrain/mountain/granite`,
`structure/keep/door`, `station/alchemy`, `interior/vault`, `item/frost-crystal`
and `actor/sentinel/idle`. These are asset IDs, not Urbit scry paths. A manifest
will map an ID and revision to an atlas location and published content digest.

Each exported asset should specify dimensions, anchor/pivot, facing or direction,
frame sequence, transparency, intended outdoor/interior mode, and optional
layering/occlusion metadata. Equipment layers share compatible body anchors.
Collision and interaction footprints are separately authored gameplay data;
include overlays in mockups to review their alignment. No puzzle answer, private
inventory or hidden layout should be encoded in public art metadata.

Prototype animation timing is cosmetic. Authoritative windup, recovery, attacks
and puzzle deadlines come from events; never make a movement animation's frame
count decide the networking tick. Render loading, pending, confirmed and corrected
states distinctly enough to evaluate responsiveness without final assets.

Group atlases by outdoor biome, shared fortress structures, interior essentials,
dungeon essentials and optional cosmetics. This allows world-first loading and
near-door interior prefetch. Test pack sizes and concurrency in the networking
branch rather than baking unmeasured limits into the art contract.

## Independent work and integration

After this design lands on `master`, visual work can branch as
`design/visual-mockups`; the planned networking branch is
`feature/network-exploration`. Both start with the same map modes, semantic IDs,
portal/anchor conventions and UI states. Names are planned; no implementation or
art branch is created by this documentation change.

Keep mockups/source art under a future `design/` directory and exported runtime
assets under a future `assets/` directory with provenance/license metadata.
Experimental clients should use tiny placeholders with the same semantic IDs.
A final art swap should update a manifest, not change move commands or collision.

Review contract changes in small PRs to `master`, then merge that baseline into
the other branch. Prefer separate files for original art, generated exports and
transport/rules so the two work streams can merge without replacing each other's
work. Neither lane is required to finish before the other can be reviewed.

## Library research and rendering experiments

The [proposed visual library report](visual-library-research.md) compares sprite
libraries, authoring tools and renderers against this contract. Its
[interactive interior study](../design/experiments/interior-study/study.html)
uses the same licensed modular character in a Three.js diorama and a PixiJS
isometric room. These are visual experiments, not final style or client decisions.

The later [open HD-2D asset study](open-hd2d-assets.md) focuses on detailed
animated Duelyst sprites, KayKit dungeon meshes and weathered materials. Its
[three-scene gallery](../design/experiments/open-hd2d/gallery.html) compares a
foundry, candlelit hall and sunken cloister with three interchangeable sample
characters. It records the remaining equipment and directional-animation gaps.

## Current character exploration

LPC Revised was investigated for character construction and user-authored parts
before the asset decision above. The KayKit room geometry remains useful
independently of its character packs.

The [LPC character viewer](../design/components/lpc-viewer/viewer.html) provides
layer composition, four facing views, animation inspection and local imports.
Its [authoring contract](../design/components/lpc-viewer/README.md) defines the
tested sheet layout, body compatibility and attribution workflow. This remains a
proposed presentation format; it does not change the production asset protocol.
