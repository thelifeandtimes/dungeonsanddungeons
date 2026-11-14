# Experiment 02: state propagation and remote-scry cache performance

Status: **proposed test and improvement plan**, November 14, 2026 UTC. The
12-hour run described here has not been performed. Baseline: experiment 01,
app 0.4.7, commit `f8968f9`, with the existing dependency lock unchanged.

The goal is authoritative state propagation in **50–100 ms**, while retaining
durable command identity, host authority, reconciliation and bounded work.
This is a target to test, not a performance claim. The previous HTTP round trips
do not measure the same boundary as host-to-all-peer propagation.

## File transport and cache contract

All network file acquisition must use Ames remote scry of an immutable published
revision. No HTTP/Iris fallback, remote Grubbery peek of file bodies, or Eyre
response-cache entry can satisfy a file request. A cache hit is reported as a
cache hit, never as a successful remote transfer. A missing remote revision must
remain a failure or placeholder even if an HTTP URL could serve those bytes.

The current reference browser is an explicit outstanding boundary: its home ship
delivers cached art over HTTP. Its browser CacheStorage is separate from Eyre's
response cache, but that adapter still carries file bytes over HTTP. It does not
meet a literal end-to-end prohibition on HTTP file bytes. Until the browser
boundary is resolved, the new transport tests end at the receiving ship and use
no browser/HTTP asset endpoint. Retain the existing review UI as a labelled legacy
adapter; do not claim it has been converted by changing a cache header.

For a fully HTTP-independent path, investigate a native Ames-capable endpoint or
local IPC from a co-located ship through Lick. Lick is local Unix IPC, not a way
to deliver assets to a remote laptop. A browser on another machine needs a
qualified native transport/bridge; stock browser JavaScript cannot send raw Ames
UDP. Do not substitute an HTTP proxy or assume the nascent libmesa work is a
ready-made browser SDK. Code/pill installation and local fixture publication are
setup operations, separately accounted for; use local runner-mounted files for
the test payloads rather than the existing HTTP uploader.

### What the previous conditions meant

- **Cold scry:** the home game cache did not contain the requested publisher's
  immutable pack. The home fetched it with `keen`, validated its size/digest,
  stored it, and then delivered it to the HTTP measurement client. The 17.255 s
  observation included that entire path; it was not pure packet-transfer time.
- **Warm home cache:** the home already held the validated bytes. The 0.640 s
  observation involved no new remote read; it still included Grubbery lookup,
  request handling and home-to-client HTTP delivery. It was not a 640 ms Ames RTT.
- **Warm device cache:** the client had the bytes locally and needed neither a
  home fetch nor another remote scry for them. The old browser implementation
  uses CacheStorage; native clients would use a content-addressed file store.
- **Runtime namespace cache:** Vere/Mesa can retain data independently of the
  game's cache. Clearing game storage does not establish a cold runtime read.
- **Eyre response cache:** a different facility, populated through `%set-response`.
  The game has not used it for sprites; it is excluded from this plan.

The four-pack/4 MiB home cache was an experiment bound, not the intended policy.
Prefetch and much greater reuse are desirable. Cache **immutable bytes** freely
within a byte budget; replicate **mutable state** under a current host revision.
Cached state cannot establish that a player's position or health is still current.

### Proposed caching policy

1. Store one validated blob per digest, with publisher/path/revision references.
   Validate every new publisher binding; content deduplication must not turn an
   unauthenticated manifest into authority. Identical bytes from multiple worlds
   should not consume multiple blob slots.
2. Pin the active world's shell/terrain/actor assets and the current interior.
   Start these reads at world selection/admission; prefetch adjacent rooms and
   entrances while the player is walking. Optional cosmetic assets come last.
3. Use byte-budgeted retention with separate encoded-byte and decoded-image
   budgets. Start home-store comparisons at 16/64/256 MiB; these are test settings,
   not a promise that a Hoon noun occupies only its PNG byte size. Measure live
   loom, history/silo retention, event log and runtime cache separately.
4. Compare one and two concurrent reads, with a capped speculative queue. A third
   is an experiment only after commands keep their latency target. Suspend new
   speculative reads when command backlog rises; cancel obsolete reads. Logical
   queues do not prove transport-level priority or separate congestion budgets.
5. Cache misses revalidate and fetch once; concurrent requesters share the read.
   Cache eviction removes unused references and handles retained history without
   deleting active publication/receipt state. Never disable persistence to win a
   cache benchmark. Publish a digest once, rather than growing duplicate revisions
   on every app reload. Avoid the current duplicate cold-path SHA calculation for
   validation and trace output by reusing the computed digest.
6. Verify resume/reload, missing/corrupt revisions, eviction, republishing and
   cancellation. A fresh unique namespace object is needed to claim cold scry.
   Compare runtime-warm/app-cold explicitly instead of relabelling it cold.

## Networking affordances on this pin

These are distinct application interfaces, not interchangeable words for UDP.

| Interface | Intended experiment | Limitation to measure |
|---|---|---|
| Grubbery `poke-soft` | Intents and compact authoritative updates | Framework routing, mark validation, queueing, persistence and consumption-ACK work surround Gall/Ames |
| Grubbery `keep`/news | Persistent interest in a world/room | News carries a wavefront; an additional peek/materialization may be necessary. Do not assume it is a cheap inline state delta |
| Gall poke + watch/fact | Minimal control benchmark and push-fanout candidate | Same authenticated ship transport, fewer framework layers; still durable event processing and per-peer delivery work |
| `grow` + `keen` remote scry | Immutable art, maps and recovery snapshots | Cold preparation/read/materialization costs; a notification followed by a read adds a dependent exchange |
| Next-revision remote reads | Optional pipelined snapshot experiment | First qualify future/unbound revision semantics and cancellation on this exact kernel; no assumption that speculative reads wait safely |
| Lick local IPC | Inject stimuli and collect results without HTTP in the measurement path | Local-only; record IPC overhead and do not label it network latency |
| Eyre channels/SSE | Only a separate web-adapter experiment if permitted | HTTP even without response caching; excluded from the strict file-transport path |

Directed Messaging/Mesa is part of the pinned runtime, not an alternative app API
we can simply switch on to erase Grubbery costs. The runtime source resolves to
`5a7614f69bbc783736b08965fdc0a2534bb42e82`. The Grubbery pin emits Gall `%keen` and
handles `%ames %sage` responses. Current documentation also describes older
`%tune` interfaces; derive test code from the installed kernel and pinned source.
Trace the active driver/namespace/packet path before attributing a result to Mesa
or legacy Ames. Current upstream performance demonstrations are not our results.

Gall facts can publish one update to all subscribers of a path. That removes a
per-update application polling request, but not the network work of delivering
to each ship. Different subscriptions/flows do not guarantee different physical
queues. Once a reliable message has entered transport, replacing an application
queue entry does not retract that in-flight message.

## Measurements and targets

Keep three latency measurements separate:

1. **Command/result RTT:** origin home submits an intent → origin home installs
   the accepted/rejected authoritative result. No browser, HTTP or rendering in
   this timer. Transport ACK is a separate milestone.
2. **Host fanout:** host receives a valid intent → each subscribed peer has applied
   its resulting world revision. Record every peer and the slowest peer per
   revision. Also record host-receipt → all application-level applied-ACKs back at
   host. The latter is a single-clock conservative confirmation bound, not the
   same thing as one-way application delivery.
3. **Input/display:** input → immediate feedback and input → authoritative frame.
   A future client test; it must not be substituted for authoritative propagation.

Proposed first gate: p95 ≤100 ms for both ship command/result and host fanout at
the declared actor count and arrival rate; stretch goal p95 ≤50 ms. Report p50,
p95, p99, max and every 50/100 ms deadline miss. The target does not become an
average or a guarantee of every update. Report the all-peer statistic, not merely
the fastest peer or pooled individual deliveries.

Use monotonic timestamps in the same observer process for same-host measurements.
Stage markers delivered over IPC include observation overhead: measure it and
label those spans accordingly. Hoon `now.bowl` is event time; subtracting two
reads within one event can give zero while computation consumes CPU. Use runtime
profiling/event traces for compute and disk spans. On different hosts, do not
subtract unsynchronized wall clocks; use round-trip/application ACKs or measured
clock uncertainty. WAN route RTT establishes an unavoidable lower bound.

Record bytes and packet counts, event count, Grubbery live/owed takes, pending
messages per peer, oldest pending age, retransmissions, cache outcomes, CPU,
throttling, memory/loom, disk latency and log growth. Sample low-overhead counters
in normal trials; profile short separate trials and compare profiler-on/off.

## Why the current slice may be slow

The following are source-supported hypotheses, not diagnosed causes:

- Each action traverses an HTTP request fiber, state subscription/read, writer
  handoff, durable home outbox, relay, remote writer, saved reply grub, return
  message, home writer and more reads before the HTTP response.
- The full home/world state grub changes for outbox, ACK and result bookkeeping.
  This can cause unnecessary watcher wakes and history/hash work. The recorded
  `homeStateReads=4` counts only reads inside `await-result`, not every read in
  the command path.
- Both directions may renew the ten-second alias cache on the hot path. Establish
  a validated session route once, refresh on explicit change/failure, and keep
  the current fallback for reconnect. Never bypass permissions for speed.
- The pinned framework drains at most **50 takes per event**, then requests a
  **1 ms** wake. Count actual budget exhaustion and wake delay; do not assume
  that every yield costs exactly 1 ms or that increasing the budget is safe.
- File updates/history, global Merkle structures, mark conversion or repeated
  hashing may dominate. Compare small and accumulated states on the same identity.
  Resetting a game cache or restarting did not fix the earlier slow-home condition.
- Runtime event/disk work, cgroup throttling, scheduling, or a transport retry
  may dominate. More cores do not make one serialized resolver parallel.

The first implementation change should follow a measured span. Do not start by
changing a global retry timer, disabling durable writes, enlarging every cache,
or replacing the single writer with competing writers.

## Experiment matrix

Run short screens first. Advance only promising, correct candidates to repeated
≥1,000-update trials; keep all failed attempts and interrupted runs.

| ID | Test | Question / decision |
|---|---|---|
| P0 | No-op local command, pure resolver, local IPC echo, minimal Gall echo between actual ships | Establish adapter, compute and authenticated transport costs separately |
| P1 | Identical echo through fixed-path Grubbery; then saved state; then current game path without HTTP | Identify the cost added by each layer; swap all three home/host roles |
| P2 | Grubbery stage/queue trace and runtime profile; fixed vs growing history | Find hot code, watcher churn, event yields and long-tail recurrence |
| P3 | One change at a time: direct writer result, smaller state updates, route reuse, fewer redundant reads/hashes | Reduce causal work while preserving reload/dedup/permission tests |
| P4 | Direct compact peer messages vs Grubbery keep/materialization vs Gall watch/fact vs notify+remote-scry snapshot | Select live-state dissemination; measure 1, 2, 4 and 8 distinct recipient ships where resources permit |
| P5 | Payloads around 64/256/768/1,024/2,048 bytes; full encoded envelope measured | Find actual small-message/fragmentation threshold; do not assume application bytes equal wire bytes |
| P6 | Immediate flush vs 8/16/33/50 ms coalescing; 10/20 Hz then load sweep | Trade bounded batching delay against event count and throughput; old 250–2,000 ms windows cannot meet this latency goal |
| P7 | True cold / runtime-warm-app-cold / home-warm; prefetch off/on; one/two active reads | Keep command latency within target during file delivery; compare 16/64/256 KiB packs and the 1 MiB stress fixture |
| P8 | Restart home/host, lose result stream, duplicate/reorder/replay, slow/disconnected subscriber, snapshot catch-up | Correctness and bounded retention under failure; healthy peers continue without a global ACK barrier |
| P9 | Sustained open-loop arrivals, 1/10/50 actors per world, repeated visits and cache pressure | Establish capacity and backlog slope; actor count is not the same as physical ship count |
| P10 | Final A/B/A repeats, source-lock check, clean restore and three-ship playtest health | Prove a repeatable improvement and leave a usable review build |

P0/P1 can use a separate minimal Gall agent as a diagnostic control without
committing the game to that architecture. If raw Gall is fast and Grubbery slow,
optimize/instrument the framework boundary. If both are slow but packets are fast,
investigate event, persistence and scheduling costs. If the packet path itself
is slow, inspect routes, retry behavior and contention before changing game code.
If a specialized Gall transport adapter wins, propose it explicitly with the
pure rules and Grubbery integration boundary preserved; do not quietly replace
the dependency and call it the same experiment.

No HTTP-only echo, synthetic timing or raw UDP ping qualifies as an end-to-end
Urbit result. A UDP baseline may diagnose host scheduling only. Delays/loss, if
tested, belong in a separate project namespace/bridge with recorded parameters,
never the host's general networking. Local fake routing does not establish a
public or multi-machine result. Live-ship trials require actual authorized peers.

## Proposed live-state shape

- Host validates ordered player intents, commits one authoritative world revision,
  and emits a compact result/delta to all relevant admitted peers. The first slice
  only returns an outcome to the command origin; full replica fanout is new work.
- Use session epoch, actor/input sequence, world revision, baseline revision and
  changed component fields. Position and displayed current health can be absolute
  latest values. Reject stale epochs and verify every replica against host hashes.
- The host still applies every accepted rule transition. Damage/death/admission
  and command receipts are reliable semantic events; no loss of those events to
  coalescing. Coalesce superseded display/state values only **before** enqueueing
  them into reliable transport. Health mutations in this benchmark are typed
  synthetic fixtures, not an implementation of combat.
- Partition interest by world/room/visible actors. Keep each peer's queue bounded;
  a slow peer transitions to snapshot catch-up rather than forcing healthy peers
  to wait. Record that peer's deadline misses instead of quietly dropping it from
  the fanout denominator. Fault-trial offline membership is declared explicitly.
- Start with one in-flight input, then compare bounded windows of 2/4. This needs
  a protocol change: the current expected-revision and single-pending rules cannot
  simply be removed. Define per-player ordering, cumulative receipts, stale-input
  policy and replay bounds before admitting pipelined commands.
- Snapshot/delta gaps use a bounded replay ring or an immutable remote-scry
  snapshot. Carry the snapshot's base revision, buffer a bounded number of newer
  deltas, install atomically, then apply them in order. No health/location writes
  accepted merely because a transport ACK arrived.

## Twelve-hour improvement loop

Budget starts when executing the experiment, not while reviewing this proposal.
Suggested time boxes total 12 hours; later phases are conditional on earlier gates.

| Elapsed | Work | Required output |
|---|---|---|
| 0:00–0:45 | Preflight, resource enforcement, source/runtime checks, trace hooks and HTTP-independent harness | Exact pins, topology, stage definitions, control overhead, stop/restore procedure |
| 0:45–2:30 | P0–P2 lower bounds and role-swapped profiles | A cost breakdown and the highest-confidence bottleneck; no premature full Cartesian matrix |
| 2:30–5:00 | P3 measured hot-path changes | Individually attributable patches and A/B results; revert incorrect or non-improving candidates |
| 5:00–7:00 | P4–P6 live-state fanout, payload and batching experiments | All-recipient latency, wire sizes and a proposed transport/state protocol |
| 7:00–8:30 | P7 cache/prefetch and file contention | Cold/warm attribution, exact bytes, blocked-HTTP success, command tails under loading |
| 8:30–10:30 | P8–P9 sustained/fault tests | Queue/memory/log slopes, deadline misses, reconnect correctness and saturation curve |
| 10:30–12:00 | P10 repeated winning/baseline trials, cleanup and report | Reviewable code, full raw results, remaining limits, three healthy review ships |

For each candidate: write the hypothesis and expected changed span → change one
variable → run correctness → short screening trial → A/B/A or randomized repeat
on the same pair → sustained trial → retain or revert. Once a candidate reaches
the target, spend the remaining budget testing tails/load/failures. If the raw
authenticated-transport control misses the target, spend the budget explaining
that lower bound rather than manufacturing a fast UI measurement.

Correctness gates include invalid movement, forged sender/epoch, altered reuse
of a command ID, exact retries before/after reload, snapshot/delta gaps, wrong
asset mark/size/digest, and the no-HTTP-fallback test. App-injected duplicate or
out-of-order commands are labelled as such; they are not evidence of packet loss
or reordering in Ames. Reuse the existing pure rules and compare replica hashes
after every fault sequence. A faster candidate that fails these gates is rejected.

Use both closed-loop latency tests and open-loop arrival tests. For open-loop,
timestamp the intended submission time as well as actual dispatch, so a stalled
producer cannot hide queue delay (coordinated omission). Record offered rate,
accepted rate, admission backpressure, timeouts and unresolved intents. Do not
let the generator accumulate an unbounded queue. Begin with 10/20 updates/s, then
raise rate until the target fails; do not run every combination indiscriminately.
Require at least three repeats for a selected improvement; preserve sample counts
and variance. Successful p95 with a growing queue is not a passing configuration.

### Resources and containment

- Hard aggregate allowance: **24,000,000,000 bytes RAM and 16 CPU cores** for this
  experiment, including its ship containers, drivers, profiler and existing three
  selected review ships. This is a ceiling, not a request to occupy the machine.
- Start with the three selected ships. A possible nine-ship layout is a 4 GiB
  host and eight 2 GiB peers (20 GiB total), at most 1 GiB for the harness/profiler,
  leaving about 1.45 GB below the decimal 24 GB ceiling. Count runtime king/worker
  memory and page/cache charges; loom size alone is not the memory cap.
- One CPU per peer, up to three for the host and up to three for collection and
  profiling totals 14, leaving two unallocated. For the three-ship baseline,
  compare wider per-ship allocations within the same aggregate ceiling; measure
  quota throttling and do not promise a 16-fold speedup for a serial event loop.
- Verify the runner's stopped-instance configuration/cgroup capabilities before
  any expansion. Boot/compilation also count against the budget. If hard limits
  cannot be enforced or more distinct piers do not fit, reduce the matrix and
  report the larger recipient count untested. No fake “eight players” made from
  eight browser tabs on one ship.
- Check disk headroom before sustained logging, keep bounded traces, record
  storage growth and stop before exhausting it. Preserve all piers and secrets
  outside Git. Runner-specific commands and machine endpoints stay in the private
  operator notes, not this document.
- Stop new stimuli at the deadline or upon resource/correctness failure; preserve
  unresolved intents/results, reconcile, restore the selected review build and
  verify the three private HTTPS endpoints. Do not stop unrelated ships or alter
  existing mappings/general networking. Do not trade durability for lower numbers.

## Evidence to deliver

Every trial records source hashes, framework/runtime/pill/Kelvin, physical ship
count, direction, payload/wire bytes, cache layers, resource limits, timestamp
method, instrumentation mode and sample counts. Include raw per-update/per-peer
observations, deadline-miss distributions, queue/CPU/memory/log timelines,
correctness failures, corrections and rejected candidates. Separate implemented
behavior, measured evidence, hypotheses and deferred work. Keep native-device and
public Urbit claims separate from local-fake evidence.

Strict file-path proof must include a successful remote-scry read with the
destination file's HTTP endpoint absent/disabled, an attempt to read a missing
remote revision despite an available HTTP copy that still fails, namespace/driver
traces, exact-byte equality and digests. No test reaches for an HTTP replacement.
Use a native/IPC result collector or ship-local output for these tests; the old
HTTP `/asset` driver remains historical evidence, not the new qualification.

## Inspected primary sources

- [Pinned Grubbery fiber interfaces](https://github.com/nisfeb/grubbery/blob/ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b/desk/lib/fiberio.hoon):
  `poke-soft`, `keep`, `grow`, `keen`, `yawn`, Gall bridge and Lick helpers.
- [Pinned Grubbery implementation](https://github.com/nisfeb/grubbery/blob/ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b/desk/app/grubbery.hoon):
  take budget/pause, remote peek/keep/poke paths, materialized Gall subscriptions,
  `/grubbery/api/queue` and `/procs`, and `%ames %sage` handling.
- [Pinned Vere Mesa driver](https://github.com/urbit/vere/blob/5a7614f69bbc783736b08965fdc0a2534bb42e82/pkg/vere/io/mesa.c)
  and [event-log writer](https://github.com/urbit/vere/blob/5a7614f69bbc783736b08965fdc0a2534bb42e82/pkg/vere/disk.c).
- [Directed Messaging paper](https://urbitsystems.tech/ustj/v03-i01/mss0.html):
  immutable namespace transport, runtime caching and small-command fast path.
  Its throughput demonstrations are not latency measurements of this game.
- [Gall subscriptions](https://docs.urbit.org/build-on-urbit/app-school/8-subscriptions),
  [remote scry](https://docs.urbit.org/build-on-urbit/userspace/remote-scry),
  [Eyre response-cache API](https://docs.urbit.org/urbit-os/kernel/eyre/tasks),
  [Eyre channels](https://docs.urbit.org/urbit-os/kernel/eyre/guide) and
  [Lick IPC](https://docs.urbit.org/urbit-os/kernel/lick). Documentation is used
  for concepts; signatures/semantics must be checked against the installed pin.
