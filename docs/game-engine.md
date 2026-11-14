# Game engine: requirements and proposed rules

The requested equipment, progression, items, monsters, chests, environment,
fortress/keep structure, six world biomes, foreign-resource progression, player and
item-creator bans, risky backpack trading, shared puzzle/minigame tooling, raidable
homes, protected vault, and remote-scry sprites are requirements. Numbers,
archetypes, resource examples, recipes, combat cadence and detailed resolution
policies below are proposals to test, not settled balance decisions.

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
item instance (ID, original issuer, definition creator, crafting lineage, current
owner, durability if enabled, affixes, location). Transfers preserve provenance. Cosmetic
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

## World biomes and resources

Each ship's world has one primary biome. Biome is independent of zone kind and
interaction scale: an Arctic Tundra world can contain a fortress, keep and caves.
The six required world types are below. Resource names and visual cues are initial
content proposals; every biome should offer something other worlds need.

| World type | Proposed distinctive resources | Construction/production uses | Visual cues |
|---|---|---|---|
| Arctic Tundra | Frost crystal, insulating fur, coldwater oil | Cooling, insulation, cold-resistant equipment | Snow, low scrub, ice shelves, pale blue stone |
| Mountain | Structural granite, iron ore, mineral coal | Foundations, reinforcement, smelting | Cliffs, scree, exposed veins, conifers |
| Desert | Glass sand, mineral salts, sunstone | Windows, preservatives, heat-focused equipment | Dunes, mesas, sparse scrub, warm stone |
| Rain Forest | Dense hardwood, binding resin, medicinal orchids | Beams, adhesives, healing compounds | Layered canopy, broad leaves, roots, wet paths |
| Prairie / River Valley | River clay, flax, grain | Bricks, cloth/rope, food and fermentation | Grasses, meandering water, reeds, fertile banks |
| Swampy Marshland | Bog iron, peat, reactive fungi | Tools, fuel, catalysts and toxins | Shallow pools, mud, moss, twisted trees |

Common starter supplies can spawn locally, but distinctive material families do
not all spawn in one world. Advanced recipes must require multiple biome-exclusive
families, not merely quantities obtainable by grinding at home. Example recipes:
a reinforced keep uses Mountain granite, Rain Forest beams and Prairie clay;
an alchemy lab uses Desert glass/salts, Marshland catalysts and Tundra cooling
crystal. No biome should be permanently unable to start an expedition.

Proposed progression loop: starter camp/vault and basic travel gear -> leave home
-> harvest, raid or trade for foreign resources -> return carrying them -> refine
at fortress stations -> build/upgrade/craft -> venture farther. Give every biome
an accessible route to other ships and enough free/basic travel equipment to avoid
a circular requirement to construct a portal from resources found beyond it.

**Leaving your own world is required for construction progression.** Imports are
physical backpack cargo, not a remotely credited account. To keep inbound gifts
from bypassing that requirement, proposed building-tier unlocks also require a
completed foreign expedition in which that character acquired a required material
by harvest, raid or in-person trade. Materials remain tradable; the expedition
milestone is personal. Return/safe deposit resolves the milestone once. Its exact
tiers and frequency are open balance choices. An NPC in your own world selling
all exclusive materials must not substitute for exploration.

Harvest lots record issuing ship, source biome/node, quantity and event/receipt ID.
Refining and crafting consume exact lots and produce bounded quantities with
retained lineage; splitting/merging stacks conserves quantities. Require inputs
and station capabilities, reserve inputs, then complete once or release an
uncommitted reservation. Start by resolving outputs into the station's lootable
inventory: a production queue is not another protected vault. Host-authoritative
depletion/respawn and recipe versions constrain generation in cooperative play.
Keep biome changes out of normal progression so rerolling the same world cannot
farm every biome; later migration rules must preserve origin history.

## Zone hierarchy and interaction modes

Replace the earlier flat "home interior" zone with **fortress** and subtypes.
There are three top-level kinds: exterior, fortress and dungeon. A fortress has
**grounds** and **keep/home interior** subtypes, with distinct spatial behavior:

| Kind / subtype | Spatial role | Scale and interaction mode |
|---|---|---|
| Exterior | The world's traversable outdoor map | Outdoor movement, terrain, harvesting and combat |
| Fortress / grounds | A bounded buildable region of that same exterior map | Exactly the exterior mode; walls, structures and production stations |
| Fortress / keep | The home/keep interior entered through a keep door | Interior room-scale movement, furniture and close interaction |
| Dungeon | Caves, wells, ruins and constructed dungeon rooms | Same scale/input conventions as keep interiors; encounters and puzzles |

The fortress boundary is an ownership/build-permission overlay on outdoor
coordinates. Walking across it does not load a separate map or change movement
scale. It grants building rights, not automatic combat or theft protection.
A structure item placed there supplies a building footprint; a keep structure
contains a **keep door** that maps outdoor coordinates to an interior entry point.
A keep must be spatially associated with a fortress structure, not a disconnected
menu screen. A well/cave entrance similarly enters a dungeon.

Fortress grounds are the crafting, alchemy and manufacturing hub: workshops,
forges, processing stations, supply storage, walls and structure placements.
The keep contains living/decorative space, valuable displays, arcade consoles and
the **core vault**. The keep is raidable; valuable does not mean protected.
Ordinary outdoor stores and indoor containers remain lootable under their access
rules. Locked doors and containers are obstacles, not invulnerability.

A world has a stable ID, owner, biome and policy revision. A map has a mode,
published layout revision, entrances/exits, asset manifest and authoritative
collision/interaction data. Region records identify fortress grounds; interior
records identify their keep/dungeon kind and door links. An actor has one map
position, with any region membership derived from it, rather than duplicate
exterior and fortress positions. Keep and dungeon scenes share coordinate units,
interaction reach and control conventions within the interior mode. Numeric tile
sizes, zoom and exact outdoor-to-interior art proportions remain art decisions.

Visiting another ship starts an admission/session handshake. Door transitions
within its world retain the same session and inventory authority. Store entry,
exit, logout and recovery points; never erase an occupied interior by moving its
keep structure. Layout revisions and door-removal rules preserve a usable exit
for an active visit or invoke the published recovery path.

## World access and item-creator bans

Owners can maintain two independent policies: **ban visiting ships/players** and
**ban items generated by a named ship/user**. A user ban denies that ship's
characters entry to the owner's world, including its dungeons, fortress and keep.
An item-creator ban denies matching goods even when carried by an otherwise
welcome trader. These are local world rules, not network-wide deletions.

Policy checks apply to equipped items, backpack lots, nested containers, loot,
trade offers, crafting inputs/outputs and placement. Item details distinguish
current owner from original issuer and definition creator. Trading, renaming,
reskinning, repairing or restacking must not replace those identities. Proposed
anti-laundering rule: crafted/refined outputs also inherit their material and
component creators, so melting banned gear cannot wash away the ban. Validate a
bounded provenance graph/creator set; missing, contradictory or over-budget
proof is refused pending resolution rather than silently treated as clean.

Before travel, show the destination's policy revision and rejected item list.
The traveler must leave rejected items at home, for example in their vault, or
choose another destination. Refuse entry with the original cargo intact; never
auto-delete or confiscate banned goods. Check again on admission and before each
relevant mutation, because an earlier preflight is not an authorization token.
Only request cargo/provenance needed for admission, never the home vault inventory.

Proposed live-policy behavior: an owner ban suspends new actions/offers and begins
controlled ejection/reconciliation. Already resolved death, loot and trade results
stand; unresolved transfers follow their durable phase. A newly banned item already
present is unusable and excluded from trade/crafting/display until removed to its
owner's home or held in inaccessible recovery custody. That custody cannot be used
as normal storage. Recompute bonuses so banned gear cannot keep boosting stats.
An item ban does not grant immunity or cancel already queued combat consequences.
Ban actions themselves cannot seize a visitor's belongings or roll back an agreed
trade. A policy revision plus authoritative ordering makes these races testable.

Bans limit the spread of unwanted generated items, but do not prove economic
fairness. Hosts still validate item budgets, recipes and provenance; players can
control dishonest runtimes or additional identities. This remains a cooperative
network with local moderation, not a global anti-cheat guarantee.

## Backpack trading and expedition risk

Trading is **character to character, in person, from their backpacks**. Both must
be alive, in interaction range in the same scene, and admitted under its policy.
No remote vault offers, mailbox delivery or network auction house is implied.
Resources are quantity-bearing lots; gear and decorative objects are instances.
Worn equipment must be moved into the backpack before offering it.

Proposed interaction: request trade -> inspect both offers and provenance -> both
confirm the same offer revision -> authoritative exchange -> receipt. Any offer
change clears both confirmations. Reserve offered quantities so they cannot also
be consumed, dropped, crafted or offered elsewhere. Recheck capacity, eligibility,
range, policy and life state at commit. Closing a pending dialog is a cancel
request; it cannot reverse a decision already committed by the host.

**A trade dialog grants no safety or invulnerability.** A host or another player
can attack and kill a trader. On death in another world, the character's current
backpack contents **and equipped gear** become lootable, including possessions
brought from home, acquired resources and completed trade receipts' actual items.
Do not protect cargo merely because its origin predates the visit. The home vault
remains safe because its contents were never carried into the expedition.

Serialize death against the trade decision: death before commit aborts the trade
and drops the victim's still-owned items; commit before death changes ownership
first, then drops what the victim now owns. Reserved offers are not protected
from death. A committed exchange may remain pending replication, so its durable
decision, not a stale client inventory, determines the death drop. Every instance
or lot quantity can belong to only one backpack, offer reservation or death cache.

Show the full-loot risk before entering a foreign world and within the trade UI.
Disconnect is not an escape from combat or a reason to restore departure cargo.
Reconcile the authoritative expedition ledger before returning surviving items;
uncertain items stay pending instead of appearing both at home and in a corpse.
Recovery restores player control, not an old loadout. Respawn location, corpse
expiry, combat logout grace and starter re-equipment are still balance decisions.

## Fortress and keep raids; the vault is protected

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
Start with one shared encounter/raid session per fortress for the first slice;
simultaneous traders and raiders in it still compete for one item. Foreign-world
deaths expose carried and worn items as specified above. Raid hours, defender
presence, building damage, home-world death penalties and replenishment remain
open balance decisions. Taking a placed structure item must first resolve its
occupied interior and door dependencies; it cannot delete visitors or its vault.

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
rules: a visible surrender option restores control at home and forfeits the
current expedition cargo/loadout to a host-side loot cache, like the foreign-world
death rule; a deadline also resolves the trap. This prevents puzzle surrender from
becoming a protected route to export trade goods or starting equipment. Persist
challenge state through disconnects.
A home-side recovery policy restores control if the host disappears without
minting disputed loot. Validate creator puzzles for a reachable solution within
bounded work; disallow arbitrary downloaded code in the initial editor. Keep
hidden answers and reward seeds off public asset manifests.
