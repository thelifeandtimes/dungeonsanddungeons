# Proposed Grubbery architecture

Requirements and game-design choices are in [game-engine.md](game-engine.md).
This replaces the initial standalone `%dungeons` Gall-agent proposal: implement
our game as a **dungeons nexus inside `%grubbery`**, distributed as its own app
desk. Grubbery supplies the process/storage framework; our code owns game rules.
The dependency evidence and current limits are in [grubbery-research.md](grubbery-research.md).

## Components and authority

- **Pure Hoon rules:** actor/item/zone types, action validation, combat,
  progression, crafting, trade/death ordering, puzzle transitions and invariants. Explicit RNG/time inputs make
  transitions replayable. No transport dependencies in this layer.
- **Game nexus:** session admission, durable state, command serialization,
  scheduling, receipts, permissions, migrations and peer communication.
- **Asset service:** publish immutable sprite packs, resolve manifests, remote
  scry acquisition, validation, cache and bounded prefetch queues.
- **Client adapters:** authenticated HTTP plus event streams through the player's
  own ship. Web, Android and iOS share schemas and fixtures; each renders locally.
  Grubbery's routes/stream APIs need an adapter, not an assumption that a nexus
  behaves like a separate Gall agent in `@urbit/http-api`.

A visiting player's client sends intent to their home ship; that ship contacts
the destination game's admitted session. The destination owns zone, encounter,
loot and puzzle outcomes. The home ship owns durable character progression,
protected vault and final inventory. At admission, reserve one active expedition
per character, reserve the whole departure backpack/loadout, pin its revision and
delegate encounter/inventory control to the destination. This includes items
brought from home, not just newly acquired loot. Prevent home-side changes or
reuse of those items during delegation; in-world equip/trade/craft changes still
run through the host's writer.
Session epochs fence stale hosts and duplicate clients on recovery; unresolved
possessions remain pending. Player control recovery is separate from accepting
rewards or restoring departure cargo. Death and completed trades can legitimately
remove that cargo; reconcile the final ledger before releasing surviving items.

## Suggested nexus data layout

These are **app-relative proposed paths**, not existing Grubbery API routes:

```text
/main.sig                  command writer / dispatcher
/state/world               biome, drafts, maps, fortress regions, keep-door links
/state/ownership           mutable item/lot ledger, equipment and death caches
/state/policies            banned visitors/creators, policy revision and receipts
/state/provenance          issuance/crafting lineage and verification results
/state/production          harvest depletion, recipe jobs and input reservations
/state/trades              offer revisions, confirmations and commit decisions
/state/characters          trained ratings, equipment, resource state
/state/vault               owner-only protected items
/state/sessions            admissions, epochs, delegated cargo and command receipts
/state/challenges          puzzle/minigame progress and completion receipts
/state/transfers           durable item handoff state
/state/outbox              messages awaiting peer acknowledgments
/public/manifests          approved world and asset descriptors
/assets/packs              sprite bytes, represented as data grubs
/ui/requests               bounded short-lived request handlers
/cache                     bounded remote manifests and sprite packs
```

Start with one serialized game writer for all mutations; make rule transitions
small and bounded. A fiber is not an independently parallel server CPU. Do not
hold the writer while awaiting a peer or loading art: persist a phase/outbox entry,
yield, and return the correlated response to the writer. Do not model each tile,
stat or animation as its own process. Split encounter ownership only after
profiling establishes a need and the consistency boundary is explicit.

Use the loader's preservation/migration declarations for every persistent subtree.
Fibers rebuild on reload; durable records, not a suspended local continuation,
must explain how to resume transfers and puzzles. Separate ephemeral requests from
saved gameplay. Keep a bounded event/receipt log and snapshots; define retention
before pruning retry IDs or historical assets still referenced by active sessions.

## Permission boundary

Owner commands, admitted visitors, public asset readers and internal workers have
different rights. Declare the minimum external roads in the app's `weir.json` and
peer-facing roads in `groups.json`, following the pinned framework. The shell
permission process is part of installation. Resolve aliases rather than hardcode
one shell/desk path; fail admission if the expected protocol is absent.

Grant peers only a typed command inbox and filtered session updates. They cannot
write raw inventory/world state, select arbitrary runtime paths, or enumerate the
vault. Check both framework-provided sender identity and game session membership.
Treat a signed remote noun as authenticated but untrusted data: validate shape,
size, rule version and semantic bounds. Hosting your own world does not make your
peer's arbitrary Hoon or JavaScript safe to execute.

## Biomes, regions and construction

World `biome` selects one of `arctic-tundra`, `mountain`, `desert`, `rain-forest`,
`prairie-river-valley`, or `swampy-marshland`. Biome is independent of map mode.
Exterior and fortress grounds use outdoor mode; keeps and dungeons use interior
mode. Fortress grounds are bounded regions of an exterior map, not duplicate
maps. A placed keep structure and its door link exterior and interior spawn
coordinates. Use one authoritative actor position and derive region membership.

Store immutable recipe versions, resource-family requirements and biome origin
with harvest lots. Construction and production reserve/consume physical inputs
under the game writer. A completion creates output once with ingredient lineage;
reloads cannot rerun an issuance. Validate recipe coverage so no primary biome
supplies every required material for advanced construction. Personal expedition
milestones proposed in the game design require a foreign session acquisition and
settled return; remote gifts alone cannot grant that progression flag.

Structure moves/removal, door edits and active visitors must share the same layout
revision rules. A region boundary changes build permissions without changing
interaction scale. The vault is protected storage, not a flag covering its entire
keep, fortress or production queues.

## Admission policy and provenance

Keep `bannedVisitors` and `bannedItemCreators` distinct and version the policy.
Authenticate visitor identity, validate the full delegated cargo manifest and its
item/lot lineage, and record the policy revision with admission. Evaluate all
containers and equipment before permitting world effects. Do not trust a
client-supplied creator string or allow a transfer to reissue an item under a
clean origin. A provenance record names issuer, definition creator, stable item
ID and input lineage for derived goods; custody changes are separate events.

Proposed lineage checks apply bans transitively to crafted outputs and conserve
resource quantities through split/merge operations. Put limits on graph size and
verification work; over-limit or unverifiable goods are ineligible, not accepted
by truncating their ancestry. Cache validation by digest, rule version and policy
revision. Creator bans are local moderation: authenticated provenance still cannot
prove an issuer honestly generated a balanced item.

A policy update is ordered with gameplay. Revalidate on entry, trade/loot, equip,
craft and placement, including materialized bonuses/effects. Block new uses of
newly banned items and reconcile their removal/custody; suspend and eject banned
visitors without manufacturing a death or confiscation. Previously committed
trade/death decisions remain binding. Uncommitted operations revalidate against
the new policy. Do not let a ban cancel damage already resolved or cause recovery
to restore an earlier inventory. Keep transition receipts for reconnect.

## Remote-scry sprite pipeline

All **cross-ship sprite bytes** use remote scry. Clients obtain fetched bytes from
their own ship over authenticated HTTP (or their validated local device cache).
They do not need to implement Ames. Locally owned source assets need no remote
self-scry. Do not silently substitute remote HTTP URLs or Grubbery peek payloads
for sprite transfers when a namespace read fails.

1. Publisher produces small zone-scoped atlases plus a manifest. Each entry names
   publisher, actual remote-scry path/case, digest of bytes, size, MIME, dimensions,
   atlas coordinates and schema version. Publish bytes before advertising entries.
2. The admission/control exchange identifies an exact manifest revision; a keep
   subscription can announce later revisions. Remote scry has no implicit latest.
   Pin active scenes to their manifest; update them at a safe transition.
3. Fetch biome terrain, nearby actors, visible equipment and fortress structures
   first. Crossing a fortress boundary reuses the outdoor pack. Approaching a keep
   door or cave prefetches its interior/dungeon entrance pack next; deeper rooms and
   cosmetics are low priority. Cancel/reprioritize prefetch on route changes.
4. Show placeholders immediately while remote reads complete. A small bundled
   neutral renderer lets the player see collision/selection affordances even if
   custom art fails. Authoritative map/collision data must be ready before entry;
   missing decorative art must not freeze command processing.
5. Bound simultaneous fetches and bytes, validate decoded dimensions and digests,
   deduplicate in-flight requests, cache on ship and device, and retry with a
   deadline/cancellation. Retain packs referenced by active revisions. Use an
   explicit byte digest; Grubbery's ject identity also incorporates mark/health.
6. Keep public sprite data separate from unrevealed layout, puzzle solutions,
   vault contents, spawn secrets and reward seeds. Prefetching must not disclose
   fog-of-war data. Generic sprite art may be public without exposing its placement.

Use the pinned framework's `grow`/`keen` service adapter. It publishes under the
`%grubbery` agent's namespace, not a fictional `%dungeons` agent. Discover or
verify exact paths with a two-ship byte comparison; do not derive them from an
HTTP endpoint. Culling cannot recall copies already cached by peers. Pack
retention/republication must preserve references used by visits already admitted.

## Commands, events and reconnect

A command envelope carries protocol version, command ID, character/session ID,
session epoch, expected revision and typed intent. Sender identity comes from
transport, not that envelope. Results include accepted/rejected status, reason,
authoritative revision/turn and resulting events. Distinguish transport ack from
accepted gameplay outcome. Deduplicate after reconnect and restart.

Clients animate immediately and may predict a bounded local movement preview.
They reconcile to host events; no predicted hit, loot, puzzle success, vault move
or level-up is final. Apply snapshot plus ordered deltas, detecting gaps; fall
back to a fresh snapshot when history expires. Reconnect with an acknowledged
revision and pending command IDs. Mobile background/resume is a normal reconnect.

Choose cadence only after [network experiments](network-experiments.md). If
scheduled turns work, queue at most the next action, include telegraphs and expose
pending intent. Speed changes action recovery within caps, not how frequently a
client may send packets. If results are too slow, retain the same rule protocol
with explicit submit-and-resolve turns. Never use client timestamps as authority.

## Cross-ship ownership

Item IDs contain origin and issuance ID; transfer IDs and expedition IDs are
stable. The source reserves a loot item, offers it, and records receiver readiness.
It then commits source removal and repeatedly sends the commit receipt. The
receiver activates the item once and acknowledges. Duplicate/out-of-order
messages and reloads re-enter the persisted phase, never mint a second item.
Aborting requires agreement that commit did not occur; a timeout alone cannot
release a reservation once the peer might have committed. Partitions can leave
items pending. Escaping a puzzle never implicitly completes an item transfer.

Pin layout and rules but consult the live ownership ledger before every loot
claim. Never clone real displayed possessions into an expedition snapshot.
Authorized rollback of a development pier is not a valid economy operation.
This is a cooperative-host protocol; ship owners can alter their own runtime.
Receipts help correctness/provenance but cannot make dishonest hosts trustworthy.

## Trade, death and inventory settlement

All characters trading in a scene share its host writer. Record a stable trade ID,
versioned bilateral offer, reserved item IDs/lot quantities, participant session
epochs, policy revision and both confirmations. Offer edits clear confirmations.
No trade can reference remote vault inventory. The host checks range, life state,
capacity, ownership and provenance at the decision point.

One durable host decision exchanges both legs or aborts both. Register delegated
inventory authority before play; a home ship cannot revoke an item's reservation
unilaterally while its host may have committed a trade. Project the decision into
both inventory ledgers with idempotent receipts. Cross-ship replication is not
instantaneously atomic: unresolved outcomes remain pending and unusable on home
ships until reconciled. Do not compose a barter from two independently final
one-way transfers, which can strand one side's consideration.

The same writer orders combat deaths relative to a trade decision. Before commit,
a death aborts the offer and puts still-owned carried/equipped items in a death
cache. After commit, apply the ownership exchange first and construct the death
cache from the resulting inventory, even if a client missed the trade receipt.
Loot claims consume cache entries once. Transport retries, reconnect and user
cancellation cannot undo a committed decision. Live-policy changes may abort an
uncommitted trade, but never rewrite committed ownership.

For visitors leaving or recovering after host failure, settle the delegated cargo
ledger, not a saved pre-visit backpack. Keep unresolved losses/transfers reserved
while recovering player control. A dishonest host can still lie about its ledger;
this protocol addresses cooperative consistency, not trustless adjudication.

## Delivery sequence

1. Pin Grubbery, Vere, pill and OS Kelvin; boot two fakes; build a tiny game nexus.
2. Prove authenticated command/notification round trips and exact-byte remote
   sprite reads while measuring latency. This precedes committing to turn speed.
3. One room per ship: equip a character, visit, move, fight one monster, raid one
   displayed item, return it home; prove the vault remains inaccessible.
4. One puzzle definition works in an arcade and as a trap, including surrender,
   host disconnect and reload. Add exterior/home/dungeon transitions and prefetch.
5. Add foreign-biome gathering and construction inputs, creator-ban admission,
   and a two-character backpack trade interrupted by combat/death. Prove quantity
   conservation and that neither a trade nor a ban restores lost cargo.
6. Run identical contracts on web, Android and iOS. Expand templates and content
   after this slice, then qualify a controlled real-ship pair for actual latency.

## Implemented hybrid experiment boundary

The [hybrid exploration slice](hybrid-exploration.md) implements admission, a
leased client simulator, deterministic movement checkpoints and committed home
replicas. Live browser input/outcomes use authenticated WebRTC; admission,
signaling, leases and durable checkpoints use home/destination Grubbery over
Ames. Its compact encounter and fixed health do not implement the proposed
cargo delegation, combat, inventory settlement or hidden-state systems above.
The original action-response protocol remains available as a separate baseline.
