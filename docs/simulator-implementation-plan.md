# Hybrid exploration implementation plan

Active implementation goal, 2026-11-14. This implements the approved live/durable
split in a small exploration encounter. It does not promote the proposed combat,
economy, progression or puzzle designs into a production protocol.

## Acceptance contract

- A player uses their home ship to enter a foreign world. The world ship remains
  online while its owner's browser can be absent. An admitted visitor can hold
  the single simulator lease; the returning owner can join and take over through
  a committed, fenced epoch transition.
- Established browser peers exchange ordered intents and host-approved outcomes
  over authenticated WebRTC data channels. Authentication and SDP exchange go
  through the home and destination Grubbery nexuses over Ames. A channel opening
  or transport ACK is not a game acceptance or a durable commit.
- Small deterministic movement rules are shared through portable fixtures and
  independent JS/Hoon implementations. Destination Hoon replays bounded input
  batches from the committed checkpoint, verifies the resulting state, and rejects
  invalid epochs, sequence gaps, impossible movement and incompatible versions.
- Live tick, destination committed tick and home applied revision are visible
  separately. Unsaved age, input queues, checkpoint batches and signaling buffers
  are bounded. Persistence failure pauses progress; it cannot create an unlimited
  speculative history.
- Destination Grubbery sends committed expedition changes to each home Grubbery
  over Ames with durable retry, deduplication and application acknowledgments.
  Home state is a replica during the expedition. No inventory is duplicated or
  fabricated; this slice has no transferable cargo or combat mutations.
- Reconnect/reload recovers the exact session and pending durable request. Lost
  simulator recovery starts from the latest committed checkpoint; a controlled
  handoff commits the final tick before changing epoch. Old simulator messages
  cannot mutate the new epoch.
- The selected client assets and local game remain available. Network mode uses
  only its admitted scene and participant state. Cross-ship file bytes still use
  remote scry exclusively; validated home bytes use Eyre response caching.
- Three existing isolated fakes remain running at their existing private HTTPS
  endpoints. No changes to Urbit core, Gall, pinned Grubbery, unrelated ships or
  general networking. Machine-specific lifecycle/configuration stays outside Git.

## Work sequence

1. **Baseline and contracts** — inspect source, runtime and concurrent UX work;
   freeze protocol limits, maps and fixtures; record plan and baseline checks.
2. **Deterministic simulation** — implement bounded live rules, batch replay,
   duplicate receipts, epoch fencing, replica reconciliation and unit fixtures.
3. **Durable Grubbery boundary** — add a persistent application writer, admission,
   leases, checkpoint replay, authenticated signaling, home replication/outboxes,
   migration/reload handling, and actual Hoon tests on the pinned runtime.
4. **Live client** — connect the imported client through a network adapter;
   implement peer connection/session binding, simulator loop, bounded buffering,
   pause/recovery, handoff and remote-scry selected art. Keep local mode intact.
5. **Actual three-ship battery** — owner absent, two visitors, owner return,
   handoff, abrupt simulator loss, duplicate/reordered messages, reload/reconnect,
   invalid inputs, persistence stalls and concurrent art failures/loading.
6. **Measurements and review** — record connection setup separately from live
   acceptance, participant application, durable commit and home replication;
   summarize distributions, failures, queue bounds and cold/warm conditions.
   Build/test, update setup/dependency/protocol docs, push and update PR 2.

## Test progression and performance loop

Correctness gates each larger trial. Start with deterministic fixtures and a
small real three-ship browser trial. Measure live input-to-simulator outcome and
last-participant application using application messages (not STUN candidate RTT).
Compare checkpoint intervals with the same workload and bounded unsaved limit.
Only then compare transport alternatives/relay paths where an actual endpoint is
available. Retain reproducible drivers plus concise measured summaries, not a
second collection of scratch performance variants. Do not describe mocks, a local
fake network or a tailnet-only trial as public Urbit/Internet performance.

The first implementation can use the compact exploration map already validated
in Hoon; exterior/fortress share one map and keep/dungeon use the same interior
scale. Selected artwork must not define collision. The rich local client's other
worlds, actors, vaults and challenge answers never become a visitor snapshot.

## Progress and dependencies

- [x] Clean integration baseline `f0fc6f6`; `master` remains `f063477`.
- [x] Existing PR 2 CI passes. Imported client snapshot is `43d6c3e`.
- [x] Concurrent UX work remains isolated in `feature/client-ux`; do not overwrite
  its uncommitted rendering/controller/UI changes.
- [x] Record this plan and the acceptance boundary.
- [x] Portable protocol, deterministic JS/Hoon fixtures and bounded recovery:
  14 identical portable scenarios pass in JS and actual Hoon; 10 Hoon replay and
  32 control and 5 migration assertions pass. Eighty-one JS tests pass across
  the project.
- [x] Real two-ship durable admission/checkpoint/home-replica smoke: 11 checks
  from ~bud to ~nec, including forged claims, duplicates and committed return.
- [x] Persistent nexus and real peer replication/signaling tests.
- [x] Browser networking, current assets and handoff/reconnect behavior.
- [x] Three-ship correctness: 30 final browser checks; two 200-move cadence
  comparisons plus three-participant confirmation; actual runtime restart,
  expired-lease refusal and exactly-once recovery.
- [x] Final documentation, review package and reproducible commands.
- [x] Final runtime handoff: after the repeated 0.6.20 restart hit an interrupted
  lifecycle-manager stop, owner-authorized operator reconciliation and normal
  managed startup restored the same destination pier. The original failed trial
  remains recorded. The retained checkpoint received an expired-lease refusal;
  a fresh 11-check cross-ship smoke passed. All three 0.6.20 applications and
  login pages now respond over the existing HTTPS mappings, with no pending
  hybrid requests, crashed/skipped fibers or owed framework work. Sourceport
  remains an independent device check; the lifecycle-manager defect remains open.
- PR publication and CI are tracked on [PR 2](https://github.com/thelifeandtimes/dungeonsanddungeons/pull/2);
  measured evidence is in [the qualification report](../experiments/hybrid-2026-11-14/README.md).

If a step is blocked, continue independent code, fixtures, documentation or local
qualification from the remaining steps. Record the concrete blocker and its
impact; request intervention only when no useful authorized work remains.
