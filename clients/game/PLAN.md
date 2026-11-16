# Complete local client implementation plan

Goal started 2026-11-14: deliver a complete clickable client implementing the
mechanics and interfaces in `docs/game-engine.md`, `docs/visual-design.md` and the
client-facing parts of `docs/architecture.md`. KayKit environments, CozyRic player
characters and Duelyst monsters are selected. Balance numbers remain prototype
rules. Real multiplayer, authenticated authority and cross-ship synchronization
are deferred behind explicit adapters; local demonstrations must not claim them.

Work stays under `clients/game/` and asset sources dedicated to this client. The
existing `clients/web/`, `code/`, network/performance tooling and in-progress
performance measurements are not replaced. The current checkout is shared with
that work; no branch switch, backend deployment or unrelated commit is needed.

Implementation order:

1. **Audit and contract:** record the asset decision; make this coverage ledger;
   define data catalogs, saved-state version and a typed local command/event seam.
2. **Rules and persistence:** implement a deterministic local host simulation,
   single ownership ledger, transactions, explicit RNG/time, receipts, bounded
   logs, persistence and import/export validation. Test critical invariants.
3. **Playable shell:** build the selected art pipeline, streaming exterior,
   linked keep/dungeon interiors, character creator, HUD, movement, targeting,
   inventory/equipment, encounters, loot and progression.
4. **Whole game loop:** add biome travel, production, builders, provenance and
   policies, trade/raid/death/recovery flows, all shared puzzles and editors.
5. **Coverage and journeys:** exercise every row below through rules and UI;
   verify mobile/desktop, reload and edge cases; expose the built client in the
   conversation and document the later backend/performance handoff.

Status codes: pending, implemented, verified, or transport stub. A row is not
complete merely because a menu or static mockup exists.

| ID | Design requirement and acceptance | Status |
|---|---|---|
| C01 | Create/name a character; eight editable archetypes; all 24 ratings; fixed point budget, floors/caps and live derived pools | verified — creation/Character; 8-template rule fixtures and browser creation |
| C02 | CozyRic layered appearance; rig-compatible parts, skin/hair/outfits, eight-facing animation preview; validated local asset import | verified — Appearance; modular layers, 8 directions, PNG import/reload browser checks |
| C03 | Seven equipment slots; one/two-hand and dual-wield rules; ownership, capacity, stat and activity checks; equipment bonuses separate from training | verified — Pack; hand/ownership/capacity/reservation rule fixtures |
| C04 | Use-based training, deduplicated outcomes, diminishing/capped gains; ability unlock/mastery; respec preserves training | verified — Character; distinct allocation/training/mastery, per-opponent receipts and budget tests |
| C05 | Unified player/monster actor and action rules; range, line of sight, costs, windup/recovery, hit/block/crit/mitigation, effects, defeat and receipts | verified — action bar/Encounter; LOS, simultaneous kills, area evasion and PvP fixtures/browser combat |
| C06 | Sentinel, archer, adept, stalker, slime, mimic and guardian behaviors; limited perception; encounter budget and phase controls | implemented — seven bounded roles, editable spawn budget, hidden perception, split and boss phases |
| C07 | Equipment, consumables, buffs/debuffs, charges/cooldowns, durability and decorative trophies with provenance | verified — Pack/effects; consume timing, renewal/poison clocks, durability and live-source bans |
| C08 | Finite idempotent chest loot; locks, traps, puzzle conditions and mimics | implemented — dungeon chests, needle lock trap, mimic reveal, finite loot and guardian condition |
| C09 | Trees/rocks/resources, doors, water, lights, wells, traps and furniture with independent art/collision/interaction data | verified — scene components and terrain collision; gather/interact/door/browser journeys |
| C10 | Six biome worlds and exclusive resource families; basic travel always available; distinct visual treatment and depletion states | verified — Realms; six exclusive catalogs, biome terrain/tints, finite harvest and respawn records |
| C11 | Foreign acquisition carried physically; settled-return personal milestone; gifts alone cannot unlock advanced construction | verified — foreign harvest/return browser journey; gift-bypass rejection fixture |
| C12 | Exact-lot refining/crafting; reservation, cancellation and one-time completion; lineage retained; output in lootable station inventory | verified — Craft; exact reservations, cancellation, finite completion, capacity and lineage tests |
| C13 | Exterior and fortress grounds share one map and scale; region-derived ownership/build permissions | verified — continuous exterior coordinates with derived fortress permission region |
| C14 | Spatially linked keep doors and dungeon/well entrances; shared interior scale; usable return/recovery paths | verified — keep/well/room links and recovery paths; physical entrance/browser fixtures |
| C15 | Incrementally loaded extensive exterior; bounded scene/data caches and resource cleanup; revisioned collision/placement data | verified — 9 active/24 cached chunks; 24-view browser resource retirement and existing streamer tests |
| C16 | Exterior/grounds builder: terrain, walls/gates, keep structures, stations, collision, footprint, rotations and placement validation | verified — Build exterior; terrain, structural placement, rotations, bounds and recovery-path checks |
| C17 | Interior/dungeon builder: rooms, furniture, chests, doors, monsters, traps, puzzle/arcade placement and configuration | verified — Build interiors; owned furniture, new dungeon, configured escape seal/bound doorway and physical room-link browser journey |
| C18 | Drafts, undo/redo, export/import, validation and publish revision; occupancy/raid layout rules; no loot duplication from layout restores | verified — draft undo/redo, publish revision/raid guards, blueprint ownership and door-ID remapping |
| C19 | Visitor and creator bans independently editable; provenance includes issuer, definition creator and transitive input creators | verified — Journal → policies; independent lists and bounded transitive provenance fixtures |
| C20 | Travel preflight rejected-item list and policy revision; admission revalidation; no confiscation; vault preparation route | verified — Realms preflight and vault preparation; rejected cargo retained in rule fixtures |
| C21 | Live ban scenario: unusable gear loses bonuses, new mutations refused, ejection/recovery preserves resolved outcomes | verified — Simulation policy changes; gear/buff suppression and reconciliation fixtures |
| C22 | In-person backpack trade; quantities/provenance, reservations, bilateral revision confirmations and atomic exchange | verified — in-person trade UI journey with quantity reservations and bilateral confirmation |
| C23 | Trade remains vulnerable; death-before/after-commit ordering; pending replication cannot duplicate or restore cargo | verified — trade/death order fixtures; decided ownership remains pending replication without rollback |
| C24 | Foreign full-loot death includes brought/worn/acquired items; corpse claims once; respawn/recovery does not restore old loadout | verified — foreign death/respawn browser journey and cargo-loss fixtures; no restored departure gear |
| C25 | Displays/furniture/consoles lootable; structures distinct; vault alone protected and unavailable to visitors | verified — raid theft and vault browser journeys; live display/furniture/console ownership |
| C26 | One ownership ledger across raid snapshots; vault/display atomic movement and reservations; structural edits pinned while occupied | verified — raid/publish fixture; snapshots do not recreate stolen possessions |
| C27 | Memory, sliding tiles, circuit routing and tactical board share one deterministic runtime in arcade and escape modes | verified — all four arcades solved through UI; same runtime used for escape seals |
| C28 | Puzzle parameters, deadlines/attempts, hints, receipts, bound doors; no client solved flag or arbitrary downloaded code | verified — bounded solvers/input validation, deadlines, receipts and configured bound doors |
| C29 | Escape suspension rule, visible surrender/full-cargo forfeiture, timeout, persisted challenge and host-disappearance recovery | verified — escape deadline/surrender fixtures; persisted challenge and host-recovery UI paths |
| C30 | Responsive RuneScape-like panels, selection/provenance detail, action feedback, controls and readable pending/confirmed/corrected states | verified — full-screen landscape-first shell with docked panels; explicit explore/inspect/combat/build modes; outcome feed for pending/accepted/rejected/corrected; `browser-ux.mjs` |
| C31 | Versioned command envelope, serialized local adapter, deduplication, event ordering/gap recovery and durable pending intent | verified — ACK/outcome, dedup/replay, epoch/revision fences, gap fallback and persistence tests |
| C32 | Multiplayer participants, admission handshake, cross-player state, replication and host-failure scenarios explicitly simulated | transport stub — labeled local peer/host/PvP/raid controls; no real cross-ship traffic |
| C33 | Asset IDs/manifests, anchors, animation metadata, provenance/licenses and loading fallback; art does not determine rules | verified — pinned source digests, anchors/clip metadata, actual art frames and missing-3D fallback |
| C34 | Save/reload, validated save and blueprint import/export, local reset, settings, keyboard/touch and documented browser support | verified — autosave/export/import/reset; custom sprite and terrain reload; keyboard, pointer, analog-stick and action-wheel touch, Escape-cascade controls; installable PWA when served over HTTPS |
| C35 | End-to-end journeys: create → explore → foreign harvest → return → craft/build; fight/loot; trade/death; raid/vault; all puzzles; builder publish/reload | verified — 50 automated tests and 37 browser checks, including authored rooms, actual sprite content, an emulated landscape touch phone and the touch action wheel |

Actual Urbit transport, remote-scry deployment, cross-ship durability, phone-native
clients and real network throughput are backend/release work. The local adapter
will expose equivalent intent/outcome states without modifying protocol 1 or
claiming that browser validation is a security boundary. The later backend pass
should port fixtures to authoritative rules and use the existing performance
experiments, rather than choosing final tick rates from this simulation.

## Implementation record

The five planned phases are implemented under `clients/game/`. `index.html` is
the portable clickable client; `README.md` lists the routes and controls. The
selected assets and original notices are in `ASSETS.md` and `licenses/`.

Rule evidence: `node --test clients/game/engine.test.mjs clients/game/adapter.test.mjs`.
Browser evidence: `browser-check.mjs`, `browser-extra.mjs`, and their JSON reports
under `test-results/`. The original repository's `npm test` also passes. The
existing backend generator was exercised in an isolated temporary copy so the
concurrent performance work and generated desk files were not overwritten.

“Implemented” for C06/C08 means the full mechanic and UI are present, with
shared-rule tests and representative browser journeys; it does not claim an
exhaustive playthrough of every enemy/loot/configuration combination. All balance
numbers, authored encounter choices and cosmetic fit remain available for
playtesting. Backend, real peer authority and production performance work remain
the explicit next phase described in `BACKEND-HANDOFF.md`.

## UX refinement (2026-11-14)

`UX-PLAN.md` records the audit and the interaction decisions that followed. The
refinement changed presentation and input only: rule modules, the save schema,
ownership/provenance, the durable intent adapter, chunk streaming and the explicit
multiplayer stubs are unchanged. `presentation.mjs` predicts outcomes for the UI
(and is unit tested against the engine) but grants no permission.
