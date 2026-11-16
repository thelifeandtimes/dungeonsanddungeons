# Experiment 01: local-fake foreign-world exploration

The runnable slice uses real Grubbery peer messages and Gall remote-scry reads
between three distinct local fake galaxies. It is **not public Urbit network
performance**. See [setup](../../docs/exploration-setup.md),
[protocol](../../protocol/README.md), [dependency lock](../../dev/dependencies.json)
and [host/topology metadata](environment.json).

The exploratory latency comparison completed **640 measured commands** on one
consistent pair (`~bud` home, `~nec` destination), using app 0.4.6 / commit
`d05ced8`. Every raw trial records the combined source SHA-256. There were 20
warm-up moves before each trial, excluded from the reported samples. The final
0.4.7 change only makes client atlas dimensions/scaling metadata-driven, handles
late bitmap decoding, and corrects the walking instructions; the Hoon transport
and rules are unchanged.

These trials are shorter than the proposed 1,000-command qualification, which
remains unfinished. No missing samples are presented as measurements.

**Cache-reset erratum (performance experiment 02):** the old reset driver used
the file-deletion action for the cache directory. It reset counters but retained
blobs. `app-cache-empty-probe.jsonl` therefore does **not** establish an empty home
cache or a cold remote read. The raw observations are retained. The corrected
driver deletes the directory and verifies its contents; the new
[transport-proof summary](../performance-2026-11-14/README.md#asset-recovery-and-measurement-corrections)
checks a real app-cache miss separately from native Eyre delivery. Earlier first
transfers with successful remote-scry traces are separate evidence and are not
invalidated by this reset bug.

## Measured cadence and loading

| Trial | n | p50 ms | p95 ms | p99 ms | max ms | failures / rejections / corrections | queue max |
|---|---:|---:|---:|---:|---:|---|---:|
| explicit-1 | 100 | 1315 | 1749 | 1853 | 1868 | 0 / 0 / 0 | 1 |
| explicit-2 | 100 | 1319 | 1655 | 1717 | 1721 | 0 / 0 / 0 | 1 |
| cold-load | 100 | 1318 | 1785 | 2301 | 5957 | 0 / 0 / 0 | 1 |
| warm-load | 100 | 1322 | 1627 | 1664 | 1931 | 0 / 0 / 0 | 1 |
| window-250 | 60 | 1491 | 1778 | 1843 | 1861 | 0 / 0 / 0 | 1 |
| window-500 | 60 | 1549 | 1887 | 1975 | 2041 | 0 / 0 / 0 | 1 |
| window-1000 | 60 | 2004 | 2180 | 2219 | 2229 | 0 / 0 / 0 | 1 |
| window-2000 | 60 | 2000 | 2202 | 2222 | 2280 | 0 / 0 / 0 | 1 |

The two explicit trials have similar medians (1.315 and 1.319 seconds). Adding a
250 or 500 ms host window increased the median to 1.491 or 1.549 seconds. The
1,000 and 2,000 ms conditions both reached about two seconds. None satisfies the
proposed p95-within-window target, including the 2,000 ms condition (p95 2,202 ms).
These are client-to-home HTTP round trips over real home-to-host Grubbery messages,
not render times or a measurement of Ames alone.

All 640 measured moves were accepted exactly once, without prediction corrections.
The maximum reported host command queue was one in every trial. This closed-loop
single-player driver waits for a result before its next move: the result shows
no queue growth under that load, **not stability under arbitrary arrival rates**.
The separate two-player test below exercises tie ordering.

Host resolution occurred after its assigned boundary. Lateness p95/max was
200/221 ms at 250 ms, 195/218 ms at 500 ms, 65/73 ms at 1,000 ms, and 53/224 ms at
2,000 ms. Only 6, 9, 14 and 13 of the respective 60 commands resolved within 16 ms
of their boundary. Client round trips within their nominal window numbered
0/60, 0/60, 0/60 and 30/60. Neither measure establishes the proposed 95% timing
target. Host event-clock `serviceMs=0` values are not evidence of zero CPU cost.

![Command distributions and time series](latency.png)

The cold-load condition launched one **1 MiB** pack through remote scry. It
matched the local source and digest in **17,255 ms** (read-worker time 16,562 ms).
Only **eight** of its 100 commands overlapped that transfer: their median was
1,670 ms and maximum 5,957 ms. The other commands mostly measure the warm period;
the whole-trial median hides the loading stall. The next trial delivered the
same pack from the home cache in **640 ms** with no additional remote read and
one additional cache hit; one command overlapped it (1,572 ms). These are one
cold and one warm transfer, not loading percentiles. Namespace traces and
before/after counters are included in each raw file.

[Two simultaneous valid transfers](parallel-assets.json) from another pair
returned exact 64 KiB and 256 KiB bodies in 3,592 and 6,135 ms. Both workers were
observed active, two new remote reads were counted, both immutable namespace
paths were traced, and active reads drained to zero. This separate correctness
probe does not share the main trial's pair or loading conditions.

![Loading observations](loading.png)

All large packs contain the same small image plus deterministic incompressible
PNG ancillary data. They stress byte transport, hashing and storage; they do not
represent large-image decoding, animation or GPU costs. Earlier cold/warm bars
above use different app versions and are explicitly individual observations.

[Resource samples](resources.jsonl), taken about every 12 seconds over the matrix,
show home `~bud` median/max CPU 70.46%/97.64% and destination `~nec`
37.21%/87.53% (Docker 100% is approximately one core). Memory began/ended at
156.7/159.6 MiB for `~bud` and 373.0/374.7 MiB for `~nec`; maxima were 167.9 and
384.8 MiB. This short run does not establish leak-free lifetime behavior. Each
ship had a two-core/four-GiB limit. The shared network namespace repeats interface
counters in each container; those counters must not be summed as per-ship traffic.

![Selected container resources](resources.png)

Raw attempts, quantiles, overlap counts and timing counters are available in
[summary.json](summary.json) and the eight named JSONL files. Quantiles use the
sorted sample at `floor((n-1)*q)`; p99 from 60 or 100 samples is exploratory and
cannot support a tail-latency guarantee.

## Recommendation for the next experiment

Keep **explicit action-response**, immediate pending feedback and one queued next
intent for the first playtest. Use tiny visible assets and small interior packs;
keep the two-read limit and optional prefetch cancellation. A larger scheduling
window does not fix the observed action-path cost or cold-load stall.

Next, instrument home routing, local snapshot reads, peer delivery and reply
handling separately, and replicate the unexplained slow-home condition on fresh
piers with home/host roles swapped. Then run the driver's 1,000-command conditions
with repeated cold small-pack loads, followed by two/four visitors at a controlled
arrival rate. Revisit explicit versus 1,000/2,000 ms windows only after that profile;
move to a controlled real-ship pair and actual Android/iOS devices before choosing
a production cadence. No reflex-combat conclusion follows from these local fakes.

## Implemented and verified

- Persistent host sessions and home outbox; one serialized game writer; exact
  command deduplication; validated actor movement and collision independent of art.
- Foreign admission, outdoor fortress traversal without map transition, keep and
  dungeon interiors at the same scale, exploration, exit and return.
- Client placeholder rendering, one queued next action, authoritative reconciliation
  after browser reload, and owner-only HTTP access through the home ship.
- Immutable PNG publication and exact-byte remote-scry reads. Tiny (204 B),
  64 KiB, 256 KiB and 1 MiB packs all matched local bytes and SHA-256 digests.
- Two remote reads maximum; four cached packs; browser priority and cancellation;
  malformed, wrong-mark, wrong-digest, oversized and undeclared-extra-byte rejection.
  Sprite bytes have no remote Grubbery peek or peer HTTP fallback. The weir grants
  no Iris capability, and the public peer group exposes only protocol metadata
  for peeking. Trace records identify actual namespace reads.

The [34-check integration battery](smoke.json) passed on 0.4.4; the additional
[extra-byte regression](extra-bytes.json) passed on 0.4.5. All game Hoon sources
compiled on all three ships, with no game instance/process bangs. The pure Hoon
fixture suite reports 18 cases through `/test`; five Node unit tests cover client
collision, command identity, priority/bounds/cancellation and digest validation.
CI covers client tests and generated artifacts, not an emulated Urbit backend.

[Concurrent asset tests](asset-stress.json) reached two active reads, refused a
third uncached request, reloaded with reads pending, canceled them, and drained
to zero. This tests application cancellation, not the immediate disappearance
of every in-flight network fragment.

[Two visitors](concurrent.json) completed 40 accepted moves in 20 iterations.
Eleven iterations shared a scheduling window; numeric ship tie order held in
all eleven. This is a correctness smoke test, not an eight-player throughput or
fairness qualification.

[Headless Chromium over private HTTPS on final 0.4.7](browser-0.4.7.json) passed eight checks:
real admission, movement, reload snapshot reconciliation, warm device cache,
narrow layout, no JavaScript exceptions, same-origin requests, and initialization.
The post-reload observation recorded shell initialization at 476 ms, first
reconciled state at 954 ms, art at 959 ms, no observed long tasks and a maximum
feedback-frame delay of 1 ms. These are individual observations, not population
percentiles or a physical-phone claim.

The final 0.4.7 deployment also completed a separate [100-command sanity
trial](final-ui-sanity.jsonl): p50 1,320 ms, p95 1,656 ms, p99 1,772 ms,
maximum 1,799 ms, no failures/rejections/corrections and queue maximum one.
It is not pooled into the eight-condition 0.4.6 comparison.


[Actual destination stop/restart](runtime-restart.json) left a move unresolved
with HTTP 202, `pending=true`, and `transportAck=false`. The selected pier was
restarted through its project runner; the host applied the move once and returned
an identical receipt to a retry. Recovery from the runner start request took
49,016 ms. All three ships were running again afterward.

## Failures and corrections retained as evidence

- Initial 8-second remote-scry deadline: the 1 MiB pack timed out. Tiny/64/256 KiB
  succeeded; [raw counters/traces](initial-8s-asset-deadline.json) retain the failure.
  With a 30-second deadline, the first complete 1 MiB transfer took 10,290 ms
  end to end (9,863 ms inside the read worker). [Cold observations](smoke-0.3.2.json)
  and later [warm ship-cache observations](smoke.json) are separate runs.
- The first scheduler/lifecycle probe exposed JSON-number parsing (`2000` versus
  Urbit's formatted decimal) and lost notification recovery. The correction uses
  JSON decimal parsing and a one-second durable-queue watchdog. The
  [failed 250 ms probe](initial-250-reload-failure.jsonl) includes a timeout and
  long delays during concurrent reload testing; it is not a clean cadence baseline.
- An HTTP transport ACK could precede the writer's update. Explicit local writer
  receipts now separate responsibility for an intent from peer transport delivery
  and accepted game outcome. Configuration waits for the applied setting;
  asset requests wait for their manager to initialize the request state.
- Alias discovery repeated remote control reads on every action. A bounded,
  ten-second routing cache reduces that overhead; admission still checks the
  current protocol. A [10-command diagnostic](cache-probe.jsonl) is retained and
  is not a sustained trial.
- Asset tracing originally hashed oversized payloads unnecessarily. It now bounds
  hashing; validated MIME atoms may not contain bytes outside their declared size.


## Diagnostic asymmetry and sample policy

An attempted 1,000-command run on `~zod` → `~nec` was stopped after **120 completed
samples** to investigate high home-ship CPU usage and multi-second round trips.
All [completed samples](development-state-diagnostic.jsonl) are retained. One
in-flight attempt lacked a completed client timing when the driver was interrupted;
its durable result was later recovered (sequence 122, revision 222). It was not
silently counted as a measured success or omitted timeout.

A [runtime restart](restart-probe.jsonl) and [empty app-cache probe](app-cache-empty-probe.jsonl)
did not materially remove that latency. The [state-read diagnostic](development-state-diagnostic.json)
showed four local snapshot reads per action, rather than an unbounded polling loop.
A [different home ship](other-home-probe.json) reached the same destination in
about 1.2–1.3 seconds. This is an observed asymmetry, **not a proven explanation**
involving fake identity, routing, cache size or the runtime. Neither the restart
nor cache clearing is presented as a performance fix.

The main comparison therefore keeps home/destination fixed. It is an exploratory
cadence rejection/next-experiment study, not the full planned throughput or p99
qualification. The driver still defaults to 1,000 commands for follow-up work.
Diagnostic resource samples are retained separately in
[resources-diagnostic.jsonl](resources-diagnostic.jsonl). The isolated project
shares a development host with unrelated workloads; those were not modified.

## Dependency qualification limits

The exact source pin `ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b` ran on Vere
`4.6-5a7614f`, the locked pill, and actual base Kelvin **zuse 408**. The framework
supports 408/409/410 in its desk declaration. The game paths above work on this
combination, but the complete dependency is **not cleanly qualified for adoption**:
four bundled shell-tool files fail compilation (`pytz`, dependent calendar/rules,
and `read-terminal`). [Full build details](framework-build-errors.json) are saved.
Runtime logs also emitted `snap-subset-ject-absent` during remote control reads.
The experiment does not patch or silently advance upstream to hide these issues.

The source installer was corrected for initial compilation exceeding the Lens
HTTP deadline, the actual installed shell path, the raw explorer API route,
and alias-registry refresh after approval. A redirect, version match or transport
ACK alone is never treated as successful installation/publication/gameplay.

## Access and remaining work

The [final health check](final-health.json) confirms three running, healthy fakes,
nine compiled game Hoon sources and 18 pure assertions on each, exact deployed
client bytes, working authenticated HTTPS and login pages, explicit cadence, and
no pending command or asset work. Every preexisting proxy mapping was preserved. Access from
Sourceport's browser has **not yet been independently verified**; SSH to that
laptop was unavailable. Deployment URLs, lifecycle configuration and login
material are deliberately outside Git.

Not implemented or measured: public Urbit routes/real keys, network impairment,
physical Android/iOS backgrounding, eight visitors, large maps, full combat,
inventory/loot/equipment, progression, crafting/trading, bans or puzzles. Only the
latest command receipt is replayable; older IDs are rejected without re-execution.
World admission is capped at eight lifetime identities for this disposable slice.
