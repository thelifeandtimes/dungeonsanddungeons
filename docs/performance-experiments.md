# Closed performance experiment and next measurement boundary

The November 14 application-overhead experiment is stopped. Its retained
[benchmark summary](../experiments/performance-2026-11-14/README.md) distinguishes
the sustained comparison, short screens, synthetic controls, loading failures
and unmeasured cases. Scratch variants, raw logs and diagnostic-only harnesses
have been removed. This is not an active twelve-hour run.

## Contract carried forward

- No modifications to Vere, Arvo, Gall or the pinned Grubbery framework.
- Cross-ship file bytes use Ames remote scry of published immutable revisions.
  No HTTP/Iris fallback or remote Grubbery payload peek supplies those bytes.
- Browser-to-home HTTP is allowed. Eyre's authenticated response cache serves
  validated local bytes; it does not retrieve foreign assets.
- Device cache, home application cache, runtime namespace cache and Eyre response
  cache are distinct. Clearing one does not prove the others are cold.
- Invalid movement, duplicate commands, reconnect, missing/corrupt assets and
  persistence correctness gate any speed claim.
- Transport receipt, live game acceptance, durable destination commit and home
  replica application are separate milestones.

## Hybrid implementation following this experiment

The [hybrid exploration slice](hybrid-exploration.md) now implements a single
leased browser simulator using WebRTC. WebSocket and forced TURN alternatives
remain unmeasured. The destination nexus admits players, reserves expedition
authority, grants simulator epochs and validates/commits asynchronous checkpoints.
It sends incremental committed character updates over Ames to each home nexus.
Home inventory remains reserved until settlement; recovery never restores an
obsolete departure backpack.

An absent owner client need not stop an encounter while the world ship remains
online. A world-owned process or an eligible player client can hold the simulation
lease. A returning owner can first join as a defender, then take over at a
validated checkpoint and explicit epoch boundary. Raider-operated simulation has
additional trust and hidden-state limitations; replay alone does not eliminate
them. Raids with the world Urbit itself offline need a separate design.

The imported [local game client](../clients/game/README.md) and its
[adapter boundary](../clients/game/BACKEND-HANDOFF.md) are the starting point.
Its local save and event stream are not a deployed multiplayer protocol.

## Next experiments

1. Compare established direct WebRTC, forced TURN and external WebSocket latency
   with identical messages; measure setup separately.
2. Extend the implemented three-client host-validated movement trial to real
   devices, tracking input-to-applied outcome
   and last-participant confirmation, corrections, tails and bounded queues.
3. Extend checkpointing and home replication measurements; measure committed-state lag separately
   from live responsiveness. Exercise owner absence/return, simulator failure,
   stale leases, missing diffs, duplicates and concurrent remote-scry loading.

Use real devices on distinct networks before drawing Internet-performance
conclusions. A tailnet test and a same-host fake test have different boundaries.
Start with a small correctness-gated trial, not another unattended long run.
