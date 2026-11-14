# Game engine: requirements and proposed rules

The requested equipment, progression, items, monsters, chests, environment,
three zone types, shared puzzle/minigame tooling, raidable homes, protected vault,
and remote-scry sprites are requirements. Numbers, archetypes, combat cadence,
and penalties below are proposals to test, not settled balance decisions.

## Characters and equipment

A character has an ID, owning ship, appearance, progression, inventory, equipment,
resource pools, effects, position, and current activity. Use the same actor schema
for players and monsters; an input controller supplies player commands or AI
commands. Keep actor identity separate from the client's connection.

Equipment slots: head, chest, legs, feet, hands/wrists, main hand, off hand.
Gloves, bracers, wrists and gauntlets initially share one hands/wrists slot.
A one-handed weapon occupies either permitted hand; a two-handed weapon reserves
both. Shields and spell focuses occupy off hand; dual wield requires an ability.
Equipping atomically checks slot conflicts, item ownership, stat requirements,
capacity, and activity restrictions. No duplicate equipment/inventory references.
Additional cosmetic layers can be rendered without granting extra stats.

Separate an item definition (art, capabilities, stat modifiers) from each owned
item instance (ID, provenance, durability if enabled, affixes, location). Cosmetic
appearance does not decide collision, attack reach, or authority.

## 24 advancement ratings

All characters share these 24 ratings. At creation, allocate a fixed point budget
above minimum floors, with caps and a live preview. Selecting an archetype fills
out that allocation; players can edit it. The quick-start UI highlights a few
ratings and hides the full editor behind Customize.

Resource ratings buy capacity; current HP, mana and stamina are changing pools,
not extra advancement stats. Percentages, cooldowns and damage are derived from
ratings with explicit caps/diminishing returns. Equipment/effects add modifiers
after trained values; persist the trained values separately.

| # | Rating | Meaning and proposed training source |
|---|---|---|
| 1 | HP / Vitality | Maximum health; meaningful encounter survival |
| 2 | Defense | Physical damage mitigation; resisting physical attacks |
| 3 | Magic | Spell potency; effective spell use |
| 4 | Ranged attack | Bow/thrown-weapon potency; ranged combat |
| 5 | Melee attack | Close-quarters potency; melee combat |
| 6 | Speed | Movement/action recovery within caps; active traversal/combat |
| 7 | Intellect | Spell efficiency and learned ability complexity; study/discovery |
| 8 | Stamina | Physical resource capacity; exertion in encounters |
| 9 | Mana | Magical resource capacity; effective magic expenditure |
| 10 | Accuracy | Hit reliability; attacks against meaningful opposition |
| 11 | Evasion | Avoidance; successful movement/dodges |
| 12 | Block | Shield/parry effectiveness; timed defensive actions |
| 13 | Critical chance | Frequency of critical outcomes; precision attacks |
| 14 | Critical power | Additional critical effect; successful critical attacks |
| 15 | Warding | Magical mitigation; resisting spells |
| 16 | Fortitude | Poison, bleed and physical-control resistance; relevant encounters |
| 17 | Resolve | Fear, silence and mental-control resistance; relevant encounters |
| 18 | Recovery | Out-of-combat recovery and recovery-effect efficiency; rest/support |
| 19 | Perception | Trap/hidden-object detection; scouting |
| 20 | Stealth | Detection avoidance; successful sneaking |
| 21 | Luck | Bounded loot-quality influence; exploration milestones |
| 22 | Carry capacity | Encumbrance allowance; expeditions with meaningful loads |
| 23 | Craftsmanship | Gear/decor crafting and repair quality; valid crafting recipes |
| 24 | Alchemy | Potion/food preparation and potency; valid consumable recipes |

Training is use-based but awarded for validated outcomes, not button spam.
Encounter challenge, repeated-target limits, diminishing returns, and daily/session
budgets need playtesting. Luck uses milestone awards rather than reroll spam;
damage farming, self-inflicted wounds and friendly trades must not generate
unbounded progression. The host issues outcome receipts; the home ship applies
each receipt once. This assumes cooperating hosts, not a cheat-proof economy.

Progression has three layers: trained ratings, ability unlocks/mastery, and gear.
An overall advancement budget plus diminishing returns makes specialization
meaningful; experimenting remains possible through inexpensive early respecs.
Respec allocated points without erasing earned practice. Exact floors, starting
budget, growth curves and respec cost are intentionally unchosen.

## Eight quick-start archetypes

These are editable templates, not permanent classes or exclusive skill trees.

| Archetype | Starting focus | Starting play pattern |
|---|---|---|
| Warrior | Melee, HP, Defense | Sword and shield, reliable frontline attacks |
| Guardian | Block, Defense, Resolve | Protect allies, hold doorways, absorb pressure |
| Ranger | Ranged, Accuracy, Perception | Bow, scouting and distance management |
| Rogue | Stealth, Evasion, Critical chance | Dual blades, flanking and disengaging |
| Mage | Magic, Mana, Intellect | Staff, elemental attacks and resource management |
| Warden | Magic, Recovery, Warding | Healing, cleanses and protective wards |
| Battlemage | Melee, Magic, Stamina | One-handed weapon and focus, hybrid combos |
| Artificer | Craftsmanship, Alchemy, Intellect | Consumables, traps and deployable tools |

All templates must pass the same starting-budget validator. Start play with a
name, appearance and template; defer detailed optimization until after the first
room. Permanent templates must not be required to understand all 24 ratings.

## One combat system for PvE and PvP

Actions define targets, range, line of sight, costs, windup, recovery, tags,
effects and interruption rules. The pure resolver validates and applies an action
in authoritative order. PvP permissions and team relations are encounter inputs;
they do not select a separate combat implementation.

Use typed damage/effect tags, bounded resistance, timed buffs/debuffs, dispels and
stack policies. A clear pipeline is: validate -> spend cost -> hit/block/evasion
-> damage/heal -> mitigation -> effects -> defeat/rewards. Log authoritative RNG
outcomes and their rule version. Clients never roll their own loot or hit result.
Simultaneous outcomes and tie ordering must be deterministic; test mutual kills.

Monster definitions reuse stats, equipment, abilities, inventory and effects.
Creators choose bounded behaviors and an encounter budget. Size, movement mode,
resistances and boss phases are explicit components. AI reads the same permitted
world view as its actor; it cannot discover concealed players by reading the
whole host state. Proposed examples:

- **Shield sentinel:** blocks from the front, telegraphs a bash; flank or stagger.
- **Bone archer:** seeks distance and cover; close the gap or break line of sight.
- **Ember adept:** spends mana on a visible area attack; interrupt or evade it.
- **Cave stalker:** ambushes from concealment; perception and light expose it.
- **Mire slime:** applies slow/poison and splits once; cleanse or focus damage.
- **Mimic:** a chest-shaped actor with an inspect tell; same combat after reveal.
- **Rune guardian:** changes resistance at phase boundaries; puzzle switches can
  remove a ward through the same effect system used by combat.

Avoid a monster fiber or network event per animation frame. One encounter
controller schedules bounded AI decisions and hands them to the same resolver.

## Items, loot containers and environment

Initial item families: equipment; food/potions with buffs or debuffs; decorative
loot/trophies. Define duration, stack rules, charges, consumption time and
cooldowns. Damage-over-time and healing-over-time use authoritative schedules.
Decorative loot records its origin dungeon and raid receipt for display.

Treasure chests and loot boxes are world containers with ID, position, capacity,
access/lock rules, opened state and a versioned loot table. Opening/claiming is an
idempotent command. Generate a finite result once per allowed opening; retrying,
reloading, or two players opening together cannot reroll or duplicate it. Some
chests are puzzle-locked, some trapped, some mimics. Paid loot boxes are outside
this proposal; these are found or earned game containers.

Trees, rocks, doors, water, lights, wells, traps and furniture are world entities
with render, collision, interaction and optional destructible/harvestable
components. Rendering assets never supply their authoritative collision rules.
Trees/rocks can provide cover and resources, with host-controlled depletion and
respawn. A well can be a portal into a dungeon, not a fourth zone type.

## Three zone types

1. **Home interior:** decorating, displays, arcade consoles, social visits and
   raids. The only blanket item protection is the vault.
2. **Exterior world map:** traversal, trees/rocks, landmarks, encounters and
   entrances to homes/dungeons or portals to other ships.
3. **Dungeon:** caves, wells, cellars, ruins and constructed rooms; encounters,
   traps, treasure and puzzles.

A zone has an owning ship, stable ID, type, published layout revision, spawn/exit
points, adjacency/portals, asset manifest and interaction rules. Terrain/building
geometry is distinct from item instances. Visiting another ship starts an
admission/session handshake. Entering a cave on the same ship is a zone transition,
not a second player identity. Store logout/recovery locations explicitly.

## Homes are raidable; the vault is protected

**Any item out on display can be taken**, including decorative trophies, gear,
consumables, furniture items and an arcade console placed as an item. Do not add
an opt-in protection flag to displays. Walls/terrain and structural portals are
construction data, not displayed possessions. This distinction must be clear in
the builder UI. A locked chest adds gameplay resistance, not vault immunity.

The vault is an explicit protected inventory. Its contents cannot be targeted,
looted or remotely enumerated by visitors. Depositing/withdrawing/displaying an
item changes its one authoritative location atomically. Freeze vault/display
moves affecting a raid's reserved items; the owner cannot make stolen loot vanish
mid-transfer by redecorating or restoring an older layout.

Pin structural layout for an active raid, but use a **shared live ownership
ledger** for possessions. A published layout must never respawn a stolen item.
Start with one raid session per home; simultaneous visitors in that session still
compete for one item. Worn gear, death drops, raid hours, defender presence,
building damage and replenishment remain open balance decisions.

## One puzzle/minigame runtime

A minigame definition has `kind`, rule version, parameter schema, asset manifest,
input schema, deterministic transition/validator, and completion rules. An
instance holds seed, participant IDs, progress, start/deadline, attempt budget,
status and reward/exit policy. The client renders and sends inputs; it cannot
assert `solved=true`. The host validates a transcript or each bounded input.

The same definition can run as an arcade session (score/fun) or an escape challenge
(bound to a raid and a door). Suggested first kinds: rune sequence/memory,
sliding tiles, circuit routing, and turn-based tactical board puzzles. Defer
frame-perfect timing games until latency measurements justify them. Intellect or
Perception may purchase a hint; neither trusts a client-provided solution.

When triggered, an escape challenge changes the actor to `puzzle-bound` and locks
the relevant route. The host suspends combat targeting that participant under a
published rule; challenges cannot be used as an instant combat immunity exploit.
Completion emits a single receipt that unlocks the bound door or awards the score.
A stale receipt cannot unlock another raid's door. Concurrent arcade users each
have their own session. Removing/stealing the console does not erase an active
session or strand its participants.

Trap escape is gameplay confinement, never a permanently stuck account. Proposed
rules: a visible surrender option returns home and forfeits unbanked raid loot;
a deadline also resolves the trap. Persist challenge state through disconnects.
A home-side recovery policy restores control if the host disappears without
minting disputed loot. Validate creator puzzles for a reachable solution within
bounded work; disallow arbitrary downloaded code in the initial editor. Keep
hidden answers and reward seeds off public asset manifests.
