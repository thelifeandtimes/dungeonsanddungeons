# The Hearth: complete local gameplay client

For real shared exploration, open `/apps/dungeons/play` on your authenticated
home ship and follow the [three-ship guide](../../docs/shared-playtest.md).
That mode reuses this client's environments, renderer and phone interface with
the validated multiplayer movement map. The portable bundle's `?network` option
also opens it when served from an authenticated ship origin. The rich local
gameplay below continues to use `LocalAdapter` and its existing save key.

Open [`index.html`](index.html) directly in a modern browser. No development
server, installation, account, or live Urbit ship is required. The thread preview
runs the same file. Start by creating a traveler, then open the menu with the ☰ tab
on the right edge: **Nearby**, **Hero**, **Pack**, **Realms**, **Craft**, **Build**,
**Journal** and **Settings**. The interface is designed first for **landscape
phones**: the world fills the screen, the HUD floats over it, secondary controls
(menu, map/zoom, keyboard help) collapse into small side tabs, and panels dock beside
the world so it stays live and usable.

**Install on a phone (PWA).** Served over HTTPS (for example `tailscale serve`), the
page is an installable web app: in iOS Safari use Share → **Add to Home Screen**
and launch it from the icon for full-screen play. A service worker caches the page
and the pinned Three.js modules so an installed game can start offline; game saves
remain in that app's own local storage (an installed iOS app does not share storage
with Safari, so use Settings → Export / Import save to move a character). Opening
the file directly (`file://`) still works and skips the service worker.
Interaction modes and their rationale are recorded in [`UX-PLAN.md`](UX-PLAN.md).

This is the implemented **client-side simulation** of the core game design. It
uses KayKit environments, CozyRic players, and Duelyst monsters. Combat, inventory,
production, puzzles, builders, policies, travel, trading and recovery mutate real
local state; they are not static mockup screens. Real multiplayer and authority
remain explicit stubs. Prototype balance is centralized in `catalog.mjs` and is
not a final game-design decision.

## Try these loops

1. Create a character: a name, one of eight discipline cards and a home biome are
   enough. Appearance and the 24 ratings are optional disclosures. **Hero →
   Appearance** previews eight directions and animations, edits rig-compatible parts,
   and imports a custom sprite sheet.
2. Tap the keep, then tap it again (or press its action button) to enter. Select the
   core vault and open it. Withdraw supplies with the quantity stepper, compare gear
   before equipping, inspect provenance, or visit the rune arcade.
3. **Realms** shows six biomes, their exclusive materials, policy revision and
   rejected cargo. Acknowledge full-loot risk, travel, gather a resource, and return.
   The surviving physical cargo earns a personal expedition milestone.
4. **Craft** selects a station. A job reserves exact ingredient lots, can be
   cancelled, and completes into the station's lootable inventory. Take the output.
5. **Build** enters build mode for an exterior, keep or dungeon draft. Your traveler
   waits; the world shows the draft. Pick a piece from the palette and a green/red
   ghost previews snapped position, rotation (R), validity and cost; click to place
   (touch: tap to preview, tap again to place). Select pieces to move, rotate,
   configure or remove them; paint terrain; link doors and rooms; undo/redo
   (Ctrl+Z / Ctrl+Y); and publish. The draft and its live status survive switching
   panels. Furnishings consume owned items; structural pieces consume materials.
6. Descend the well. Hold the action button, drag to **Attack**, keep dragging out
   to Strike, Shield bash, Aimed shot or Ember burst and release (or press 1–8).
   The nearest visible foe is targeted when nothing is selected. The target
   frame shows health and the enemy's windup; area attacks are marked on the floor.
   Each action in the wheel shows its cost, cooldown, range or missing gear. Range, cover,
   mana, stamina, windup, recovery, typed damage, effects, durability and defeat apply. Chests, locks and mimics are
   finite stateful encounters. The four puzzle kinds also run as escape seals.
7. Approach the trader. Edit quantities on both sides, confirm your revision,
   simulate the trader's confirmation, then acknowledge the replication receipt.
   The world remains live while trading.
8. **Settings → Simulation workbench** exercises disconnect/reconnect, an incoming
   attacker, a CozyRic PvP rival, host loss, pending cargo recovery, policy changes,
   event-gap recovery, positional correction, and raids. These controls are
   deliberately labelled simulations. Real peer traffic is not being generated.

**One rule in every mode: tap or click to select, tap the same thing again (or tap
the action button / E / Space) to act.** Tapping the ground walks there; drags never
walk. WASD/arrows move relative to the camera and Shift runs; on touch, drag the
analog stick (push to its edge to run).

**Action wheel.** The round action button opposite the stick does the current primary
action on a quick tap (open, enter, trade, gather, or your last attack on a selected
foe). Hold it and the wheel opens: drag to an intent — **Items**, **Gather**,
**Attack**, **Interact**, **Support** — and that intent's specific actions fan out
beside it (attacks by melee/ranged/magic, nearby resources, nearby things to use,
guard/heal/cure/hide, carried consumables); keep dragging onto one and release.
Releasing back in the middle cancels. A long press without dragging, or a tap when
there is nothing to use, leaves the wheel open for tapping; Q opens it from the
keyboard. Every leaf shows the same readiness hints as before, and the engine still
accepts or rejects the intent.

T cycles nearby targets, 1–8 use actions directly, and Escape steps back: stop
walking → close the wheel or menu → clear the selection → close the panel. Walking
cancels your own windup, so a ground tap mid-windup asks for a second tap. The mode
chip names the current mode (exploring, inspecting, combat, building, escape
challenge) and how to leave it. Every non-movement command appears in the outcome
feed as sending, acknowledged, pending, accepted, rejected (with the reason) or
corrected. Panels do not pause simulation clocks. **Settings** exports/imports
saves, resets the local world, controls sound, motion and chunk boundaries, and
holds the separate developer simulation workbench. The OS reduced-motion preference
is honored.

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
  Three.js scenes with hover/selection/destination/range rings and builder ghosts,
  layered sprite compilation, the game-screen HUD, interaction modes and panels.
- `presentation.mjs`: read-only predictions for the UI (verbs, reach, action
  readiness, gear comparison, placement validity, draft cost). The engine still
  validates every intent.
- `PLAN.md`: requirement-by-requirement coverage.
- `BACKEND-HANDOFF.md`: authoritative integration and performance-loop work.
- `ASSETS.md`, source manifests and `licenses/`: pinned sources and notices.

Rebuild from the already verified sources:

```sh
/usr/bin/python3 clients/game/build_assets.py  # requires Pillow; only for art changes
python3 clients/game/build.py
node --test clients/game/engine.test.mjs clients/game/adapter.test.mjs clients/game/presentation.test.mjs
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
PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs \
CHROMIUM_PATH=/usr/bin/chromium node clients/game/browser-ux.mjs
```

Results and desktop/mobile screenshots are written to `test-results/`. Fixture
setup isolates combat/recovery edge cases; tested mutations use actual UI
controls. The long initial journey walks through doors and between interactions
without fixture teleportation. `browser-ux.mjs` covers interaction modes,
cancellation, collapsible trays, the action wheel (driven with real CDP touch
input: hold, drag to an intent, drag out to an action, cancel in the middle, tap
mode), build-mode isolation and previews, outcome states, and an emulated
844 × 390 touch landscape phone plus a 390 × 844 portrait fallback. Browser checks
target Chromium; physical Android/iOS devices and Safari are not claimed as verified.
`python3 clients/game/make_icons.py` redraws the home-screen icons (standard library
only); `build.py` also writes `manifest.webmanifest` and `sw.js`.

Validation on 2026-11-14 after the trays / action wheel / PWA pass: **50 automated
tests passed** (31 client rules/adapter, 8 presentation, 6 chunk-streaming, 5
repository contracts), plus **37 browser checks** (20 + 5 + 12) with no reported browser errors. The browser runs include actual art, authored
room links, combat, production, trade, full-loot death, recovery, save/reload,
terrain editing, responsive layouts and renderer fallback. See
[`browser-report.json`](test-results/browser-report.json),
[`extra-report.json`](test-results/extra-report.json) and
[`ux-report.json`](test-results/ux-report.json) for the recorded journeys.
