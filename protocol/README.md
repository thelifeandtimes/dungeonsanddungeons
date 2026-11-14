# Exploration protocol 1 (experimental)

Native-client compatibility boundary: HTTP intent and JSON snapshot schemas below;
Grubbery noun messages use protocol tag `%1`. App distribution version lives in
`code/version.json`; persisted state is `%1`; neither is the wire version.
Machine-readable [golden fixtures](exploration-v1.json) cover admission, collision,
duplicate rejection, movement, stale revision, return and snapshot. No native
client has yet passed these fixtures. This is not the final game protocol.

The authenticated owner talks only to their **home** ship. The home resolves the
foreign `dungeons` alias and checks `/protocol.json` before sync/admission. A
mismatch or missing peer prevents admission. Commands are `poke-soft` messages;
only authenticated peer origin (`get-poke-src`) selects the destination session.
The payload cannot nominate a different player. A `%result` is accepted only from
the pending command's host and for the exact pending command. HTTP, local writer
receipt, transport ACK and accepted game result are separate stages.

`POST /apps/dungeons/command`, maximum 2,048 request bytes:

```json
{"host":"~nec","epoch":1,"seq":2,"expected":1,"op":"move","dir":"east"}
```

Operations: `sync`, `admit`, `move`, `enter`, `exit`, `return`. Directions:
`north`, `south`, `east`, `west`. Nonnegative integers must be below 2^32−1.
Sync returns the destination's current snapshot without mutation. Admission uses
previous epoch+1, sequence 1 and the last snapshot revision. Thereafter sequence
increments for each resolved attempt, including collision/stale-revision
rejections. A client must adopt the returned sequence/revision before its next
intent. Envelope errors do not consume an ID.

Saved host sessions contain position, active admission, epoch, sequence, revision
and the last exact command/outcome. Exact last-command retries return the saved
receipt without mutation. An altered command at the same ID is rejected;
older IDs cannot execute again. Only the most recent receipt is replayable;
older retries receive the current snapshot and an expired/sequence rejection.
A rejected admission can consume its attempted epoch; always reconcile first.
Eight distinct player sessions are allowed per disposable world (lifetime bound,
not an eight-concurrent-visitor production admission policy).

The single writer owns both host state and home outbox. One home command is
pending at a time; another host cannot be entered during active admission.
Home pending intent survives reload and retries the **same** noun after timeouts.
The destination serializes mutations. The per-player revision validates movement;
a separate world revision orders all accepted world changes. Every move is one
cardinal tile; collision is pure Hoon and never uses art or client coordinates.

A completed HTTP 200 response contains `host`, `pending`, `transportAck`, `result`,
`hostRevision`, `hostQueue`, `timing`, `protocol`. Result fields:

```json
{"epoch":1,"seq":2,"accepted":true,"reason":"accepted","revision":2,"worldRevision":2,"zone":"outdoor","x":2,"y":1,"active":true}
```

HTTP 202 means the authoritative outcome remains unresolved, not rejection or
success. HTTP 409 means the intent was not submitted (busy, host fence or protocol
check). Reconnect first reads `/state`; if pending, wait for durable retry; if the
browser retained an unanswered intent, resend its exact ID; otherwise `sync` the
active destination for a fresh snapshot. A client never advances position because
`transportAck` is true. Cross-tab control and offline command batches are not
supported by this first reference client.

## Scheduling rule 1

Owner `POST /cadence {"windowMs":250}` selects 0, 250, 500, 1000 or 2000 ms; GET
returns the applied value. A nonempty host queue prevents configuration changes;
read the returned value. Mode 0 resolves upon receipt. Otherwise a command is
assigned the next host wall-clock window boundary, measured from Unix epoch.
Cutoff is strictly the next boundary after receipt; client timestamps are ignored.
The authoritative index is floor(boundary/window). One queued command per peer,
eight total, stable tie order by numeric Urbit ship identity. The first eligible
writer wake resolves all due commands, retaining their assigned index and lateness.
Slow arrivals enter a later window. The durable queue has a one-second watchdog
in addition to notifications; it never waits for another player. A retry cannot
create a second queue entry or a second accepted mutation.

`timing` reports window version/size, turn index, receipt-to-resolution `waitMs`,
`lateMs`, serialized `serviceMs` and queue depth on admission. Hoon event time can
produce zero service duration; these are not CPU timings. Queue admission and
transport ACK do not imply the action has resolved or met its target boundary.

## Art boundary

`assets/manifest.json` defines immutable SHA-256 byte identities, exact size,
namespace path/revision, semantic IDs, rectangles and anchors. Source PNGs live in
local data grubs; byte transfer from another ship is exclusively `keen` through
`/sys/scry`, with `yawn` on completion, failure or cancellation. Neither remote
Grubbery peek nor Iris/peer HTTP is a payload fallback. The source/cache grubs are
not public Grubbery peek targets. Control reads (alias/protocol) are separate.
The owner HTTP asset endpoint delivers already validated bytes from their **home**.

At most two remote reads run, with 30-second deadlines and four cached packs
(at most 4 MiB). The browser prioritizes visible art, bounds queued work to four
and in-flight bytes to 2 MiB, and cancels obsolete prefetch. Wrong marks, malformed
MIME nouns, size/digest mismatch or missing revision leave placeholders; browser
PNG dimensions and decoding are also checked. Public art is not private game data.

Published fixtures include negative payloads solely for this disposable test;
there is no inventory, loot, equipment, combat, crafting, ban or puzzle authority.
Those systems must add their own versioned rules/receipts and tests.

Peer alias resolution is cached for at most ten seconds in an eight-entry local
routing cache, cleared on app reload and invalidated on poke failure. This avoids
repeating multiple remote control reads for every movement. Admission still
checks the current peer protocol. The routing cache is not authoritative game
state; concurrent refreshes may discard another cache entry without discarding a
command or session.

`homeStateReads` is an optional diagnostic count on completed HTTP commands;
GET `/state` reports zero. It measures local snapshot reads, not network hops.
