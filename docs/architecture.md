# Proposed architecture

## Authority and transport

Each ship runs a `%dungeons` Gall agent. It owns its dungeon layout, published
revision, visitors, monsters and local inventory. A client authenticates with its
own ship through Eyre; that ship communicates with the destination agent through
Ames. Clients never need another player's ship login code.

Use JSON commands, snapshots and revisioned events as a shared contract. Web,
Android and iOS implement transport adapters and renderers. Urbit owns rule
validation; clients may animate immediately but reconcile to accepted state.
Eyre supports pokes, subscriptions and reads; native adapters must implement
cookie authentication, channel acknowledgments, reconnect and resubscription.

## First game engine

Propose a top-down tile grid and turn-based actions. Movement, combat and loot
resolve as commands, not frame ticks. Rendering and interpolation stay on devices.
Start with a browser canvas and ordinary UI controls; choose native rendering with
each mobile owner after the protocol demo. Do not share a browser engine merely
to share rules: keep canonical rules in the backend and portable test fixtures.

A pure Hoon rule core consumes state plus a validated action and produces state
plus events. The Gall wrapper handles identity, persistence and networking.
Keep randomness explicit in recorded resolution events. Monsters are bounded data
(stat budgets, behaviors, drops), not player-supplied executable code.

## Building and raiding

Owners edit a draft then publish an immutable dungeon revision. Active expeditions
pin a revision so edits cannot move a wall under a visitor. Begin with one active
raid per dungeon; define concurrent raids after the first working loop.

Private house storage and raid-exposed treasure are separate. Proposed default:
only deliberately exposed treasure is stealable. Layout and monster budgets,
escape conditions, death penalties and replenishment remain gameplay decisions.
The destination ship validates visitor movement, combat, loot and exit. Owner-only
commands must check authenticated sender identity; never trust a JSON ship field.

## Cross-ship treasure

Give every item an origin ship and unique issuance ID; every transfer has a stable
ID and persisted status. A source reserves an item before offering a transfer.
The receiver durably records the offer, the source commits removal, then the
receiver activates the item on a commit receipt. Retry all messages idempotently;
record receipts and reconcile after restart. Never release a reservation solely
on timeout when a peer might already have committed. Partitions can leave treasure
pending. This is a protocol to implement and test, not an atomic transaction
provided by Urbit.

The MVP trusts participating ship owners. They control their own runtime and can
forge gameplay or roll back state. Receipts prevent accidental duplication in
cooperative implementations; they cannot establish a cheat-proof global economy.
A competitive economy would need an agreed adjudicator or stronger consensus.

## Offline and reconnect

An unavailable host cannot accept new raids. Show cached dungeon previews with an
explicit stale indicator. Reconnecting clients fetch a fresh snapshot and resume
from its revision; command IDs prevent accidental duplicate actions. Pending
transfers survive disconnects. Persist versioned agent state with migration tests.

## First vertical slice

1. Two distinct fake identities exchange an authenticated agent message.
2. Each owns one room; owner can place walls and publish a revision.
3. A web player visits the other ship and moves using validated commands.
4. One treasure moves home, including retry/disconnect/restart cases.
5. Android and iOS render the same fixtures and perform the same loop.

Before expanding: test unauthorized edits, invalid movement, duplicate commands,
loot contention, stale revisions, and transfer interruption at every phase.

## References

- https://docs.urbit.org/build-on-urbit/tools/js-libs/http-api-guide
- https://docs.urbit.org/urbit-os/kernel/eyre/external-api-ref
- https://docs.urbit.org/urbit-os/kernel/gall/gall-api
