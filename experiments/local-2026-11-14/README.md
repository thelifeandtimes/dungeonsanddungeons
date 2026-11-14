# Experiment 01: local-fake foreign-world exploration

The runnable slice uses real Grubbery peer messages and Gall remote-scry reads
between three distinct local fake galaxies. It is **not public Urbit network
performance**. See [setup](../../docs/exploration-setup.md),
[protocol](../../protocol/README.md), [dependency lock](../../dev/dependencies.json)
and [host/topology metadata](environment.json).

The exploratory latency comparison is running on one consistent pair (`~bud`
home, `~nec` destination): two 100-command explicit trials, 100 commands during
one cold-pack launch, 100 during a warm-cache launch, and 60 commands at each
candidate window. These are shorter than the proposed 1,000-command qualification,
which remains unfinished. No missing samples are presented as measurements.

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

[Headless Chromium over private HTTPS](browser-final.json) passed eight checks:
real admission, movement, reload snapshot reconciliation, warm device cache,
narrow layout, no JavaScript exceptions, same-origin requests, and initialization.
The post-reload observation recorded shell initialization at 541 ms, first
reconciled state at 1,047 ms, art at 1,054 ms, no observed long tasks and a maximum
feedback-frame delay of 1 ms. These are individual observations, not population
percentiles or a physical-phone claim.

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

Three dedicated private HTTPS endpoints were checked locally with authenticated
ship UI/API access. Every preexisting proxy mapping was preserved. Access from
Sourceport's browser has **not yet been independently verified**; SSH to that
laptop was unavailable. Deployment URLs, lifecycle configuration and login
material are deliberately outside Git.

Not implemented or measured: public Urbit routes/real keys, network impairment,
physical Android/iOS backgrounding, eight visitors, large maps, full combat,
inventory/loot/equipment, progression, crafting/trading, bans or puzzles. Only the
latest command receipt is replayable; older IDs are rejected without re-execution.
World admission is capped at eight lifetime identities for this disposable slice.
