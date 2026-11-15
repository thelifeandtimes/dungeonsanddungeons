# Shared Hearth: three-ship playtest

This integration combines the selected KayKit/CozyRic art and mobile frontend
with the qualified hybrid exploration transport. It includes the uncommitted
frontend refinements captured from `feature/client-ux` at base `43d6c3e` and
networking from `feature/network-exploration` at `8330e14`.

The accepted first milestone is three real participants, movement, room travel,
saved positions, reconnect and simulator handoff. Combat, inventory, crafting,
building, puzzles and trading remain in the separate local gameplay prototype.
This does not turn proposed architecture documents into final decisions.

The disposable environment was rebuilt with fresh installs after the storage
incident. See [the recovery qualification](../experiments/rebuild-2026-11-15/README.md)
for current validation and storage safeguards. Use the fresh private login codes.

## Fine grid and persistent connections (0.8.0)

Reload existing phone tabs after this update. Movement uses one-metre cells,
three times finer on each axis, while scenery keeps its original size. Saved
positions migrate to the same physical locations. Props and door frames occupy
multiple cells. Travelers cannot share an active cell; an occupied doorway waits
until the other traveler moves. Tap-to-walk routes around other travelers.

Open, executing clients refresh their host lease and exchange keepalives while
idle. Closed or stalled links recover automatically. A suspended phone tab
reconciles when resumed; ~bud continues hosting on the project machine.
See [protocol/map 2](../protocol/hybrid-v2.md) for the version and migration rules.

## Join and explore

For the current phone playtest, **~bud is reserved as a dedicated simulator** on
the project machine. Use **~zod and ~nec** as the phone players, both in ~nec's
world. Keep the ~bud phone tab closed: opening another client for the reserved
ship can fence its dedicated simulator. The phone may suspend its background
tabs; simulation now continues in the dedicated browser. This does not make
background phone tabs render or accept input while suspended.

The ordinary three-browser procedure below applies when the dedicated host is
stopped and each browser is kept active on its own device or desktop window.

Use the existing private HTTPS origins for **~bud, ~zod and ~nec**. On each one,
log in to that home ship and open `/apps/dungeons/play?world=~nec`. The private
operator run sheet retains the machine-specific URLs and authentication setup
outside Git. No new ships, public identities or general networking are needed.

1. On ~bud, choose **Choose a world**, enter **~nec**, and press **Enter world**.
   The first admitted browser claims the simulator when the lease is available.
2. Open the same app on ~zod and ~nec, also selecting **~nec** as the world.
   Each player uses their own ship origin. One active browser session per ship.
3. Walk with WASD/arrows, the left touch stick, or a click/tap on the ground.
   Select a door and press the round action button, or tap the door again to
   walk over and enter. E / Space uses a selected or adjacent door. The keep and
   dungeon both have an exit at their entry point.
4. The status card distinguishes live movement, saved world state and the saved
   home replica. Wait for **Saved to your ship** before testing a reload.
5. **☰ → Reconnect** reconciles the current session. If no browser is hosting
   after its lease expires, reconnecting or attempting a move resumes from the
   saved world and claims the available simulator lease. **Host simulation**
   remains available for an explicit claim. Keep the hosting browser open.
6. Use **Return home** to leave the shared encounter. The durable home receipt
   follows the live outcome. The rich local game and its save remain separate.

On a phone, the world fills the screen, the movement stick and action button sit
under opposite thumbs, and the session drawer docks alongside it in landscape.
Portrait uses the existing bottom-sheet layout. The app has an installable
manifest; its service worker caches only static shell/renderer files. Multiplayer
still needs the home and destination ships online. No live API, login or peer
asset response is served from its offline cache.

App `0.7.4` restores the original mountain courtyard's blended soil/stone
material, environmental models, interior dressing and close camera framing.
The 3D canvas uses antialiasing and up to 2× pixel density, capped at four million
pixels. Character atlases retain their original pixel-art filtering and verified
remote-scry delivery. Static shared-world shadows are reused between frames.

Received adjacent steps animate along their actual grid path, including quick
turns; the camera follows with frame-rate independent easing. Player labels use
the same rendered positions. The short animation buffer is bounded to 320 ms;
it never predicts a move or writes an interpolated position into simulation or
saves. Room changes, changed simulator epochs, re-admission and skipped-step
corrections snap to the received position. Reduced-motion preferences disable
the interpolation and camera easing.

Tap the small map, or press **M**, to switch between following your traveler and
the whole room. **Session → Explore** can walk to either entrance; use the action
button there to enter. The existing collision grid, saved coordinates, simulator
and WebRTC protocol are unchanged. The [visual qualification](../experiments/visuals-2026-11-15/README.md)
separates local rendering checks from the installed-ship verification.

## Transfer or recover the simulator

Under **☰ → Host handoff**:

1. The current host presses **Pause and save** and waits for the saved-tick notice.
2. An already admitted successor presses **Ready to take over**.
3. The current host selects that ship and presses **Transfer simulator**.
4. The successor begins hosting at a new epoch; participants reconnect and move.

The world owner's browser need not be present. Their Urbit remains the durable
authority. Closing or reloading the simulator may discard explicitly unsaved
steps. Recovery resumes from the destination checkpoint and fences the old epoch.
Transfer before leaving if other travelers should continue without waiting for
an expired lease.

App `0.7.3` repairs closed data channels even when WebRTC still reports its peer
connection as connected, and retries unanswered offers after 30 seconds. Returning
to a healthy hosting tab preserves its epoch and provisional movement. Reconnect
can rebuild a participant's link explicitly; if the host's lease expired, the
request first syncs with the world ship before claiming the available lease.
An unacknowledged movement is released when the lease expires, so it cannot leave
the input controls locked indefinitely. Unsaved movement can still roll back on
recovery; only the saved checkpoint is authoritative.

## Implementation boundary

- `clients/network/shared.mjs` supplies the shared shell, session controls,
  keyboard/touch movement, click-to-walk and room interactions.
- `clients/network/presentation.mjs` projects public actors and the exact
  protocol collision grid into the existing Hearth renderer. The projection
  contains no local inventory, save, private vault or puzzle answers.
- `clients/game/renderer.mjs` renders that bounded map with the selected models;
  shared mode never invokes the large local world's terrain provider or rules.
- `NetworkClient` remains the only shared command/state adapter. There is no
  locally simulated movement presented as authoritative multiplayer.
- `NetworkArt` verifies immutable character bytes obtained through the home
  ship's remote-scry path. Environment art is packaged with the app. Browser HTTP
  goes to the home ship and pinned Three.js renderer modules, never a peer's
  file server.

The movement/control protocol, Hoon replay rules, checkpoint format and persisted
state schema are unchanged. App `0.7.2` adds `/play`, its static worker and manifest.
`/network` remains the diagnostic client; `/apps/dungeons/` remains the original
action-response experiment. `clients/game/index.html` remains portable local play
and exposes the same shared view with `?network` on an authenticated home origin.

## Rebuild and reproduce

The optional `dev/stable-host.mjs` runner supervises a headless ~bud browser in
~nec's world. Its private service checks the exact disposable project bindings
and stops for review if the storage guard trips or becomes stale. It uses bounded
browser caches/resources and a single overwritten status file. The installed
script lives outside the checkout. It never starts or restarts Urbit containers.
Only this dedicated browser disables mDNS ICE masking so authenticated peers
can receive numeric VPN/LAN candidates. Its isolated profile grants synthetic
microphone permission to allow VPN interface enumeration; Chromium uses fake
devices, and the simulator never calls `getUserMedia` or sends media tracks.
Startup requires a numeric tailnet candidate. No public STUN or TURN service is
added, and the user's normal browser permissions are unchanged.

```sh
PLAYWRIGHT_MODULE="$DND_PLAYWRIGHT_MODULE" TMPDIR=/tmp/dnd-simulator \
  node dev/stable-host.mjs "$DND_HTTPS_CONFIG" "$DND_STORAGE_CONFIG" \
  /absolute/private/state/simulator-status.json
```

Run one copy. Stop the private service before using ~bud as an ordinary player.
After stopping the simulator, another admitted player can claim the expired
lease; saved world state remains on ~nec.

Keep private configuration and raw browser reports outside the repository. The
three existing isolated fakes are selected explicitly by the saved configuration.
Do not run concurrent browser batteries against the same three sessions.
Increment `code/version.json` whenever deployed app files change: Grubbery pins
the installed desk to an immutable version. The deployer's final checks now
verify the served client bytes as well as successful Hoon compilation.

```sh
python3 dev/build.py
python3 clients/game/build.py
npm test
python3 -m unittest discover -s tests -p 'test_*.py'

for ship in bud nec zod; do
  python3 dev/deploy.py --config "$DND_NETWORK_CONFIG" --ship "$ship" --approve
done
python3 dev/verify-app.py --config "$DND_NETWORK_CONFIG" --code code \
  --ships bud nec zod --output "$DND_RESULTS/source.json"
python3 dev/hybrid-fixtures.py --config "$DND_NETWORK_CONFIG" --ship bud \
  --output "$DND_RESULTS/hoon-fixtures.json"
PLAYWRIGHT_MODULE="$DND_PLAYWRIGHT_MODULE" node dev/hybrid-browser.mjs \
  "$DND_HTTPS_CONFIG" "$DND_RESULTS/hybrid-private.json" 40 20 shared
PLAYWRIGHT_MODULE="$DND_PLAYWRIGHT_MODULE" node dev/shared-browser.mjs \
  "$DND_HTTPS_CONFIG" "$DND_RESULTS/shared-ui"
```

The hybrid battery tests real Ames admission, checkpoints and home replication;
real RTCDataChannels; owner absence/return; handoff; a forged checkpoint; lost
provisional input; participant and simulator reload; and nexus reload. The UI
battery uses real joins, ground taps, keyboard and emulated phone touch, both
rooms, saved-position reload, handoff controls and durable returns. Its fixture
positioning also submits real movement commands; it never patches live state.

These are three ships on one isolated host, using private HTTPS and Chromium.
They establish neither public-network performance nor physical iOS/Android
compatibility. Keep the existing local frontend browser batteries for the richer
gameplay prototype; multiplayer acceptance covers only the agreed exploration
milestone.
