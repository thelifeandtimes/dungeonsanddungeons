# Hybrid exploration implementation

Implemented experiment on `feature/network-exploration`. The implementation plan and
qualification checklist is in [simulator-implementation-plan.md](simulator-implementation-plan.md).
This is a compact multiplayer exploration mode alongside the rich local game.
Combat, transferable cargo, progression, crafting and puzzles remain local-only.

## Running the client

The integrated art/mobile client is now at `/apps/dungeons/play` on the same
authenticated home origin. See the [shared Hearth playtest](shared-playtest.md).
It uses this same protocol and runtime; `/network` retains the compact lab UI.

Install the application with the existing [qualified runtime/pill/framework setup](exploration-setup.md).
The live client is at `/apps/dungeons/network` on each player's home ship. The
original action-response client remains at `/apps/dungeons/`. The portable Hearth
client also exposes the network mode with `?network`; it needs to be served from
an authenticated home ship origin to use the same-origin API.

Enter a destination ship, then let one admitted client claim the live simulator
lease. An owner browser is not required: an admitted visitor can host while the
world ship persists the encounter. Other participants connect to that simulator.
The world owner's later arrival does not silently replace the active simulator.

For a controlled handoff, the outgoing simulator pauses and commits, the successor
clicks Ready, then the outgoing simulator transfers the lease to that ship. The
successor must already have a live connection and the exact committed tick. The
destination increments the epoch before the successor starts. Reconnect on a
simulator browser also establishes a new epoch from committed state. An expired
lease may be claimed by another admitted client.

The UI distinguishes live tick, committed destination tick and home replica
revision. A live accepted move can still be lost if the simulator disappears
before checkpoint commit. Queues and unsaved history are bounded; persistence
failure pauses live progress. A rejected checkpoint pauses and recovers through a
new epoch so all participants discard its provisional suffix. The interface does not imply that a channel open,
HTTP reply or Ames transport acknowledgement is a durable game outcome.

## Code and protocol

- `clients/network/`: deterministic simulation, durable home gateway, authenticated
  WebRTC signaling/session binding, browser simulator, network view and art loader.
  It reuses the imported client's sprite drawing contract and selected Wayfarer
  art. The local gameplay engine continues to be a separate behavior prototype.
- `code/lib/dungeons-live-rules.hoon`: pure independent checkpoint replay and
  complete public-state claim comparison. Illegal movement does not change
  position; rejected inputs consume their sequence. Health is fixed at 100 in
  this slice, and clients cannot upload a new health value.
- `code/lib/dungeons-live-control.hoon`: admission, leases, checkpoint decisions,
  revisioned home updates, bounded outboxes and deduplication.
- `code/lib/dungeons-live.hoon`: persistent serialized nexus writer, authenticated
  peer inbox, application ACKs, delivery workers and authenticated home HTTP routes.
- [Protocol and limits](../protocol/hybrid-v1.md), with
  [portable replay fixtures](../protocol/fixtures/hybrid-v1.json).

Idle simulation frames do not advance durable ticks in this slice; there are no
autonomous combat/world timers. A five-second heartbeat renews an idle lease. The
destination clock permits at most 20 input frames per second with an 80-frame
catch-up budget. This caps durable speed without changing Urbit or Grubbery.

The new state is saved separately in `hybrid.noun` (schema 2); the original
exploration state and its schema-2 migration remain intact. The hybrid schema-1
migration preserves the encounter, pending requests and outboxes while adding
the destination-clock budget to the lease. Peer permissions add
only a typed poke inbox, not saved-state reads. The writer records transitions and
outgoing work before acknowledging an incoming application packet. Peer resolution
and sends happen in separate workers. A transport ACK cannot remove an outgoing
packet; the receiver's application ACK does so after it saves the transition.
Idle workers drain late completions from timed-out calls, separately from valid
application receipts, so reconnects cannot accumulate those abandoned results.

Home replicas contain only the admitted actor's committed public fields. Updates
carry a base and resulting replica revision. A missing base requests a full
current actor snapshot, while duplicate revisions have no effect. The home is not
a second live writer. This experiment does not yet reserve or settle real cargo.

SDP offer/answer messages travel through authenticated home and destination
Grubbery nexuses over Ames. The destination binds their source, target sessions
and simulator epoch. Browser DTLS then binds each live connection to its exchanged
SDP; a channel must complete an additional session/connection hello before sending
inputs. Live messages are small, ordered reliable data-channel messages. No Trunk
or Glurff code was vendored, and no changes to core, Gall or Grubbery are required.

## Assets and reproducible builds

`assets/hearth.png` contains two direction-aware clips from the imported Wayfarer
preset. Its manifest records the source hash, license notice, frame counts and
anchors. Rebuild it with `dev/build-game-atlas.py` using Pillow 13.0.0, then run
`python3 dev/build.py`. Ordinary builds verify the committed atlas and source
hashes without requiring Pillow. Collision lives entirely in the pure rules.

Publish art on each participating ship with `dev/publish.py`. Cross-ship sprite
bytes still use the existing immutable remote-scry namespace over Ames, with exact
size and SHA-256 validation. The browser fetches only its own home's versioned
asset URL. Home Eyre response caching supplies validated local bytes. The new
network view has no peer HTTP or Grubbery payload-peek fallback, and uses
placeholders on failure. Device memory, browser HTTP, home app, remote namespace
and Eyre response caches are separate measurement conditions.

## Reproducible checks

Keep private endpoint/cookie configuration outside the repository. The commands
below refer to an already qualified, isolated, idle project network; they do not
provision or modify general host networking.

```sh
npm test
python3 -m py_compile dev/*.py
python3 dev/build.py
npm run build:game
python3 dev/deploy.py --config "$DND_NETWORK_CONFIG" --ship bud --approve
python3 dev/hybrid-fixtures.py --config "$DND_NETWORK_CONFIG" --ship bud --output "$DND_RESULTS/fixtures.json"
# Deploy the same immutable app source to nec and zod, then:
python3 dev/hybrid-smoke.py --config "$DND_NETWORK_CONFIG" --home bud --host nec --idle-lab --output "$DND_RESULTS/ames.json"
python3 dev/publish.py --config "$DND_NETWORK_CONFIG" --ship nec
python3 dev/verify-app.py --config "$DND_NETWORK_CONFIG" --code code --ships bud nec zod --output "$DND_RESULTS/source.json"
PLAYWRIGHT_MODULE="$DND_PLAYWRIGHT_MODULE" CHROMIUM_PATH="$DND_CHROMIUM" node dev/hybrid-browser.mjs "$DND_NETWORK_CONFIG" "$DND_RESULTS/browser-1s.json" 200 20
PLAYWRIGHT_MODULE="$DND_PLAYWRIGHT_MODULE" CHROMIUM_PATH="$DND_CHROMIUM" node dev/hybrid-browser.mjs "$DND_NETWORK_CONFIG" "$DND_RESULTS/browser-2s.json" 200 40
python3 dev/hybrid-restart.py --config "$DND_NETWORK_CONFIG" --home bud --host nec --selected-disposable-host --lifecycle-adapter "$DND_RESTART_ADAPTER" --output "$DND_RESULTS/restart.json"
python3 dev/eyre-cache.py --config "$DND_NETWORK_CONFIG" --home zod --host nec --pack hearth --output "$DND_RESULTS/eyre-hearth.json"
python3 dev/hybrid-report.py --output "$DND_RESULTS/sanitized.json" "$DND_RESULTS/browser-1s.json" "$DND_RESULTS/browser-2s.json"
```

`PLAYWRIGHT_MODULE` is the path to an installed Playwright ES module, or omit it
when Playwright is resolvable by Node. The development browser is Chromium
155.0.8059.84 with Playwright 1.62.1. The browser driver reads cookies privately;
its raw evidence contains session state and SDP ICE credentials, so keep it private.
Publish only the sanitized numeric report; never commit raw browser output. It uses real peer control transport
and real RTCDataChannels. Its local fake-network measurements cannot establish
public Urbit, WAN, TURN or Sourceport-device performance.

The restart adapter is a private Python file taking only `stop` or `start`; it must
select exactly the disposable destination, wait for terminal operation success
(HTTP disappearance is insufficient), preserve its pier, and restore it even
if a check fails. Inspect your lifecycle manager before writing that adapter.

Do not change the installed/source snapshot while a latency trial is running.
Keep failures and rejected/corrected work in the report. Report setup, live
acceptance, last-participant confirmation, destination commit and home replica
application separately. A candidate-pair RTT is not an application RTT.

## Current limits

One compact encounter per world, at most eight lifetime participant ships and one
admitted client session per ship. Players may overlap; only map collision is
implemented. Host ICE candidates remain the default. App 0.6.21 adds explicit
opt-in public STUN, a destination URL parameter and a sanitized browser report
download for the [comet playtest](comet-playtest.md). There is no bundled TURN
service. Internet NAT traversal and mobile background behavior need
separate qualification. A raider simulator can inspect public encounter state,
withhold/reorder input or fabricate otherwise legal input for another actor.
Checkpoint replay does not prove individual player intent: participant-signed
input receipts are not implemented. It is not economic fairness or
hidden-information protection. The destination Urbit must remain online.

Checkpoint batches stop at both the tick and input budgets; at full actor count,
the client splits only between complete frames. Eight actors have a replay
fixture; measured transport capacity is limited to the three-ship trial.

The initial outbox policy applies backpressure when a peer accumulates too much
unacknowledged work. Latest-state coalescing and production admission/retention
policy are later capacity experiments. Real full-loot play must add the cargo
reservation, ownership ledger and adversarial validation gates before launch.

Measured results, failed attempts, corrections and the next cadence recommendation
are in [the qualification report](../experiments/hybrid-2026-11-14/README.md).
