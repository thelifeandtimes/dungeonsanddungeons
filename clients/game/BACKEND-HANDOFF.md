# Backend handoff after the complete local client

This client and its selected assets were integrated from feature/client-ux at
43d6c3e, followed by the preserved mobile UX/action-wheel/PWA work.
It coexists with clients/web/ and the protocol-1 Hoon exploration nexus;
its local adapter is not connected to those ships. Prototype balance and local
save schema are not a production wire protocol. The separate
[shared Hearth mode](../../docs/shared-playtest.md) now uses the same renderer,
environment models and phone interface with an actual Grubbery/WebRTC adapter.
Its public projection renders only the protocol's movement grid and actors;
it does not expose this local prototype's inventory or hidden state.

## What the client already supplies

- A complete intent-to-outcome interface and a clickable view for each mechanic.
- Pure rule functions with explicit time and seeded RNG; transaction rollback on
  rejected intents; bounded command receipts, logs, provenance and puzzle work.
- A single ownership ledger and fixtures for reservation, trade/death ordering,
  full-loot expedition loss, immutable layouts versus live possessions, policy
  updates and inaccessible recovery custody.
- Persistent intent envelopes: ID, sequence, session epoch and expected actor
  revision. Transport acknowledgement never applies a gameplay mutation. Exact
  retries replay the receipt; altered IDs, stale epochs and revisions are refused.
- Snapshot fallback for missing ordered events. Scene assets/collision, render
  frames, and gameplay clocks are separate; chunk and sprite caches are bounded.
- Shared puzzle inputs/validators, map modes, physical door links, monster budgets,
  character imports, equipment/appearance separation and semantic art metadata.

## Integration boundaries beyond the exploration slice

1. **Freeze portable fixtures, not browser internals.** Translate accepted and
   rejected scenarios in `engine.test.mjs` and `adapter.test.mjs` into the shared
   protocol fixture format. Include canonical state/receipt deltas and rule
   versions. Port their invariants to the pure Hoon rule layer. The browser
   simulation is a behavior reference, not trusted authority.
2. **Session and command writer.** Resolve the installed Grubbery nexus through
   the player's own ship. Authenticate identity, admit one active expedition,
   reserve the departure loadout, pin layout/policy/asset revisions, and serialize
   durable decisions. Live inputs go to the destination-leased simulator; correlate
   live outcomes separately from checkpoint commits. Keep durable phase records
   before yielding on peer I/O.
3. **Home/host delegation.** Keep one live simulator per admitted encounter and
   validate its checkpoint history at the destination nexus. Keep the home vault private.
   Revalidate policy and bounded provenance on admission and relevant mutations.
   A returned cargo ledger, not the departure snapshot, determines survival.
4. **Ownership and transfers.** Implement durable offer revisions, reservations,
   bilateral confirmation, commit decisions and replication receipts. Serialize
   trade and death against the same ledger. Recovery may restore control before
   cargo settlement; never invent a restored backpack from an old snapshot.
5. **World and asset streaming.** Replace the deterministic local chunk provider
   with revisioned map/collision records. Publish immutable asset bytes before
   their manifests. All cross-ship sprite bytes use remote scry through the home
   ship; deliver validated bytes to the client over its authenticated local
   channel. Reuse the existing bounded scheduler, cancellation, digest/dimension
   checks, cache and missing-art fallback.
6. **Real participants and raids.** Replace the labeled local trader/rival/host
   controls with admitted players and filtered events. Pin the structural raid
   revision while reading the same live item ledger. A local actor's full JSON
   must never be sent wholesale to a visitor: the local demo contains all stand-in
   worlds, actors and answers so it can simulate them.
7. **Recovery and compatibility.** Persist transfer/puzzle phases through host
   restart, reconnect and migration. Test epoch fencing, late receipts, duplicate
   clients, policy races, incomplete downloads and old/new framework combinations.
   Final schema migrations and durable receipt retention belong to this pass.

## Next networking boundary

The prior optimization loop is stopped. Keep its
[benchmark summary](../../experiments/performance-2026-11-14/README.md) as historical
evidence, not an active harness or a timing guarantee for this client.

The approved next design separates live host simulation from destination Grubbery
validation and checkpoint commits. A fourth flow sends incremental committed
expedition state over Ames from the destination nexus to each player's home nexus.
The destination grants one simulator lease/epoch per encounter; the owner can be
offline as a player while their ship remains the durable authority. Client-hosted
handoff requires a validated checkpoint, an explicit final tick and epoch fencing.
A raider simulator's access to hidden state and ordering power remains a trust
tradeoff, not something authentication or replay automatically solves.

Use the pure local rules, explicit clock/RNG, intent adapter and existing fixtures
as the starting point. Preserve local mode for deterministic regression tests.
Implement and measure one boundary at a time: live movement, bounded checkpoints,
home replication, then simulator handoff/recovery. Test correctness before latency;
report live acceptance, durable commit and home application separately. See the
[next experiment plan](../../docs/performance-experiments.md). These network and
simulator-leasing mechanisms now exist in the exploration adapter; the local
gameplay engine still needs the additional authority and ownership work above.

Client-only rendering measurements are separate: the browser battery exercises
24 distant positions, checks bounded GPU resources, and verifies responsive
layouts and a missing-renderer fallback. It is not a network capacity claim.

## Explicit limits of this implementation

No authenticated peer admission, real multiplayer state, remote-scry acquisition,
server authority, durable cross-ship decisions, cryptographic economic fairness,
mobile-native packaging or production deployment is claimed. Those are the
requested next phase. Local browser validation and saved-state JSON are convenient
review tools and are not a security boundary. Gameplay content and balance remain
prototype choices; the client implements the required systems with a finite
starter dungeon and a large deterministic exterior rather than an authored
commercial campaign.
