# Shared Hearth integration qualification — 2026-11-15 UTC

The selected art/mobile frontend and WebRTC/Ames exploration now run together on
the existing three disposable Urbit ships. The accepted milestone is shared
movement, keep/dungeon travel, saved positions, reconnect and simulator handoff.
The richer local gameplay remains available with its original save format.

Final application: **0.7.2**. Hybrid wire 1, replay/map rules 1 and saved-state
schema 2 are unchanged. The pinned Vere/pill/Grubbery baseline is unchanged.
This is three fakes on one isolated host, accessed through authenticated private
HTTPS with real WebRTC channels and Ames control/checkpoint traffic. Phone input
uses Chromium emulation; physical iOS/Android and public-network behavior are not
claimed as verified.

## Evidence

- [Summary](summary.json): **14 shared UI checks**, **96 JavaScript tests**,
  **5 Python checks** (also under `-O`), **20 local gameplay browser checks**,
  **12 local UX browser checks**, **14 actual Hoon replay fixtures**, and
  **65 Hoon assertions per ship**. The UI journey used real form submissions,
  ground taps, keyboard collision, touch-stick movement, both rooms, saved
  reload, portrait rotation, handoff buttons and durable returns.
- [Network qualification](network-summary.json): **36 checks** through the new
  3D client, including absent owner, all-three live confirmation, home replicas,
  handoff, forged-checkpoint rejection, rollback of one provisional input,
  simulator/participant reload and destination nexus reload. This completed on
  0.7.1; the sole shipped change in 0.7.2 was the portrait-menu CSS correction
  and its version/build metadata. The complete UI journey then passed on 0.7.2.
- The final source verification compared **35 source/served/configuration
  records per ship**. Non-JSON files match exactly; Grubbery's canonical JSON
  serialization is compared semantically. All three passed.
- **10 actual runtime-restart checks** passed on 0.7.2: the selected disposable
  world ship stopped and started through its existing lifecycle manager with its
  pier preserved. The home retained the exact pending checkpoint while offline
  and across its own nexus reload. The expired lease fenced that delayed work;
  a valid recovered lease committed exactly once and the home replica caught up.
- **36 reference-protocol smoke checks** passed after the restart, covering
  permission boundaries, retry/reload behavior, room travel, valid remote assets,
  malformed/oversized/digest failures, cancellation and continued movement.
- **11 final durable-control smoke checks** passed, ending with a committed
  return. All three ships then served the final client bytes, with no pending
  hybrid requests, no active test expeditions and zero hybrid outbox depth.

The numeric network summary keeps its trial boundary, sample count and failures.
It is a correctness qualification, not a new WAN latency or capacity claim.
Private raw reports, SDP, cookies, machine URLs and lifecycle receipts remain
outside Git. Reproduction commands are in the [playtest guide](../../docs/shared-playtest.md).

## Issues found and corrected

The latest frontend lived in uncommitted files. Those 25 files were snapshotted
with hashes before import, and the original worktree was left byte-for-byte
unchanged. The integration preserves its full local mode, phone action wheel,
builder feedback, PWA assets and tests.

The inherited service worker intercepted every same-origin GET. Both local and
shared workers now admit only explicit static shell files and pinned renderer
modules. Live state, login, peer assets and other applications bypass the cache;
regression tests enforce this boundary.

A same-version deployment uploaded new files without advancing the installed
Grubbery desk. Source verification caught the stale served camera build. Version
0.7.1 activated it; the deployment check now rejects healthy instances whose
served client bytes differ from the requested build.

The first shared UI journey passed landscape movement and room travel, then
failed to open the session menu after rotation to portrait. The local game's
portrait CSS assumed a bottom navigation rail and hid the menu handle. Shared
mode has no such rail. A scoped CSS correction in 0.7.2 restored the handle;
the full repeated UI journey passed, including portrait and handoff.

The network harness also had a syntax error while adding the shared-client
selector; it was corrected before the completed network trial. The first
stale-build run was stopped and is not counted as a successful qualification.
