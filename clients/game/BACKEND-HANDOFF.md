# Backend handoff after the complete local client

This client is deliberately isolated from the ongoing network/performance work.
It does not alter `clients/web/`, protocol 1, Hoon rules, running piers, or the
performance branch. The existing architecture documents remain proposals where
marked. Prototype balance and local save schema are not a new production wire
protocol.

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

## Replace the local host adapter in this order

1. **Freeze portable fixtures, not browser internals.** Translate accepted and
   rejected scenarios in `engine.test.mjs` and `adapter.test.mjs` into the shared
   protocol fixture format. Include canonical state/receipt deltas and rule
   versions. Port their invariants to the pure Hoon rule layer. The browser
   simulation is a behavior reference, not trusted authority.
2. **Session and command writer.** Resolve the installed Grubbery nexus through
   the player's own ship. Authenticate identity, admit one active expedition,
   reserve the departure loadout, pin layout/policy/asset revisions, and serialize
   typed intents. Return correlated authoritative outcomes. Keep durable phase
   records before yielding on peer I/O.
3. **Home/host delegation.** Implement authoritative movement, encounter AI,
   production and puzzle clocks at the admitted host. Keep the home vault private.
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

## Use the existing performance improvement loop

Use the checked-in performance experiment/report workflow and the active
performance-testing branch as the source of truth for harness configuration.
Do not copy observed browser timings into Hoon tick or batching decisions.

For each backend slice:

1. Capture the relevant branch/framework/runtime/desk/protocol revisions and a
   baseline with the existing harness.
2. Implement one authority or transport boundary; preserve the same behavior
   fixtures and input sequence.
3. Run correctness and recovery fixtures before throughput experiments. A faster
   path that duplicates items, drops durable decisions or leaks vault data fails.
4. Measure p50/p95/p99 accepted-outcome latency separately from HTTP acknowledgement;
   command queue depth, writer occupancy, event backlog, snapshot frequency, cache
   hit/miss and remote-scry bytes; cancellation and reconnect behavior under load.
5. Apply one measured improvement, rerun the comparable workload, record regressions
   and keep the result only when the correctness gates and evidence support it.
6. Exercise the same client journeys against the backend adapter. Keep the local
   adapter available for fast development and deterministic regression fixtures.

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
