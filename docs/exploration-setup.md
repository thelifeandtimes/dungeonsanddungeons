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
complete desk, commits it and installs from the selected fake itself. The
explicit flag is the operator's assertion that the pier is disposable: a galaxy
name alone cannot prove fake status. Initial compilation can outlive the Lens
HTTP response; readiness is checked separately. No live publisher is installed.
Use `+vats` to check the actual base Kelvin (the measured pill reports zuse 408).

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

`--approve` grants this experiment's declared local capabilities and shares only
`/main.sig` (poke) and `/protocol.json` (peek) through the `dungeons` alias. Use it
only on the disposable test ships. The pinned shell requires a registry refresh
**after** permission approval; the helper performs it, then reloads the instance.
It discovers the installed instance through the actual tree, instead of assuming
an old `shell.shell` path. The source code tree is `/dnd-dev/code`; do not reuse
that source name for unrelated work. Updates upload changed text, set the version
last, and inspect every game Hoon build plus instance/process errors. The
framework's unrelated tools are not silently treated as successful builds.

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
Use a fresh home/publisher pair for a truly cold remote-scry cache: evicting the
app cache alone does **not** clear Vere/Ames namespace caches. `--asset` starts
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
