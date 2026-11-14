# The Hearth: complete local gameplay client

Open [`index.html`](index.html) directly in a modern browser. No development
server, installation, account, or live Urbit ship is required. The thread preview
runs the same file. Start by creating a traveler, then use **Explore**, **Character**,
**Pack**, **Realms**, **Craft**, **Build**, and **Journal**.

This is the implemented **client-side simulation** of the core game design. It
uses KayKit environments, CozyRic players, and Duelyst monsters. Combat, inventory,
production, puzzles, builders, policies, travel, trading and recovery mutate real
local state; they are not static mockup screens. Real multiplayer and authority
remain explicit stubs. Prototype balance is centralized in `catalog.mjs` and is
not a final game-design decision.

## Try these loops

1. Create a character. Pick one of eight editable templates, a home biome, and a
   modular appearance. **Character → Appearance** previews eight directions and
   animations, edits rig-compatible parts, and imports a custom sprite sheet.
2. Click **Enter your keep**, then select the core vault and interact. Withdraw
   supplies, deposit valuable cargo, inspect provenance, or visit the rune arcade.
3. **Realms** shows six biomes, their exclusive materials, policy revision and
   rejected cargo. Acknowledge full-loot risk, travel, gather a resource, and return.
   The surviving physical cargo earns a personal expedition milestone.
4. **Craft** selects a station. A job reserves exact ingredient lots, can be
   cancelled, and completes into the station's lootable inventory. Take the output.
5. **Build** opens an exterior, keep or dungeon draft. Select/place/rotate pieces,
   paint terrain, link doors, create rooms, configure monsters and puzzle seals,
   undo/redo, validate, export/import, and publish. Furnishings consume owned items;
   structural pieces consume materials. Keep recovery entries and doors reachable.
6. Descend the well. Select a monster and use actions 1–8. Range, cover, mana,
   stamina, windup, recovery, typed damage, effects, durability and defeat apply.
   Fire areas are marked on the floor before impact. Chests, locks and mimics are
   finite stateful encounters. The four puzzle kinds also run as escape seals.
7. Approach the trader. Edit quantities on both sides, confirm your revision,
   simulate the trader's confirmation, then acknowledge the replication receipt.
   The world remains live while trading.
8. **Journal → Simulation controls** exercises disconnect/reconnect, an incoming
   attacker, a CozyRic PvP rival, host loss, pending cargo recovery, policy changes,
   event-gap recovery, positional correction, and raids. These controls are
   deliberately labelled simulations. Real peer traffic is not being generated.

WASD/arrows move relative to the camera; Shift runs. Click the ground to pathfind,
select a landmark/actor to inspect it, and use its interaction button. **E** uses
the nearest object; Escape stops walking. Touch users can hold the directional
buttons. Panels do not pause simulation clocks. **Settings** exports/imports saves,
resets the local world, and controls sound, motion and chunk boundaries.

## Persistence and failure behavior

A single item ledger records every backpack, equipment slot, display, station,
vault and death cache. Quantities and provenance are conserved across transfers.
The vault alone is protected. Foreign death and escape surrender forfeit all
carried and worn possessions, including gear brought from home. Host recovery
restores control; disputed cargo stays inaccessible until a separate simulated
receipt settles it. Old layouts cannot respawn stolen possessions.

The client autosaves to local storage when available. Restricted embedded previews
or quota exhaustion may leave the session in memory; **Export save** remains
available and the storage status reports that condition. Imported custom images
are included in the save. The PNG contract is 48 px cells, 8 direction rows,
1–6 frames per row, a (24,42) feet anchor, and a 2 MB file limit. One imported clip
is reused for actions that have no separate imported animation. It never changes
collision, reach or ratings.

WebGL uses Three.js **0.180.0** from a pinned CDN import. All game art is embedded.
If the 3D module or scene cannot load, an interactive 2D sprite/map renderer keeps
menus, movement and the simulation usable. This is a local application fallback,
not a substitute for the future cross-ship asset transport.

## Implementation and build

- `catalog.mjs`: prototype content and balance.
- `engine.mjs`, `actors.mjs`, `inventory.mjs`, `combat.mjs`, `commerce.mjs`,
  `production.mjs`, `puzzles.mjs`, `challenges.mjs`, `building.mjs`: local host rules.
- `adapter.mjs`: durable local intent, acknowledgement/outcome distinction,
  deduplication, command sequencing, epoch fences, save/reload and gap recovery.
- `world.mjs`: world/map identity, collision and bounded terrain descriptors; reuses
  the previously tested chunk streamer in `design/experiments/exterior-world/`.
- `controller.mjs`, `renderer.mjs`, `sprites.mjs`, `ui.mjs`: pathfinding, streamed
  Three.js scenes, layered sprite compilation, accessible controls and panels.
- `PLAN.md`: requirement-by-requirement coverage.
- `BACKEND-HANDOFF.md`: authoritative integration and performance-loop work.
- `ASSETS.md`, source manifests and `licenses/`: pinned sources and notices.

Rebuild from the already verified sources:

```sh
/usr/bin/python3 clients/game/build_assets.py  # requires Pillow; only for art changes
python3 clients/game/build.py
node --test clients/game/engine.test.mjs clients/game/adapter.test.mjs
npm test
```

`build_assets.py` verifies source digests, normalizes anchors/directions, embeds
model dependencies and writes `assets/art.json`. `build.py` bundles the native ES
modules and art into the portable HTML. It does not modify the existing Urbit
reference client or deploy anything. It currently reuses the existing verified
KayKit Dungeon/Poly Haven source pipeline under `design/experiments/lpc-cozyric/`.
No LPC characters are shipped in this client.

The browser battery uses Playwright and Chromium, on a `file://` URL, without a
server:

```sh
# Use an installed Playwright module; set paths if they are not on module search paths.
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
CHROMIUM_PATH=/usr/bin/chromium node clients/game/browser-check.mjs
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
CHROMIUM_PATH=/usr/bin/chromium node clients/game/browser-extra.mjs
```

Results and desktop/mobile screenshots are written to `test-results/`. Fixture
setup isolates combat/recovery edge cases; tested mutations use actual UI
controls. The long initial journey walks through doors and between interactions
without fixture teleportation. Browser checks currently target Chromium desktop
and a 390 px responsive viewport; physical Android/iOS and Safari are not claimed
as verified.

Validation on 2026-11-14: **42 automated tests passed** (31 client rules/adapter,
6 chunk-streaming, 5 existing repository contracts), plus **25 browser checks**
with no reported browser errors. The browser runs include actual art, authored
room links, combat, production, trade, full-loot death, recovery, save/reload,
terrain editing, responsive layouts and renderer fallback. See
[`browser-report.json`](test-results/browser-report.json) and
[`extra-report.json`](test-results/extra-report.json) for the recorded journeys.

## Shared exploration mode

`?network` opens the compact [network exploration scene](../../docs/hybrid-exploration.md)
when this bundle is served from an authenticated home ship origin. The installed
standalone entry is `/apps/dungeons/network`. It reuses selected character art and
the sprite anchor/direction contract, with independent deterministic movement
rules shared with Hoon. The rich local world, combat, vaults and puzzle behavior
remain a local prototype; they are not included in visitor snapshots.
