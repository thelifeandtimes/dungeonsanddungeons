# Running experiment 01

This is a disposable local-fake experiment. It uses the exact versions in
[`dev/dependencies.json`](../dev/dependencies.json), not the live publisher or
whatever happens to be at the tip of `dist/single-release`. The measured
qualification and remaining failures are in [the experiment report](../experiments/local-2026-11-14/README.md).

## Isolated runtime and private state

Provision three **distinct** fake galaxies (`~zod`, `~nec`, `~bud`) with the locked
Vere image and pill. Verify the pill SHA-256 before boot. They must share one
project network namespace/loopback, isolated from all other fake networks. Boot
fresh piers once with `-F <identity>` and the pinned `-B <pill>`; resume existing
piers without `-F`. Never run two processes against one pier. Piers, lifecycle
configuration, owner cookies and Lens adapters stay outside this checkout.
Use your runner's normal start/stop operations. The optional tmux example in the
README is not the measured provisioning method and does not create isolation.

Map only the selected ships' HTTP ports to host loopback. Do not expose the
administrative Lens port. Log in on each ship and obtain its code privately.
Copy `dev/network.example.json` **outside Git**, replace its values, and restrict
it and its containing directory to your user. `admin_command` is an argument
array for a local adapter: read one JSON Lens request from stdin, POST it to the
selected ship's loopback Lens listener, and return its response on stdout.
The adapter must target the selected disposable fake, not a public ship.
Installation needs it; normal deployment/tests only need authenticated Eyre.
For the Omabit project, `dev/lens_adapter.py` checks project and storage bindings,
reads the selected container's `.http.ports`, and verifies `our` before sending
an administrative request. Lens ports are assigned dynamically; do not derive
them from member order or assume they remain unchanged across restarts.

```sh
export DND_CONFIG=/absolute/private/state/network.json
python3 dev/login.py --config "$DND_CONFIG" --ship zod
python3 dev/login.py --config "$DND_CONFIG" --ship nec
python3 dev/login.py --config "$DND_CONFIG" --ship bud
```

## Framework and game

Clone the framework outside this repository, then detach at the lock:

```sh
git clone https://github.com/nisfeb/grubbery.git /absolute/private/src/grubbery
git -C /absolute/private/src/grubbery checkout --detach ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b
python3 dev/bootstrap.py --config "$DND_CONFIG" --ship zod --framework /absolute/private/src/grubbery --disposable-fake
python3 dev/bootstrap.py --config "$DND_CONFIG" --ship nec --framework /absolute/private/src/grubbery --disposable-fake
python3 dev/bootstrap.py --config "$DND_CONFIG" --ship bud --framework /absolute/private/src/grubbery --disposable-fake
```

Bootstrap verifies the clean source SHA, creates/mounts `%grubbery`, copies the
complete desk, commits it, **unmounts the Unix source**, and installs from the selected fake itself. The
explicit flag is the operator's assertion that the pier is disposable: a galaxy
name alone cannot prove fake status. Initial compilation can outlive the Lens
HTTP response; readiness is checked separately. No live publisher is installed.
Use `+vats` to check the actual base Kelvin (the measured pill reports zuse 408).

The mount is closed even after a failed or lost commit response. An unconfirmed
unmount fails installation and needs review. Keep subsequent game uploads on the
framework API; leave the framework's Unix mount closed during play. A previous
test ship accumulated 55,240 repeated `%into` imports of the same framework desk,
consuming about 402 GB in event records. Source size alone does not bound a pier's
persistent event history.

### Storage budget

The entire experiment has a **40 GB decimal soft budget**, including both
worktrees, piers, private evidence, temporary artifacts and shared runtime inputs.
Configure `dev/storage_guard.py` outside Git with the exact runner/project IDs,
three fake member storage IDs, selected roots, temporary artifact globs and a
shared-input allowance. Include the managed boot-pill copies, cached pill and
reused test-tool installations as measured roots, with a reserve for shared
image/runtime overhead. It counts allocated blocks without following symlinks or
double-counting hard links, adds container writable layers and logs, and records
a single bounded status file. Missing required roots fail the measurement.

The installed private timer checks every 30 seconds. It brakes at **32 GB**,
leaving room for graceful shutdown, and also detects event-log growth above
**128 MiB/minute** after installation's initial grace period. Emergency shutdown
rechecks exact project/runner/member/storage labels and stops only the three
bound disposable containers, independently of the manager API. It never prunes,
deletes, restarts ships or stops the namespace anchor. A triggered stop stays
latched for review and retries incomplete stops. This is an operational safeguard,
not a filesystem quota.

```sh
python3 dev/storage_guard.py --config "$DND_STORAGE_CONFIG"           # measure
python3 dev/storage_guard.py --config "$DND_STORAGE_CONFIG" --enforce # apply guard
```

Bind the config to every freshly created project's IDs before enabling its timer.
Install the tested guard script into private operator state and point the timer's
service there, so switching Git branches cannot remove the running safeguard.
Keep any retired-project audit compact; do not retain full disposable piers as
backups. Preserve unrelated ship data. `~sarlev` is excluded from all project work.

```sh
npm test
python3 dev/build.py
python3 dev/deploy.py --config "$DND_CONFIG" --ship zod --approve
python3 dev/deploy.py --config "$DND_CONFIG" --ship nec --approve
python3 dev/deploy.py --config "$DND_CONFIG" --ship bud --approve
python3 dev/publish.py --config "$DND_CONFIG" --ship zod --reader nec
python3 dev/publish.py --config "$DND_CONFIG" --ship nec --reader zod
python3 dev/publish.py --config "$DND_CONFIG" --ship bud --reader zod
```

`--approve` grants this experiment's declared local capabilities and the public
paths enumerated in `code/nex/dungeons/groups.json`: game inbox pokes and
protocol metadata reads. Sprite source/cache bodies and saved game state remain
private. Use it only on the disposable test ships. The pinned shell requires a registry refresh
**after** permission approval; the helper performs it, then reloads the instance.
It discovers the installed instance through the actual tree, instead of assuming
an old `shell.shell` path. The source code tree is `/dnd-dev/code`; do not reuse
that source name for unrelated work. Updates upload changed text, set the version
last, and inspect every game Hoon build plus instance/process errors. The
framework's unrelated tools are not silently treated as successful builds.

The dedicated source tree must match the selected snapshot. Deployment refuses
unexpected extra files; `--prune` explicitly removes stale files within
`/dnd-dev/code` before writing the new version. Use this option when removing retired diagnostic source, so an installed app
cannot silently retain a discarded library.
It does not touch application session data or another desk's source.

Deployment also verifies the local `dungeons` discovery binding. The performance
run found one missing local entry even while remote discovery probes succeeded.
With `--approve`, the helper repairs an absent entry through the supported
`link-set` configuration action only if the sole advertised claimant is this
instance. It refuses to replace an existing binding to another instance. This
is setup qualification, not a change to the framework's discovery implementation.

The publisher uploads binary PNGs to local data grubs, then requests `grow`.
Only a second ship's `keen` read and exact-byte comparison establish publication.
The 30-second remote-read limit is intentional; a 1 MiB pack exceeded the initial
eight-second limit. Larger fixtures are generated, valid PNGs with deterministic
incompressible ancillary chunks; only the 204-byte atlas is checked in.

## Play and verify

Open the authenticated home ship's `/apps/dungeons/`. Choose another installed
ship, visit, walk south twice and east to the keep door `(5,3)` or dungeon door
`(8,3)`. The dashed fortress boundary changes neither map nor coordinates.
Enter a door to use the common interior scale. Return to interior `(1,1)` to
exit, or choose Return home. The browser can queue one next action. A pending
outline is not confirmed movement; the host snapshot is authoritative.

```sh
python3 dev/check.py --config "$DND_CONFIG" --ship zod
python3 dev/smoke.py --config "$DND_CONFIG" --home zod --host nec --output /absolute/private/results/smoke.json
node dev/browser.mjs "$DND_CONFIG" bud nec /absolute/private/results/browser.json
```

The optional browser test needs Chromium and Node 22+, uses a temporary browser
profile, reads the private cookie file in memory, and drives the actual UI and
transport. It does not reuse a personal browser profile. Tests mutate only game
sessions on the explicitly selected fakes. Do not run the smoke battery and a
latency trial on the same ships simultaneously unless deliberately measuring
that contention. The smoke battery reloads both game instances.

## Reproduce measurements

```sh
python3 dev/driver.py --config "$DND_CONFIG" --home bud --host nec --count 1000 --warmup 20 --window 0 --output /absolute/private/results/explicit-1.jsonl
python3 dev/driver.py --config "$DND_CONFIG" --home bud --host nec --count 1000 --warmup 20 --window 0 --output /absolute/private/results/explicit-2.jsonl
python3 dev/driver.py --config "$DND_CONFIG" --home bud --host nec --count 1000 --warmup 20 --window 0 --asset 1m --output /absolute/private/results/load.jsonl
```

Repeat with `--window 250`, `500`, `1000`, and `2000`. A shorter exploratory
sample is permitted but must not be called a 1,000-command qualification.
Each JSONL file records metadata, every attempted command (including failures),
host queue timing and a summary. It stops on an unresolved command rather than
advancing the ID and hiding the timeout. Reconcile `/state` before retrying.
A fresh home/publisher pair is a useful separate condition, but does not prove
every runtime cache is empty. Use unique namespace paths and unique bytes for a
first-read experiment; evicting the app cache alone does **not** clear Vere/Ames
namespace caches. `--asset` starts
one concurrent transfer; record which cache layers were already warm.

The HTTP driver measures through the home ship to the actual destination and
back. Its monotonic elapsed time excludes rendering; browser shell/art timings
are a separate observation. Per-host durations never subtract clocks on two
machines. A world with only one outstanding command per player cannot establish
high-concurrency throughput or multi-player fairness.

For another-device access, add dedicated private HTTPS mappings for each ship,
keep ship login enabled, and verify all preexisting proxy mappings remain
unchanged. Record local HTTPS checks separately from laptop/phone checks. Do not
publish machine addresses or personal lifecycle configuration in Git.

To run the same comparison matrix used by the first exploratory report:

```sh
python3 dev/battery.py --config "$DND_CONFIG" --output-dir /absolute/private/results/new-trials --samples 100 --window-samples 60
/usr/bin/python3 dev/report.py /absolute/private/results/new-trials
```

For a fresh pair whose 64 KiB/256 KiB packs have not been fetched, also run:

```sh
python3 dev/parallel-assets.py --config "$DND_CONFIG" --home zod --publisher bud --output /absolute/private/results/parallel-assets.json
```

This check deliberately requires two **new** remote reads; a cache hit is not
accepted as a concurrency test. Run it separately from the cadence matrix.
`dev/asset-stress.py` covers missing reads, the third-fetch bound, cancellation
and reload. Its selected third-fetch pack must likewise be uncached.

`report.py` needs Matplotlib; the other drivers use only the standard library.
The full planned qualification uses the battery's default 1,000 samples for each
condition. The first report deliberately labels its shorter trials exploratory.
All principal comparisons use the same home/destination pair to avoid confusing
identity/routing differences with scheduling or loading effects.

For an **idle, exclusively controlled lab**, `dev/clear-asset-cache.py --config
"$DND_CONFIG" --ship zod --idle-lab` removes only the game's app cache and asset
counters, then reloads to initialize them. It refuses active reads. It preserves
sessions and publication sources, and does not clear the runtime namespace cache;
a subsequent transfer is not necessarily cold remote scry. Do not run it during
a performance trial or a human playtest.

The checked-in evidence also includes single-read and container-resource charts.
Regenerate all report figures with a Python environment containing Matplotlib:

```sh
python3 dev/report.py experiments/local-2026-11-14
python3 dev/loading-report.py experiments/local-2026-11-14
```

`loading-report.py` reads the named smoke observations and resource JSONL in that
evidence directory. It does not synthesize absent samples for a new experiment.

## Retained correctness checks

The performance loop is closed; see the [benchmark archive](../experiments/performance-2026-11-14/README.md).
Cleanup app 0.5.48 retains the movement-qualified 0.5.44 implementation and removes
synthetic performance/fresh-scry endpoints. No new latency claim is attached to
this cleanup version. Use the source tree matching the deployed version.

```sh
export DND_CODE=/absolute/path/to/dungeonsanddungeons/code
python3 dev/smoke.py --config "$DND_CONFIG" --home bud --host nec --state-migration --output /absolute/private/results/smoke.json
python3 dev/inbox-proof.py --config "$DND_CONFIG" --code "$DND_CODE" --home bud --host nec --idle-lab --output /absolute/private/results/inbox.json
python3 dev/transport-proof.py --config "$DND_CONFIG" --home bud --host nec --idle-lab --output /absolute/private/results/transport.json
python3 dev/cache-integrity.py --config "$DND_CONFIG" --home bud --host nec --second zod --idle-lab --output /absolute/private/results/cache.json
python3 dev/eyre-cache.py --config "$DND_CONFIG" --home bud --host nec --pack tiny --output /absolute/private/results/eyre.json
python3 dev/verify-app.py --config "$DND_CONFIG" --code "$DND_CODE" --ships zod nec bud --output /absolute/private/results/source.json
```

The cache checks deliberately alter only the selected disposable home cache;
run them in an idle lab. Remote-byte proof, exact source verification and native
Eyre delivery test different boundaries. The optional restart probe requires an
explicit private lifecycle adapter; never substitute arbitrary process kills.

## Local game client

The imported client and selected art are in [clients/game](../clients/game/README.md).
Open its generated index.html directly, or rebuild with `npm run build:game`.
`npm test` runs both clients' contracts and terrain tests. The local game's
multiplayer adapter remains a stub; the Urbit exploration UI is still the separate
`/apps/dungeons/` reference client. Importing the art does not publish it over
remote scry or wire the local simulation into the nexus.

Cleanup validation on November 14, 2026: app 0.5.48 compiled on all three fakes
and passed 37 real-ship smoke assertions, 11 inbox permission checks, 8 transport
checks (including removal/restoration of the publisher HTTP source fixture),
34 cache integrity checks and 37 authenticated Eyre-cache checks. Exact source
verification passed 24 checks per ship; all 1,441 pinned framework files matched
and the separate diagnostic Gall agent/source was retired. All queues were idle
with no pending commands, crashed fibers or skipped messages. The integrated
local client passed 42 combined unit tests and 25 browser checks; art and HTML
regenerated without changes. These are local correctness checks, not a new
latency trial or independent Sourceport-device verification.

## Hybrid simulator experiment

App 0.6.20 adds `/apps/dungeons/network` alongside the original action-response
client. Follow the [hybrid guide](hybrid-exploration.md) for admission, simulator
leases/handoff, fixture replay and actual WebRTC/Ames tests. It uses the same
qualified framework/runtime/pill and existing asset transport. Republish the
selected `hearth` atlas on participating ships after updating the app. The
original experiment's cadence setting applies only to its original protocol,
not to the separate hybrid checkpoint interval.
