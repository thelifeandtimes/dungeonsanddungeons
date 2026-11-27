# Dungeons & Dungeons

A peer-to-peer dungeon game on Urbit. Every ship owns a biome world with a
buildable fortress, a keep interior and dungeons. Players leave home to gather
foreign resources, build production hubs, fight, solve puzzles, trade from their
backpacks and raid one another. Trading grants no protection: carried possessions
can be lost on death. Displayed items can be stolen; only the core vault protects
stored items. World owners can ban visitors and items from unwanted creators.

**Status:** The Hearth's art, 3D renderer and mobile interface now support shared
exploration through the hybrid WebRTC/Ames implementation. Open
`/apps/dungeons/play?world=~nec` on each authenticated home ship for the
[three-ship playtest](docs/shared-playtest.md). Movement, keep/dungeon travel,
saved positions, reconnect and simulator handoff use real peer traffic.
Combat, inventory, building, crafting, trading and puzzles remain local-only.
Open [The Hearth](clients/game/index.html) for the complete local prototype;
its [guide](clients/game/README.md) explains that mode.

The [v0.0.1-rc1 judge downloads](https://github.com/thelifeandtimes/dungeonsanddungeons/releases/tag/v0.0.1-rc1)
bundle a native Urbit runtime, a clean `%dungeons` boot pill, and a launcher that
opens an authenticated solo game with persistent local saves. Linux x86-64,
Apple Silicon and Intel Mac packages are provided; native macOS execution is
not yet verified. See the [launcher instructions](release/judge/README.txt).
Build the downloads with `npm run package -- --pill /path/to/dungeons.pill`.

The [hybrid guide](docs/hybrid-exploration.md) covers visitor-hosted WebRTC
simulation, destination-validated checkpoints, Ames home replicas, simulator
handoff/recovery and remote-scry art. The original action-response client remains
at `/apps/dungeons/`, and the compact network diagnostics client remains at
`/apps/dungeons/network`. These use the existing disposable fake network; the
complete game remains in architecture discussion.

For the next cross-device trial, use the [comet setup and playtest walkthrough](docs/comet-playtest.md).

See [setup and tests](docs/exploration-setup.md),
[hybrid protocol](protocol/hybrid-v1.md), and the
[implementation plan](docs/simulator-implementation-plan.md). The
[hybrid qualification report](experiments/hybrid-2026-11-14/README.md) separates
measured live response, durable lag, recovery and asset delivery. The previous stopped
optimization loop is retained in the [benchmark archive](experiments/performance-2026-11-14/README.md).

- Android: Stuart (@thelifeandtimes)
- iOS: Dustin (@jestryn)
- Grubbery backend and web client: shared

Read the [engine design](docs/game-engine.md), [architecture](docs/architecture.md),
[Grubbery research](docs/grubbery-research.md), [network experiments](docs/network-experiments.md),
[visual design brief](docs/visual-design.md), and [contribution workflow](CONTRIBUTING.md).

## License

Except where otherwise noted, Dungeons & Dungeons is licensed under the
GNU General Public License, version 3 only (`GPL-3.0-only`). See [LICENSE](LICENSE)
for the full terms.

Third-party dependencies and artwork retain their existing licenses and notices.
See the [client asset credits](clients/game/ASSETS.md),
[art and renderer notices](clients/game/licenses/),
[runtime notices](release/judge/licenses/), and notices alongside individual assets.

## Local fakeships in tmux

Install a compatible [Urbit/Vere runtime](https://docs.urbit.org/get-on-urbit)
and [tmux](https://github.com/tmux/tmux/wiki/Getting-Started), with `urbit` and
`tmux` on PATH. Linux or macOS works for this workflow. The experiment locks Vere 4.6, its exact pill and the Grubbery source commit in
[`dev/dependencies.json`](dev/dependencies.json). Use that combination; do not
silently upgrade one developer's environment. This optional manual example does
not provision an isolated namespace; create one before launching these commands.

Use two distinct fake galaxies on the **same machine and network namespace**.
They communicate locally, not with live Urbit ships. Separate containers with
separate loopbacks will not form this network automatically. Do not run another
copy of either fake identity on that loopback; different HTTP ports alone do not
isolate its Ames identity. Use a VM or separate network namespace per independent
project network. Keep piers outside the Git checkout.

In a normal terminal, create two tmux windows with shells:

```bash
export DND_DEV_ROOT="$HOME/.local/state/dungeonsanddungeons/devnet"
mkdir -p "$DND_DEV_ROOT"
urbit --version
tmux new-session -d -s dnd-dev -n zod -c "$DND_DEV_ROOT"
tmux new-window -t dnd-dev -n nec -c "$DND_DEV_ROOT"
tmux attach-session -t dnd-dev
```

In the `zod` window, **first boot only** (the `zod` directory must not exist):

```bash
urbit -F zod -c zod -b 127.0.0.1 --http-port 8081
```

Use `Ctrl-b n` to switch to `nec`, then run, **first boot only**:

```bash
urbit -F nec -c nec -b 127.0.0.1 --http-port 8082
```

Let each ship reach its Dojo prompt. If using a pinned local bootstrap pill,
add `-B /absolute/path/to/urbit.pill` to each first-boot command. Use the same
pill on both and record its checksum. Default boot otherwise downloads a pill.
Leave Ames port selection to Vere for these fake galaxies.

In **zod's Dojo**, send `|hi ~nec`; in **nec's Dojo**, send `|hi ~zod`.
Check for successful responses. This establishes a basic messaging smoke test,
not a proof that Grubbery permissions or remote scry work.

Open `http://localhost:8081` and `http://localhost:8082`. Run `+code` in each
Dojo to obtain its login code; keep codes and cookies out of Git and logs.
`Ctrl-b d` detaches without stopping ships; `tmux attach -t dnd-dev` reattaches.

To stop, enter `|exit` in **each Dojo** and wait for the shell prompt. To restart
an existing pier, run the matching command in its window:

```bash
# zod window, from DND_DEV_ROOT:
urbit -b 127.0.0.1 --http-port 8081 zod
# nec window, from DND_DEV_ROOT:
urbit -b 127.0.0.1 --http-port 8082 nec
```

Do not repeat `-F`/`-c` when resuming, run two processes against one pier, or
use `tmux kill-session` as the normal shutdown procedure. After both ships exit,
you may close their shells and session. Snapshot/copy piers only while stopped.

The boot flags were checked against Vere 4.6 and the [runtime reference](https://docs.urbit.org/user-manual/running/vere).
The tmux lifecycle itself was not used for the recorded experiment. The tested
framework installation, deployment, permission and validation steps are in the
[experiment setup](docs/exploration-setup.md).

## Grubbery on the fake network

A fake cannot `|install` from the live `~ricsul-bilwyt`. Start with the source
snapshot identified in [Grubbery research](docs/grubbery-research.md), which also
explains why Lattice's desktop release number is not a Grubbery version.
In a normal terminal, outside this repository:

```bash
mkdir -p "$HOME/.local/src/dnd"
git clone https://github.com/nisfeb/grubbery.git "$HOME/.local/src/dnd/grubbery"
git -C "$HOME/.local/src/dnd/grubbery" checkout --detach ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b
```

On each **new disposable fake**, create and mount the framework desk in Dojo:

```text
|new-desk %grubbery
|mount %grubbery
```

Wait for each mounted directory to appear. In a normal terminal, after setting
`DND_DEV_ROOT` as above, copy the complete framework desk:

```bash
cp -R "$HOME/.local/src/dnd/grubbery/desk/." "$DND_DEV_ROOT/zod/grubbery/"
cp -R "$HOME/.local/src/dnd/grubbery/desk/." "$DND_DEV_ROOT/nec/grubbery/"
```

Then in zod's Dojo:

```text
|commit %grubbery
|install our %grubbery
```

Repeat in nec's Dojo. Wait for compilation, log into each ship, and inspect
`/apps/grubbery`. This adapts the local-desk installation used by
[Lattice's CI bootstrap](https://github.com/nisfeb/lattice/blob/78c055fb742bb516a7114a9049e59145b85d3945/scripts/hoon-build.sh).
Framework installation alone does not install the game; follow the
[deployment and sprite publication steps](docs/exploration-setup.md#framework-and-game). Public-network app sources
preconfigured by the framework may be unreachable on fakes; use local source
for the game desk. Do not change an existing live ship's publisher for this test.

## Remote development

Keep fake-to-fake networking local to one development host. Access the host over
SSH and attach to tmux. For browsers or phones, expose each loopback HTTP service
through your own authenticated HTTPS reverse proxy or private-network service;
keep ship login enabled. Use the same-origin game UI/API to simplify cookies and
streaming. Verify remote subscriptions and phone background/resume, not just a
successful login page. Deployment URLs, piers, keys, and machine-specific runner
configuration belong outside this repository.
