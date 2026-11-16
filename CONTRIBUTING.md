# Development workflow

`master` is the integration and default branch. Use short-lived branches such as
`dustin/ios-connection` or `stuart/android-connection`, push them, open a PR targeting
`master`, and ask the other developer to review before merging. Shared backend or
protocol changes should include client compatibility notes and fixtures.
Branch protection is not yet configured; review is currently a team convention.

```sh
git clone git@github.com:thelifeandtimes/dungeonsanddungeons.git
cd dungeonsanddungeons
git switch -c yourname/feature
```

Source layout:

- `code/`: Grubbery app desk, nexus, marks, and pure Hoon rules
- `tests/`: rule, lifecycle, protocol and two-ship tests
- `clients/web/`: minimal Urbit exploration reference client
- `clients/game/`: local gameplay prototype and selected art
- `clients/network/`: shared Hearth UI, compact diagnostic client and browser simulator
- `clients/android/`: Stuart's client
- `clients/ios/`: Dustin's client
- `protocol/`: versioned schemas, examples and conformance fixtures
- `dev/`: portable fake-network helpers and reproducible dependency manifests

Each developer should have an independent disposable fake network and private
state outside the checkout. A third shared integration network runs reviewed
builds for phone testing. Do not run divergent builds against the same mutable
pier. Record runtime, pill and desk revisions so environments can be recreated.

Start with the [tmux fakeship guide](README.md#local-fakeships-in-tmux) and
[network experiment plan](docs/network-experiments.md). Keep personal runner
tooling and deployment configuration outside this repository.
Run `npm test`, `python3 dev/build.py`, `npm run build:game`, and
`python3 -m py_compile dev/*.py`. Also run `python3 -O -m unittest discover -s tests -p 'test_*.py'`
for installer identity guards. The default tests include both clients and
the terrain streamer; the local client tests do not establish Urbit transport.
CI checks client contracts and reproducible generated assets. The pinned fake
network must additionally pass `dev/check.py` (actual Hoon compile/assertions),
`dev/smoke.py` (actual peer transport/lifecycle), and the optional Chromium UI
battery. See [exact commands](docs/exploration-setup.md). CI does not claim to run
Urbit. The hybrid slice additionally requires the actual Hoon fixtures, three-ship
RTC browser battery and selected-runtime restart probe in the
[hybrid guide](docs/hybrid-exploration.md). Physical Android/iOS verification remains a later release gate.

## Iterating on a Grubbery app

Use a local code source on disposable fakes. Keep the framework pinned separately
from game code. Proposed app layout: `code/nex/dungeons/app.hoon`, `code/lib/`,
`code/mar/`, `code/bill.json`, and `code/version.json`. Never assume an app lives
at a fixed shell path; resolve the installed instance/alias on the selected pin.

For each change: run pure rule fixtures, deploy only changed app files, bump the
app's code version when distributing an update, inspect build status and instance
health, then exercise a route and a real state transition. A version match or HTTP
redirect alone does not prove a healthy app. Test reloads with existing state and
outstanding transfers before merging persistence changes.

Keep four versions distinct: Grubbery framework commit, app distribution version,
wire protocol version, and saved-state schema version. Announce incompatible
protocols before admitting a visitor. Do not make a development branch an
unattended production update source. Upgrade the framework in a separate PR with
both peers on the old/new combinations and with pre-upgrade snapshots.

For a new mechanic, first add a portable input/result fixture, then the Hoon rule,
then the reference web interaction. Stuart and Dustin can implement the same
fixture in their clients independently. Clients share contracts and assets;
rendering technology remains their choice.

## Design first, then independent feature branches

Land the game-design baseline on `master` before starting the networking spike.
The first implementation branch is `feature/network-exploration`: isolated ships,
admission, foreign dungeon traversal, remote-scry art and measured response.
Visual mockups can proceed separately on `design/visual-mockups`, guided by the
[visual design brief](docs/visual-design.md). The experiment report distinguishes delivered behavior from the broader design.

Keep their shared contract small: semantic asset IDs, outdoor/interior map modes,
keep-door/dungeon transitions, anchors and pending/confirmed UI states. Submit
changes to that contract through `master` early, and merge the updated baseline
into both branches. Final art replaces placeholder assets without redefining
collision or turn timing. This workflow needs no backend completion to begin art.
