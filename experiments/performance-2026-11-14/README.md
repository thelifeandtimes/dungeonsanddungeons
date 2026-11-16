# Archived performance findings — November 14, 2026

The run started at 07:53:46 UTC and stopped at the user's request at 15:03:49
UTC. It did **not** achieve 50–100 ms authoritative game updates or complete
the proposed twelve-hour qualification. Measurements used real local fakes in
one isolated namespace on one physical host. They are not public Urbit,
Sourceport browser, mobile, or WebRTC measurements.

This directory retains this report and [machine-readable aggregates](summary.json).
Aggregates were recomputed from the final observations during cleanup. The stale
interim report showed only 11 samples for the fifth comparison; that trial
actually completed 1,000. Raw samples, logs, charts and source variants were
intentionally removed. Recorded source/artifact hashes identify historical
inputs; they do not reconstruct deleted data.

## Comparable command trials

Five serial trials alternated candidate/baseline/candidate/baseline/candidate.
Each measured 1,000 commands after warmup, including the local HTTP adapter,
home ship, destination rules/persistence, and result delivery. Candidate family:
0.5.29; compatibility baseline: 0.5.27. Deployment versions and fingerprints are
recorded in the JSON.

| Trial | p50 ms | p95 ms | p99 ms | Maximum ms |
|---|---:|---:|---:|---:|
| Candidate 0.5.30 | 792.008 | 871.160 | 1,007.374 | 1,207.476 |
| Baseline 0.5.31 | 1,094.497 | 1,180.575 | 1,313.495 | 1,397.094 |
| Candidate 0.5.32 | 796.637 | 908.888 | 1,033.444 | 1,085.725 |
| Baseline 0.5.33 | 1,101.720 | 1,238.612 | 1,372.055 | 1,596.222 |
| Candidate 0.5.34 | 793.320 | 862.835 | 995.027 | 1,178.428 |

The median improved approximately 28%. All 5,000 commands exceeded 100 ms;
none failed, were rejected, or required a prediction correction. A closed-loop
queue maximum of one does not demonstrate capacity.

Later source 0.5.44 passed 38 correctness and 11 permission checks. Its final
100-command screen measured p50 **508.893 ms**, p95 **616.332 ms**, p99 696.552 ms,
maximum 850.648 ms, with zero failures/rejections/corrections. Every sample
exceeded 100 ms. This was not a sustained alternating comparison. It is the last
movement-qualified source retained for the cleaned app, not a benchmark of
cleanup version 0.5.48. Later 0.5.45–0.5.47 diagnostic work was discarded.

## Diagnostic controls, scheduling and load

| Control, 1,000 samples each | p50 ms | p95 ms | p99 ms |
|---|---:|---:|---:|
| Gall echo | 87.203 | 148.361 | 191.864 |
| Grubbery saved synthetic revision, one recipient | 234.244 | 348.166 | 429.694 |
| Grubbery saved synthetic revision, two recipients | 288.459 | 406.577 | 469.458 |

The echo does not execute game rules. Synthetic controls wait for applied
responses and have different scaffolding/completion boundaries. They measure
neither a precise Grubbery tax nor a fundamental transport floor. Full live
world replication was not implemented. Repeats, payload screens and failed/
repaired role-swap controls are summarized in the JSON.

Candidate-family scheduling screens (100 commands each) had p95s of 999.829 ms
for a 250 ms window, 1,057.359 ms for 500 ms, 1,088.281 ms for 1,000 ms, and
2,057.687 ms for 2,000 ms. A subsequent 1,000-command explicit trial had p50
809.641 ms and p95 927.148 ms. No screen established a real-time cadence.

At 10 offered inputs/s, 77 of 600 offers completed and 523 were coalesced before
transport. At 20/s, 76 of 1,200 completed and 1,124 were coalesced. Both ran for
about 61 seconds with zero command failures. Queue depth stayed at one because
the harness bounded it: roughly 1.25 completed actions/s, not the offered rate.

The corrected two-reader contention run completed 200 commands with p50
934.071 ms, p95 1,638.974 ms and maximum 1,999.568 ms. All commands overlapped
both asset workers. Across 1,077 asset requests, 1,019 were native Eyre hits and
56 worker read attempts were recorded. No reader exhausted its cap and no
requests failed. Overlap means HTTP request intervals, not simultaneous Ames
packets. Earlier attempts exhausted a reader early; their separately labeled
tails cannot establish sustained two-reader performance.

## Asset, recovery and measurement corrections

- Warm local Eyre delivery: 31 samples per pack, p50 1.095–1.878 ms and p95
  1.920–2.306 ms for tiny through 1 MiB packs. These are authenticated
  home-to-browser deliveries, not remote-scry or Ames round trips.
- Remote-byte proof passed six checks; corruption/eviction passed 20; the
  corrected real restart/deduplication test passed seven. These historical counts
  do not imply every later candidate repeated the complete battery.
- The initial experiment's 17.255 s first read and 0.640 s warm-home read include
  application and HTTP work. The old reset helper deleted a file rather than the
  cache folder: its purported app-cold observation is invalid. The retained
  helper deletes the folder and verifies emptiness.
- Clearing game storage does not clear Vere's namespace cache. The unique
  namespace probe failed input validation/read completion and yielded no verified
  cold transfer. There is **no qualified fresh-runtime cold-scry benchmark**.
- A direct return-route shortcut stalled and was rejected. The exact dotted
  inbox path, source-authentication checks, cache retention fix and missing-alias
  recovery were tested later. Build/parser failures were not latency samples.
- Zero event-clock service time was not a CPU measurement; unavailable timing
  is null. Packet capture was denied. Exact wire bytes, packet RTT and
  retransmission counts remain unmeasured.

## Resources and retained starting point

Peak observed simultaneous ship cgroup memory was 5,239,787,520 bytes; the largest
individual cgroup reached 4,294,959,104 bytes. These include page cache and build
work. Observed lifetime OOM-kill counters were zero. Container replacement resets
counters, so this is not workload-only accounting. The host's event log reached
roughly 111 GB apparent size. A live pier's event log is persistent Urbit state
and must not be deleted as report cleanup.

At stop, all three game queues had zero takes, owed work, skipped messages,
crashed fibers or pending commands. Their mixed builds (zod/nec 0.5.44, bud
0.5.47) are historical state recorded in the JSON.

Cleanup retains serialization, migration, authenticated inbox routing,
deduplication, saved replies, bounded loading, immutable publication, validated
local Eyre caching and reusable correctness checks. Synthetic echo/fanout
endpoints, fresh-scry diagnostics, candidate generators, supervisors and scratch
trees are removed. Core Urbit and pinned Grubbery remain unchanged. Initial
exploration evidence remains in [experiment 01](../local-2026-11-14/README.md).

The next approved design separates live simulation from durable checkpoints,
with incremental expedition updates to home nexuses and destination-issued
simulator leases. Compare WebRTC and WebSocket live paths before another long
optimization run. That work is **not implemented** by this cleanup or by the
imported local client.
