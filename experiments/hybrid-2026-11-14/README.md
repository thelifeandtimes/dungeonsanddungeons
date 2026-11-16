# Hybrid exploration qualification — 2026-11-14

The compact shared exploration scene now uses real browser RTCDataChannels for
live movement and the existing pinned Urbit/Grubbery transport for admission,
signaling, leases, deterministic checkpoints and committed home replicas. The
world owner's browser can be absent. A visitor can simulate; a returning owner
joins, receives a committed checkpoint and takes over at a fenced epoch.

This is an experiment, not production raiding. There is no combat, transferable
cargo, hidden-state protection or offline world-ship authority. The live
simulator is cooperative: replay checks legal transitions but cannot prove that
each actor authorized each input. A hostile simulator could fabricate legal input;
participant-signed receipts are later work. The rich local client remains a
separate gameplay prototype; shared mode reuses its selected art
and sprite contract, not its full world or inventory state.

## Measurement boundary

Three distinct fakes on one isolated Linux host/network, three Chromium contexts,
real Ames/Grubbery control and real WebRTC data channels with direct `host` ICE
candidates. No mocked transport, forced TURN, public Urbit route or independent
Sourceport device was measured. Browser-to-home HTTP is permitted; all foreign
sprite bytes use remote scry. Framework sources were unchanged: all **1,441**
pinned files matched on all three ships, with no additions.

- Framework: `ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b`.
- Vere: `4.6-5a7614f`; pill SHA-256
  `f8b08c53dd6d0aa9c4f7654f0a7bcd11e94089222888a3c99c0a10eedcbb377b`,
  Zuse 408. Exact OCI/pill/tool versions: [dependency lock](../../dev/dependencies.json).
- Chromium 155.0.8059.84; Playwright 1.62.1; Node 26.13.0.
- App 0.6.17 for the cadence comparison; 0.6.18 adds explicit epoch recovery on
  checkpoint rejection and definitive HTTP-error handling. Hybrid wire 1,
  saved-state schema 2, rules/map 1. Source-tree hashes accompany each trial.
- Each ship had a 4 GiB memory limit and 2 CPU cores. Browser contexts shared the
  same host. Other host activity was not experimentally controlled.

[Sanitized numeric evidence](summary.json) retains sample counts, nearest-rank
quantiles, checks, queue bounds, diagnostics and hashes of private source reports.
Raw browser reports contain SDP ICE credentials and must stay outside Git.
Use [the report allowlist](../../dev/hybrid-report.py), not a raw JSON copy.

## Cadence comparison

One independent run per interval: 200 alternating moves from one remote player,
one outstanding input, 50 ms pause after each outcome, approximately ten moves
per second. A separate 20-move phase adds the third participant. These are short
qualification runs, not the broader proposed 1,000-command/load matrix.

| Application milestone | 1 s / 20-tick checkpoint target | 2 s / 40-tick checkpoint target |
|---|---:|---:|
| Live outcome p50 / p95 / max, 200 moves | 48.30 / 49.00 / 64.20 ms | 48.30 / 48.80 / 60.80 ms |
| All-three confirmation p50 / p95 / max, 20 moves | 48.90 / 49.50 / 50.10 ms | 48.90 / 49.40 / 49.60 ms |
| Checkpoint receipt p50 / p95 / max | 1,693 / 2,077 / 2,077 ms (10) | 1,659 / 1,930 / 1,930 ms (7) |
| Highest unsaved tick count during movement | 40 / 80 limit | 59 / 80 limit |
| Wait after movement loop for final home replica | 2,279 ms | 4,158 ms |
| Movement rejection / runtime error | 0 / 0 | 0 / 0 |

A live outcome is provisional. All-three confirmation means the simulator received
application acknowledgments from both other connected clients and returned a
confirmation to the originating client. It is not destination durability. The
checkpoint number includes the simulator's home gateway queue and polling through
its accepted application receipt. The final-home row starts after the trial loop,
so it is a lower bound from the last input, not a complete per-command distribution.
The driver now records that full last-input observation separately too.

The live target is met on this topology; the durable 50–100 ms target is not.
The 50 ms simulation timer and paced workload dominate live samples. Setup remains
seconds long because authenticated signaling uses the durable control path; see
candidate/setup observations in the numeric evidence. Do not extrapolate these
results to WAN/mobile or public Urbit peers.

Both long journeys passed 28 correctness checks. Forced simulator loss discarded
exactly one accepted, explicitly provisional move each time. RTC error events
also occurred during deliberate handoff/reload teardown; the numeric summary
retains those counts. They are not silently excluded or called zero failures.
There were no such errors in either measured movement phase. After both trials,
all app fibers on all three ships had zero crashes and zero skipped events.

## Corrections during implementation

The first browser startup failed because a stored native `fetch` lost its Window
receiver. A wrapper and regression test fixed it. A home replica initially kept
old fields because of Hoon map-union precedence; explicit field replacement and
patch/gap/full-snapshot assertions fixed it. Neither failure is a latency sample.

The first connected run on 0.6.14 reached the 80-tick unsaved bound after roughly
22 moves: writing empty simulation frames while signaling occupied the durable
gateway made the persistence queue grow. The slice has no autonomous world timers,
so 0.6.15 stopped advancing idle frames and added a five-second lease heartbeat.
The completed longer runs above use that behavior. Autonomous combat/world timers
will need a separate replay/cadence design, not an assumption that idle freeze
solves their load.

Final review added a destination-clock token bucket: 20 input frames per second,
at most 80 credits of catch-up. This prevents a simulator from committing unlimited
speed by inventing ticks. Checkpoint rejection now pauses and recovers through a
new epoch, allowing every client to roll back an already displayed provisional
state. The framework/core were not changed for either correction.

## Final correctness qualification

App **0.6.19** passed the expanded **30-check** three-browser battery, including
an intentionally forged health checkpoint. The destination rejected it and all
participants returned to the committed snapshot through a new epoch. The short
final run supplements, rather than replaces, the 0.6.17 cadence comparison.

**81 JS tests**, **65 actual Hoon assertions** (18 original, 10 hybrid replay,
32 control, 5 hybrid migration), and **14 portable JS/Hoon fixture scenarios**
passed. The richer local game's **25 browser checks** also passed with no runtime
errors. App 0.6.19 includes input-budget splitting between complete frames:
eight active actors can otherwise exceed 256 inputs before the 40-tick bound.
A unit test and actual Hoon replay cover the full 256-input batch. This is not
an eight-client transport-capacity measurement. Deterministic builds preserve the generated HTML and art manifests.

The actual destination-runtime restart probe passed **10 checks**. During the
outage the home saved the pending checkpoint and retained it across its own
nexus reload. By restart the lease had expired: the delayed checkpoint was
correctly refused, not counted as accepted gameplay. Its pending outcome arrived
11.58 seconds after destination HTTP became ready. A fresh lease then committed
the move exactly once; HTTP retry deduplicated and the home replica converged.
The first operator attempt was refused before any runtime effect because it used
the wrong lifecycle command family; the corrected private project adapter ran
the successful test. No piers were reset or replaced.

Compact correctness evidence is in [correctness.json](correctness.json). Private
HTTPS login and authenticated application delivery are checked from the server.
Physical Sourceport browser access remains a manual review step. The earlier
three-ship HTTPS checks passed before the final lifecycle interruption; current
availability is recorded separately below.

A final 0.6.19 health observation found one orphaned `%peek` completion in a
home sender after timeout/reload, with no crash or owed framework work. Version
0.6.20 applies the existing application's idle-completion drain to hybrid workers:
late completions are logged without payloads and cannot be mistaken for a game
outcome. This is application code, not a Grubbery patch. Compilation and all three source checks passed on 0.6.20. The repeated runtime
probe passed four outage/pending-state checks, then the lifecycle manager marked
the stop interrupted and refused both start and its documented recovery paths.
This remains an incomplete test, not a successful second automated restart.
Piers, private endpoint mappings and the exact pending checkpoint were preserved.

On 2026-11-15 UTC, owner-authorized operator reconciliation of the interrupted
manager records allowed its normal start operation to restore the same pier.
All three 0.6.20 login/application endpoints now return HTTP 200. The retained
checkpoint eventually received `not-simulator` because its lease had expired;
the home cleared its pending request without falsely committing that move.
A fresh durable cross-ship smoke passed all 11 checks, including collision,
deduplication, forged-health refusal, home replication and committed return.
All three source verifications passed; final observation found no pending hybrid
requests, crashed/skipped fibers or owed framework work. Other project containers
were unchanged. This validates recovery after operator intervention, not a fix
for the [external lifecycle defect](https://github.com/thelifeandtimes/omabit/issues/16).
No further stop/start stress test was run against that unresolved defect.

The first post-recovery smoke stopped after six passing checks because its fixture
assumed the player was at the entry tile. The saved player was correctly one tile
east. The driver now checks the adjacent north/west boundary at the current
position and compares the complete committed actor and replica; no state reset
was used to make the test pass. Both attempts remain in the correctness evidence.

## Asset boundary

The selected Wayfarer atlas is **10,038 bytes**, SHA-256
`8061ec08e879ed31603bf316caf50eea8d08f50a3d5cad734367761afa416dab`.
The first new-publication remote-scry acquisitions traced on two homes took
**1,318 and 1,450 ms**. Those are two individual Hoon transport observations from
initial qualification, not a browser loading percentile or a successful cold
latency-comparison trial. Later cadence trials used warm home/runtime caches and
fresh browser contexts. Browser requests were exclusively to each player's home.

The loader validates exact bytes, SHA-256 and dimensions before decode. A missing
or corrupt atlas leaves the placeholder available. Visible art takes priority;
prefetch, active transfers, queued work and memory cache are bounded. Browser
memory, home app, runtime namespace and native Eyre caches are different layers.
Clearing the home app cache does not make the remote namespace cold.

The retained original-protocol regression passed **38 checks**, the no-fallback
transport proof **8**, cache corruption/eviction **34**, and selected-atlas Eyre
qualification **37**. Across 30 consecutive warm Eyre reads of the selected atlas,
p50 was **1.15 ms**, p95 **1.68 ms**, max **1.81 ms** (server-local HTTP). All bytes
matched exactly. Warm reads left home-loader and remote-read counters unchanged;
authentication remained required and a wrong digest did not start a remote read.
Reload rebuilt native responses from persistent validated home bytes. The
negative transport control removed the publisher's owned HTTP fixture, proved
remote payload peeks were denied, and still retrieved the published bytes by
remote scry before restoring the fixture.

## Reproduce and next experiment

Follow [the hybrid guide](../../docs/hybrid-exploration.md) for exact deploy,
fixtures, browser trials, restart, cache and sanitization commands. Keep raw logs,
cookies, piers, lifecycle adapters and endpoint configuration private. Source
verification must pass before a trial; do not deploy during the trial.

Keep the **one-second checkpoint target** for the next exploration playtest: the
longer interval reduced request count but increased unsaved history and final home
lag without a material live-response gain. Next test Sourceport and a second real
device, direct and forced-relay WebRTC, then mobile background/reconnect and
controlled packet loss. Repeat longer runs with several active players and
concurrent home-cache misses. Tune checkpoint batching/coalescing only after those
correctness gates. Full-loot mechanics still require cargo reservation/settlement,
adversarial validation and hidden-state decisions.
