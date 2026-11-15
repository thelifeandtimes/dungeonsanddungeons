# Simulator connection recovery, app 0.7.3

A playtester reported that the world owner's client remained fast while a
visitor briefly moved, then became stuck on `simulator-disconnected`.
Read-only inspection found responsive ships, no pending control request, an
expired owner-browser simulator lease and a visitor offer waiting at the owner.
No ship was restarted and no test joined or moved the user's active players.
The user then confirmed both clients were tabs on one phone, with the hosting
tab backgrounded when switching to the visitor. All game tabs were backgrounded
while using chat. That arrangement cannot keep a browser simulator continuously
active on a phone.

The user authorized reserving ~bud as a dedicated simulator on the project
machine, with ~zod and ~nec as phone players. Its guarded user service is left
running. The current world and both phone players' saved positions were retained.
The first dedicated-browser connection advertised only an mDNS host candidate.
Disabling masking exposed a numeric default-adapter candidate but still omitted
the VPN. The isolated host profile now permits interface enumeration using fake
device permissions, with no media capture or media tracks. Its startup probe
confirmed numeric tailnet candidates before hosting. This does not change the
phone's browser permissions or add public STUN/TURN infrastructure.

## Confirmed client defects and fixes

- A closed RTC data channel could leave its peer connection in `connected`.
  The reconnect code checked only the peer connection and kept reusing the dead
  channel. It now checks channel state as well. The native browser regression
  reproduced the exact `connected` peer / closed channel combination.
- An unanswered offer could remain `new` or `connecting` indefinitely. The
  client now replaces it after a 30-second negotiation deadline. Explicit
  participant reconnect also permits a fresh offer immediately.
- Bringing a healthy host tab into view called `recover`, changing the epoch,
  discarding provisional movement and disconnecting every participant. A healthy
  host now syncs while preserving its simulator, epoch and provisional input.
- Reconnect previously dialed an expired simulator instead of claiming an
  available lease. It now syncs through the world ship before making that
  decision. A claim lost to another participant is reconciled once against the
  winner. The world's ship remains the durable authority.
- Unacknowledged movement could hold the input lock forever. Lease expiry now
  releases that pending input and starts reconciliation. A reconnecting visitor
  waits for a live snapshot before allocating another input sequence.

The UI distinguishes an expired host and reconnection from ordinary movement.
Hoon rules, saved-state schema, transport authentication, and the 30-second lease
are unchanged. Unsaved movement can still roll back when recovering a simulator.
The fix does not make a closed or suspended browser continue running simulation.

## Verification

Four targeted cases failed against the original implementation. All 16 client
and RTC regression cases now pass, including preservation of healthy host state,
expired-lease recovery and input sequencing after reconnection. The complete
Node test command and 15 Python regression tests also pass.

The [native browser fixture](../../dev/rtc-recovery.html) passed 13 assertions
using real authenticated RTCDataChannels, including delivery after closing a
channel, a real 31-second unanswered-offer wait, and explicit reconnection.
Its signaling is isolated in memory: it does not access a ship, cookie or player
session. Two remote disconnect notifications were expected from deliberately
tearing down transports; negotiation and delivery failures were not allowed.
See [the retained browser result](rtc-browser.json).

The fixture can be served from the repository root on loopback and opened at
`/dev/rtc-recovery.html`; inspect `window.rtcRecovery` when `done` is true. It uses
normal browser settings, without disabling background timer throttling.

The deployed source/client checks passed on all three ships, and a before/after
comparison confirmed their saved worlds and replicas were unchanged by the
update. The dedicated host subsequently joined and claimed the available lease
without moving the existing phone players.

Actual phone routing is separate from the isolated browser qualification. Tests
against the user's live world were restricted to connection inspection, without
movement or resetting the active players.

The user subsequently confirmed **“Movement works normally”** on the phone after
closing its ~bud tab and reloading the two player clients. This confirms the
reported movement/disconnection issue for that phone setup; it is not a broader
physical-device or network performance benchmark.
