# Fine-grid exploration and persistent connections — 0.8.0

Deployed to the three existing disposable ships. The world and artwork retain
their physical size; each former cell becomes 3×3 one-metre movement cells.
Generated model-footprint collision masks agree between JavaScript and Hoon.
Travelers cannot occupy the same active cell, including door arrivals. Admission
chooses a free spawn, and tap routes avoid current participants.

The idle disconnect was reproducible as an expired home-cached lease while the
world ship's real lease remained healthy. Clients now refresh that cache before
expiry, retain healthy RTC channels, exchange movement-independent ping/pong,
and recover closed or silent host links. Visibility/online recovery reconciles
suspended clients. This does not prevent a phone OS from suspending background
execution; the dedicated ~bud simulator continues independently.

## Verification

- 127 JavaScript tests and 15 Python tests passed.
- Isolated compilation on ~bud passed migration/control/replay assertions and
  the portable fixtures before any active app was replaced. That temporary code
  namespace was removed afterward.
- All 27 portable replay fixtures passed in the installed Hoon app, including
  contested cells, vacated cells, crowded room entrances/exits and old-protocol
  refusal. All 2,232 Hoon collision cells exactly match the browser masks.
- All 114 installed-source/client checks passed across ~zod, ~nec and ~bud.
  Canonical JSON equivalence is used for Grubbery-rendered JSON; other source
  and served client bytes are exact.
- The checkpointed migration preserved physical positions, sessions, movement
  sequences, health, world tick and home replica revisions. An old ~zod tab
  claimed the expired lease during the pause (request 26 → 28); migration fenced
  that old lease as well. ~bud resumed at epoch 20.
- Two real player browsers remained idle for 70 seconds, retaining the same
  authenticated channels and host epoch through multiple lease renewals. Each
  made four small control refreshes, with no client failures.
- A one-cell move and its return saved through the world and home replica. A
  deliberately closed native RTC data channel recovered without movement or
  reload. Obsolete HTTP commands returned 426 before creating durable work.
  The harness restored the player's original location and closed its two tabs.

[Installed source](deployment.json), [Hoon replay/map parity](hoon-fixtures.json),
[save migration](migration.json), and [live connectivity](connections.json)
retain the evidence. Private authentication, state backups and full runtime
reports stay outside Git. Existing full gameplay/handoff and visual reports
remain historical; those complete suites were not rerun for this update.

## Left running

~bud hosts ~nec's world for the ~zod/~nec phone players. Reload both phone tabs
for protocol/map 2; keep the ~bud phone tab closed. No ship container restart or
framework source mount was needed. The storage guard is active and unlatched,
with approximately 6.39 GB allocated against the 40 GB project budget. No
operation was performed on ~sarlev.
