# Networking and turn-cadence experiments

This remains the broader proposed test plan. The first local-fake implementation
and its raw measurements are recorded in [experiment 01](../experiments/local-2026-11-14/README.md).
Unmeasured items below are requirements for later experiments, not delivered features.
The prior performance loop is stopped; its [retained findings](../experiments/performance-2026-11-14/README.md)
record the measured gains and unmet target. The [next experiment boundary](performance-experiments.md)
separates live simulation, durable checkpoints and incremental home replication.
Browser-to-home HTTP and authenticated Eyre caching remain allowed; cross-ship
file bytes still require remote scry. The [hybrid slice](hybrid-exploration.md)
now implements the compact movement/checkpoint/home-replica flow; the broader
workload and transport matrix below remains a later qualification plan.
The goal is to choose a game loop from measured Urbit/Grubbery behavior, including
cold asset loads, rather than infer real-time suitability from local fake ships.

## Measure the whole action path

Track a command ID through client -> home ship -> destination nexus -> resolver
-> home ship -> client. Use client monotonic time for end-to-end latency; report
per-host processing durations without subtracting clocks on different machines.
Separate receipt/transport ack, gameplay acceptance and rendered authoritative
result. Record p50/p95/p99, failures/timeouts, queue depth, event-loop stalls,
CPU, memory, commands/sec, asset throughput, cache hits and prediction corrections.
Keep raw samples plus runtime/pill hashes, Kelvin, framework/game SHA, client
version, host hardware and topology. Logs must omit login/session secrets.

Run idle baselines, then at least 1,000 commands per relevant condition after a
warm-up. Repeat independent trials; report sample count and failures instead of
excluding timeouts from percentiles. For long disconnect/restart tests, report
recovery time separately. Confirm all peers use the intended pin.

## Test tiers

1. **Pure rules:** deterministic fixtures, equipment conflicts, movement legality,
   damage/status timing, skill awards, loot claims and puzzle solutions.
2. **Two local fakes:** same host/network namespace, distinct identities. Exercise
   actual Grubbery peer messages and remote scry, not a mocked HTTP server.
3. **Impaired test environment:** isolated VM/namespace or proxy/fault harness;
   test 50/150/300/600 ms RTT, added 0/50/150 ms jitter, and 0/1/5% packet loss.
   These are experimental inputs, not estimates of Urbit latency. Inject delay
   separately on client-to-home and ship-to-ship paths. Never alter a shared
   host's general networking to run a game test.
4. **Controlled real ships and phones:** measure actual routes on Wi-Fi/mobile,
   including background/resume, route changes and a busy destination. Fakes do
   not test public-network routing, real keys, or typical host resource contention.

Start with one visitor, then 2, 4 and 8 in one encounter. Cross actor counts of
1/10/50 with progressively larger maps in targeted tests, not an unbounded full
Cartesian product. Run both directions; host and visitor need not experience
identical latency.

## Candidate scheduling modes

Compare explicit action/response turns with host-scheduled windows of **250, 500,
1,000 and 2,000 ms**. These numbers are candidates, not promised responsiveness.
Render at the device's normal frame cadence regardless of network tick cadence.
Clients may queue one next action and show a pending indicator. Do not require
all clients to ack each animation frame or let a missing peer block everyone.

For scheduled mode, publish the rule/window version, authoritative turn index,
receipt cutoff, late-command policy and stable tie order. An accepted command
must never resolve twice. Slow clients move to the next eligible window, rather
than supplying an old timestamp to rewrite a resolved fight. Cap Speed-derived
recovery so it cannot imply a network rate the simulation does not support.

Proposed acceptance targets, to revise after playtests:

- Local input feedback appears within 100 ms, even while an outcome is pending.
- Measured p95 command/result latency fits within the intended turn window with
  scheduling headroom; p99 does not create accumulating queue/backlog.
- Under sustained intended load, at least 95% of eligible submitted actions meet
  their advertised resolution window. Report fairness separately for both players.
- Cold art must not starve the command channel; measure p95 against warm baseline.
- Corrections are understandable, bounded and do not fabricate confirmed rewards.

If even 2-second scheduling fails the target on supported conditions, use explicit
turns or narrow encounter scope. Do not mask an overloaded backend by extending
client speculation indefinitely. Match telegraphs and interaction design to the
chosen pacing; reflex PvP must wait for evidence.

## Asset experiments

Use versioned test packs of roughly 64 KiB, 256 KiB and 1 MiB (test inputs, not
limits), on cold ship+device, warm ship/cold device, and warm device caches.
Record time to world shell, first visible terrain, first actionable scene, full
current-zone art and optional prefetch completion. Test exterior -> fortress grounds -> keep ->
dungeon priority changes, rapid zone switching and cancellation.

Prove payload bytes use remote scry by tracing the namespace request and checking
the delivered digest. Disable the payload peek/HTTP fallback so a failed remote
read cannot masquerade as success. Control manifests may use authenticated peer
messages. Test missing/culled revisions, wrong marks, malformed/oversized image
bodies, duplicate fetches and host disappearance. Existing valid cache entries
may render; invalid data never becomes trusted art.

A particularly useful contention test: start a cold dungeon pack transfer, then
run movement/combat from the other phone. If atlas loading stalls commands, reduce
pack size/concurrency, move decoding off the UI thread, and profile nexus work
before adjusting the game cadence. Also measure memory/cache growth after repeated
visits; a successful first load does not establish stable operation.

## Correctness and lifecycle gates

- Deny unauthorized world edits, vault reads, nonparticipant commands and forged
  sender/epoch fields. Test actual foreign paths after permission changes.
- Retry each move/loot/equip command before and after reload. Apply it once.
- Reject an off-hand shield with a two-handed weapon; conserve item references.
- Resolve two simultaneous claims on one displayed item without duplication.
- Re-publish an old layout after theft; the stolen item must not reappear.
- Interrupt every transfer phase; reconcile after reconnect, retaining uncertainty
  where required instead of granting both parties the item.
- Run the same abilities against player and monster actors, with deterministic
  random input and equal rules. Verify costs, range, defenses, statuses and death.
- Reload while a minigame is active, while escape is awarded, and after its console
  is stolen. A completion receipt applies once to its intended challenge only.
- Disconnect a puzzle participant or host; resume progress or recover control with
  the published forfeit policy. No duplicate rewards and no permanently trapped UI.
- Upgrade a populated game instance; characters, vault, displays, receipts and
  puzzle progress survive. Reestablish subscriptions and drain late callbacks.
- Open chests twice and concurrently; one generated content set, one claim/item.

- Refuse banned visitors and creator-banned cargo before entry. Include equipment,
  nested containers, restacked lots and crafted descendants. Recheck stale
  preflights against the current policy; refusal cannot delete departure cargo.
- Apply a ban during a visit, trade and pending transfer. Previously committed
  ownership stands; removed gear stops contributing bonuses; recovery never
  duplicates, confiscates or restores already-lost items.
- Reject a trade containing vault items, stale offers or invalid quantities. An
  offer change clears both confirmations; two trades cannot reserve the same lot.
- Order death immediately before/after trade commit, including lost receipts and
  restart. Starting cargo and equipped gear must be lootable once, with no trade
  immunity or restoration of the departure snapshot.
- Consume multi-biome ingredients once, retain provenance and reject a locally
  self-sufficient advanced recipe. Reload crafting/harvest jobs without double
  issuance. An inbound gift alone does not satisfy a personal foreign expedition.
- Walk across a fortress boundary without changing map coordinates or scale; use
  its keep door to change to interior mode. Reconnect in both locations, and
  preserve an exit when a structure is moved/removed during an active visit.

## First experiment deliverable

A minimal game nexus, a two-ship driver, one tiny sprite atlas and a web control
panel: admit a visitor from ship A into ship B's world, walk through a dungeon
entrance, explore a small room using authoritative collision, and return. Send
moves, receive accepted revisions, load the atlas through remote scry, disconnect,
reconnect and repeat. The same outdoor renderer covers fortress grounds; a keep
entrance uses the same mode transition as the dungeon. Use placeholder art against
the shared [visual design brief](visual-design.md), not a second asset contract.
Full trading, resource progression and combat are later gates above, not
prerequisites for measuring this first exploration loop. Save reproducible
measurements and a cadence decision before building the complete combat/content system. Plot latency
and loading distributions when data exists; no simulated numbers should be
presented as measured performance.

## Branch sequencing

Merge the design baseline to `master` first. Start the networking/exploration
experiment on `feature/network-exploration` from that merged baseline in a later
step. Visual work can proceed on `design/visual-mockups` from the same baseline.
Branch names are planned, not evidence those branches or deliverables exist.
Merge contract changes through `master` in small PRs so art and the experiment
continue to agree on IDs, map modes, anchors and loading states. This document
specifies experiments; it does not claim they have been run.
