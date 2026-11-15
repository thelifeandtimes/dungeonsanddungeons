# Single-comet playtest preflight — November 15, 2026 UTC

App **0.6.21** is installed on a new disposable live comet. Its private HTTPS
endpoint and owner credentials are recorded outside Git. This is a preparation
check for the [cross-device playtest](../../docs/comet-playtest.md), not a public
network latency result. The existing three fakes and their mappings were retained.

## Versions and evidence

- Running Vere: `4.6-5a7614f`, OCI digest
  `sha256:47fbcf0710ded939931ce3c6408864cee5e8848c5765da0b51a90ca0b1ab1afd`.
- Boot pill: the locked v4.6 pill in [dependencies.json](../../dev/dependencies.json),
  SHA-256 `f8b08c53dd6d0aa9c4f7654f0a7bcd11e94089222888a3c99c0a10eedcbb377b`.
  Actual `+vats` reports base zuse **408** and locally sourced `%grubbery`.
- Grubbery: `ff2b66b58d1ed15f4aecbe7a065559028eb1fb7b`; all **1,441** pinned
  mounted desk files match. No core, Gall or framework source changes.
- Game source: **29** installed/served comparisons pass; JSON files compare
  semantically and all other files match bytes. App/rules/control Hoon builds pass.
- **83** JavaScript tests, **4** installer identity tests (also under Python `-O`),
  **65** actual Hoon assertions and **14** actual Hoon replay fixtures pass.
- **11** local durable-control smoke checks pass: admission, command conflicts
  and duplicates, invalid health, collision, home revision and committed return.
- **12** Chromium browser preflight checks pass over private HTTPS: identity,
  destination prefill, default/opt-in ICE settings, simulation, collision,
  outdoor continuity, keep/dungeon traversal, sanitized report download,
  committed reload recovery, return and absence of page errors.

`dev/comet-browser.mjs` uses one comet and one browser. Its movement samples are
local-simulator observations. They are **not** WebRTC or Ames latency samples.
Local HTTPS login and authenticated application responses were verified; access
from Sourceport or another physical device was not verified by this preflight.

All five sprite source packs were uploaded locally and the publication request
was accepted. Asset diagnostics report `remote-scry-only`, zero remote reads and
zero failures at preflight. A second comet must fetch and compare the bytes to
qualify live cross-ship publication; local publication is not that proof.

## Failures and corrections

Initial boot repeatedly failed its Azimuth snapshot download and temporarily
stalled web/admin requests. Logs later showed the 143,447-point snapshot loading
and processing; the web/admin interfaces recovered without a restart or core
change. This startup behavior is retained as a failure, not omitted from a
successful setup narrative. No steady-state latency is inferred from boot.

Initial framework compilation outlasted its administrative HTTP request. The old
installer then polled `/grubbery/ball/?list=1`, which returned 404 even after the
framework was working. `/grubbery/ball?list=1` returned 200. The helper now uses the
correct route. The obsolete local observer was stopped after independent
readiness verification; the ship was not stopped or restarted.

The pinned framework again reports four unrelated bundled-shell-tool build
failures. Its live default Lattice source also produced permission-veto diagnostics.
Those are not game build successes and were not repaired by changing Grubbery.
The dedicated game instance compiled and passed its own health/assertion checks.

## Remaining qualification

The next trial needs distinct live comets on other devices. Measure admission
and signaling setup, WebRTC application response/fanout, durable checkpoints and
home replicas separately. Run first/repeat foreign art loads, visitor-hosted
simulation with the owner absent, controlled owner takeover and browser recovery.
Preserve failed connectivity, queue growth and provisional rollbacks.

Host candidates remain the default. Explicit public STUN is available; TURN is
not configured, so restrictive networks may fail to connect. No WAN timing,
public Ames delivery, cross-device NAT traversal or mobile-background result is
claimed here. The prior [same-host hybrid measurements](../hybrid-2026-11-14/README.md)
retain their original versions and scope.
