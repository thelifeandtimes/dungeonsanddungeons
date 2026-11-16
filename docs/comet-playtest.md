# Comet playtest

This exercises the compact **shared exploration** client, not the rich local
combat/crafting prototype. Each player needs a distinct live comet running this
same build. A second tab on the same ship is not a second player. The destination
ship stays online; its owner's browser can be closed while visitors simulate.

The playtest build is app **0.6.21**, hybrid wire/rules/map version 1, saved-state
schema 2. See [dependency pins](../dev/dependencies.json) and
[the hybrid protocol](../protocol/hybrid-v1.md). Existing same-host fake results
do not establish public Ames or cross-device WebRTC performance.
The initial host preflight is recorded in [the comet setup report](../experiments/comet-2026-11-15/README.md).

## First trial: tailnet devices and mixed runtimes

Put the participating browser devices and ship hosts on the same private tailnet.
Use each player's home ship's private HTTPS endpoint and start with **Local
candidates**; omit `ice=stun`. Keep that connection mode fixed for this trial.
If admission works but the second browser stays “connecting”, download reports
from both browsers and record the failed connection before trying another mode
in a separate trial.

Private HTTPS access does not force WebRTC onto a Tailscale interface. The
downloaded report shows candidate types, not the selected interface or route;
“host” alone does not prove the live traffic used the tailnet. Ames signaling,
checkpoints and remote scry still use the live Urbit network. This trial measures
devices connected to a tailnet, not a replacement of Ames with Tailscale.

Different lifecycle managers can run the same pinned application. Use the
matching setup path below, then follow the common framework/game installation:

| Setup | Where to run installation steps |
| --- | --- |
| Managed runtime | Create/start the comet through its manager. Use its console for Dojo and its selected pier mount for the framework copy. |
| Direct Urbit process | Use that process's Dojo and the exact pier directory passed to it. |
| Container or VM | Use the selected guest's Dojo. Copy into the host-mounted pier or the corresponding guest directory; a container-only path may not exist on the host. |
| Browser on a phone, tablet or another laptop | No local Urbit, Node or Python is needed for the browser. Install on the machine hosting that player's distinct home comet, then browse to its private HTTPS endpoint. |

Framework installation needs filesystem/Dojo access to the selected comet.
Afterward, the Python deploy/publish helpers can run on any trusted machine that
can authenticate to its home endpoint. Keep per-ship cookies and configuration
separate. Share ship names and endpoint URLs for coordination, never login codes.

## Prepare each participant's comet

Use a **new disposable comet**, a separate pier outside Git, and your runner's
normal comet creation/start operation. Use the locked Vere 4.6 image and pill in
the dependency manifest; verify the pill checksum before boot. Let first boot
finish, obtain the ship identity and login code privately, and check `+vats` in
Dojo. Record the actual base Kelvin and runtime; a live ship can receive updates
after boot. Never use a fake galaxy for this public-network test.

Use a trusted HTTPS origin for a remote browser, or localhost on the same device.
Keep the home ship's login enabled. Expose only its public web listener; never
expose Lens or a native control socket. The browser talks to its own home ship.
It does not log into the destination world's ship.

Clone the game branch on the machine that can access your comet and its mounted
desk. Record `git rev-parse HEAD` and use the same commit as the host:

```sh
git clone --branch feature/network-exploration https://github.com/thelifeandtimes/dungeonsanddungeons.git
cd dungeonsanddungeons
git rev-parse HEAD
npm test
python3 -O -m unittest discover -s tests -p 'test_*.py'
python3 dev/build.py
```

Python 3.11+ and Node 22+ are needed for these helpers. They need no Python package
installation. Set up the pinned framework separately, outside the game checkout:

```sh
export DND_FRAMEWORK="$HOME/.local/src/dnd/grubbery"
git clone https://github.com/nisfeb/grubbery.git "$DND_FRAMEWORK"
git -C "$DND_FRAMEWORK" checkout --detach ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b
```

On the **new comet's Dojo**, create and mount the framework desk:

```text
|new-desk %grubbery
|mount %grubbery
```

Copy the complete pinned desk into that comet's mounted `grubbery` directory.
`DND_PIER` is the host path to this comet's pier, not the repository:

```sh
export DND_PIER=/absolute/path/to/your/new-comet-pier
cp -R "$DND_FRAMEWORK/desk/." "$DND_PIER/grubbery/"
```

Then in that comet's Dojo:

```text
|commit %grubbery
|install our %grubbery
```

Wait for `/apps/grubbery` to load after authenticating. Install from the pinned
local source, **not a live app publisher**. If you already have a private Lens
adapter, `dev/bootstrap.py --config "$DND_CONFIG" --ship "$DND_SHIP"
--framework "$DND_FRAMEWORK" --disposable-comet` automates these desk steps.
The flag attests that the selected pier is disposable; identity and source-pin
checks fail before mutation on a mismatch. The adapter belongs outside Git.

Create a private configuration file outside the checkout, with directory mode
700 and file mode 600. Replace the key with the comet's full name **without `~`**:

```json
{
  "ships": {
    "YOUR-FULL-COMET-NAME-WITHOUT-TILDE": {
      "url": "http://127.0.0.1:8080",
      "cookies": "/absolute/private/state/comet.cookies"
    }
  }
}
```

Set the URL to your actual local or authenticated HTTPS endpoint. Deployment
after framework installation needs only this home HTTP connection:

```sh
export DND_CONFIG=/absolute/private/state/network.json
export DND_SHIP=your-full-comet-name-without-tilde
python3 dev/login.py --config "$DND_CONFIG" --ship "$DND_SHIP"
python3 dev/deploy.py --config "$DND_CONFIG" --ship "$DND_SHIP" --approve
python3 dev/publish.py --config "$DND_CONFIG" --ship "$DND_SHIP"
python3 dev/verify-app.py --config "$DND_CONFIG" --code code --ships "$DND_SHIP" --output /absolute/private/state/installed-source.json
```

The login helper prompts privately. Deployment grants only the game's declared
capabilities, compiles the actual Hoon rules and runs 65 assertions. Publication
uploads developer-owned art to the local home, then publishes an immutable remote
scry namespace. A successful publish alone does not prove another comet can read
it. Every participating comet needs publication, including the world owner.

## Browser connection modes

Open `/apps/dungeons/network` on **your own authenticated comet**. In “Playtest
connection and report”, choose a mode before starting the session:

- **Local candidates:** the original host-candidate configuration. Start here
  when devices share a reachable network. Tailnet HTTPS access to each ship does
  not itself guarantee that the browsers' direct WebRTC candidates can connect.
- **Public STUN (Cloudflare):** adds `stun:stun.cloudflare.com:3478` and reloads.
  It discovers a public address, without relaying game data. This is useful for
  devices on separate networks. The same option is `?ice=stun` in the URL.

STUN is an explicit opt-in external service. There is **no TURN relay configured**;
some NAT/firewall combinations will still fail. Record that failure instead of
calling it a successful Internet test. The endpoint is documented by
[Cloudflare](https://developers.cloudflare.com/realtime/sfu/get-started/connection-patterns/).

The optional `world` URL parameter prefills the destination ship. For this first
trial, use `/apps/dungeons/network?world=~FULL-HOST-COMET-NAME`.
Append `&ice=stun` only for a separately labeled public-STUN trial.

## Walkthrough (two players, about 20 minutes)

1. **Admission without the owner.** Leave the destination's browser closed and
   keep its comet running. On player A's home, enter the destination's full ship
   name, click **Enter world**, then **Host live simulation**. Wait for “hosting”.
   Player B enters the same world through B's own home. Wait for “connected” and
   both players to appear. Do not claim a second simulator during this step.
2. **Explore and check collision.** Click the map, then use arrows/WASD or the
   direction buttons. Initial position is outdoor `(1,1)`. Try walking north or
   west into the outer wall; the actor should stay put. Walk south twice to row 3,
   then east to the keep door `(5,3)`. Crossing fortress grounds stays on the same
   outdoor map. Press **Enter** (or E) at the keep door. Both keep and dungeon use
   the same interior scale. Return to interior `(1,1)` and press **Exit**; then
   walk to dungeon door `(8,3)` and explore its room. Players can overlap.
3. **Live versus saved state.** Move both actors alternately for 30–60 seconds.
   Watch live tick, committed tick and home revision. Brief save lag is expected;
   steadily growing unsaved work, a paused simulator or missing home updates is
   a failure to record. Health remains fixed at 100; there is no networked combat.
4. **Art during movement.** On the first foreign visit, placeholders may appear
   while the selected character atlas loads. Continue moving. The home retrieves
   foreign bytes exclusively through Ames remote scry, validates their digest,
   and serves them to its browser through local HTTP/Eyre caching. Reloading can
   reuse browser/home/runtime caches; a faster reload is a **warm** observation,
   not proof of a new cold scry. Collision must work with placeholders too.
5. **Controlled simulator handoff.** A clicks **Pause and commit for handoff**
   under “Session and handoff”. Wait for the committed-tick notice. B clicks
   **Ready to take over**. A enters B's full home ship name as Successor and
   clicks **Transfer simulator**. B should become “hosting”; A reconnects to B.
   Resume movement. The owner's later arrival uses this same handoff process;
   it does not automatically preempt an active visitor.
6. **Reconnect and reconcile.** Download a report on each browser first. Reload
   the visitor, then use **Reconnect** if needed. Confirm both see the same
   committed position. Separately reload the simulator while movement is pending:
   an unsaved suffix may roll back, and a new epoch fences the old simulator.
   Do not stop the ship runtime for this browser recovery test. Record how long
   recovery takes and whether progress resumes, pauses or fails.
7. **Return.** Click **Return home** and wait for the committed actor/home replica
   to reflect return. Download reports again before closing either browser.

Use one active client per ship. Only eight lifetime participant identities fit
the current encounter; coordinate before inviting more. This is a cooperative
test, not a secure raid/economy release: simulator behavior is replay-validated,
but individual input signatures and malicious-host protections are incomplete.

## What to report

“Download playtest report” exports bounded numeric browser observations, public
ship names, connection state/candidate **types**, checkpoints, corrections,
rollback counts and queue/loading indicators. It excludes raw SDP, ICE
credentials, cookies and network addresses. Reports describe this page lifetime;
download **before and after** reload. Reports are not a packet capture or proof
of cross-ship asset transport by themselves.

Alongside each report, note device/browser, whether devices shared a LAN/tailnet
or used separate Internet connections, selected ICE mode, who simulated, and
which walkthrough step failed. Preserve failed joins, setup time, disconnections,
save lag, queue growth, corrections and first-versus-repeat loading. Do not
confuse local-simulator response or candidate-pair RTT with another player's
application response. The report labels local and WebRTC outcomes separately.

An operator with authenticated access to two test comets can additionally run
`dev/publish.py --config "$DND_CONFIG" --ship HOST --reader VISITOR` to verify
exact remote-scry bytes and digests. Keep both cookies private. Do not clear
caches or run mutation/reload batteries while people are playing.

Before inviting players, an operator can reproduce the **single-comet** browser
preflight with `PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs node
dev/comet-browser.mjs "$DND_CONFIG" "$DND_SHIP" /absolute/private/state/browser.json
--idle-lab`. Set `CHROMIUM_PATH` if Chromium is not `/usr/bin/chromium`. This opens
an isolated authenticated browser, walks both interiors, downloads a report and
tests committed reload/return. Run only on an idle disposable comet; it admits
and moves the local actor. It does not establish cross-comet transport.
