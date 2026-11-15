# Hybrid exploration protocol 1

Historical contract. The deployed shared client now uses [protocol/map 2](hybrid-v2.md).

Implementation contract for the compact exploration encounter. This protocol is
separate from exploration protocol 1's action/response endpoint and the local
client's save format. Client-supplied sequence, tick and version counters are nonnegative and below
2^31. Generated lease-expiry timestamps use Unix milliseconds. Strings, arrays
and application messages have explicit bounds. Unknown operations fail.

## Authority and state

The destination Grubbery nexus owns membership, leases and committed state. Each
ship has one admitted browser session (128-bit lowercase hex ID) in this slice.
The first eligible admitted client may claim an expired/empty simulator lease.
The world owner can join without stealing an active lease. A planned transfer
requires the current simulator to commit its final batch, name an already admitted
successor, and stop; the destination increments the epoch at the committed tick.
A different client ship may claim after expiry. The current holder may recover
immediately on browser reload; either transition increments the epoch and starts
from committed state. Two browser pages cannot both retain the same epoch.

A checkpoint contains rules/map version 1, epoch, base tick, end tick, ordered
inputs and a claim of the resulting public actor state. The destination replays
all inputs and compares the complete claim. It never assigns client-supplied
positions or health directly. A rejected movement consumes its command sequence,
records a rejection and leaves its position unchanged. Collision is independent
of artwork. Health is fixed at 100; combat/cargo mutations are unsupported.

The public actor record is ship, session, active, zone, integer x/y, sequence and
health. It contains no vault, inventory, puzzle answer or other local-demo state.
Exterior and fortress are one `outdoor` map (12×10); doors at (5,3) and (8,3) enter
`keep` and `dungeon` (8×8), each spawning at (1,1). Exiting at (1,1) returns to the
corresponding outdoor door. Collision follows the existing Hoon exploration map.

## Four flows

1. Authenticated browser → home HTTP → Ames → destination admission/control.
   The home persists one exact pending request. Transport ACK is independent from
   the destination's application receipt. Retries preserve request/session IDs.
2. Browser ↔ leased simulator WebRTC: ordered reliable input/outcome/ack messages.
   Non-trickle SDP is exchanged through authenticated Grubbery messages. Bind
   each offer/answer to source session, destination session and lease epoch; never
   accept a caller-provided sender identity as proof. A new epoch closes old links.
3. Simulator → its home → destination checkpoints: async bounded replay batches.
   The client shows live and committed tick separately. Persistence stalls pause
   simulation at the unsaved bound; no new checkpoint supersedes an unanswered
   one. Duplicate committed batches return the same outcome without reapplying.
4. Destination → Ames → home committed expedition replica: revisioned actor
   changes, durable outbox retry and application ACK. A missing base requests a
   full current actor snapshot. Repeated updates are idempotent. These updates do
   not make the home a second live writer or release any reserved cargo.

## Initial bounds

50 ms simulation ticks; at most one new input per actor per tick; 8 actors;
40 ticks and 256 inputs per checkpoint; 80 uncommitted ticks / 6 s unsaved wall
age; 64 KiB data-channel buffered amount; one pending intent per participant;
32 retained live receipts per actor; 16 pending SDP records, 24 KiB per SDP;
256 KiB maximum control JSON. Initial lease duration is 30 s, renewed by accepted
checkpoints. The destination clock earns 20 input-frame credits per second,
capped at 80; checkpoint ticks consume these credits. Idle client frames do not
advance simulation, and a five-second heartbeat renews an idle lease. These are experiment limits, not production capacity claims.

Every live state message includes epoch, tick and committed tick. Each live state message is a complete public snapshot; reconnect requests
another snapshot. A participant ACK names the applied live tick; latency trials
record the last participating client ACK separately from the simulator outcome.
The browser persists session and pending durable request, but uses an authoritative
snapshot after reload. A crash may discard the explicitly uncommitted suffix.

## Trust and compatibility

A player-hosted simulator can inspect supplied state, censor/order input, stall,
or fabricate otherwise legal actor inputs. Individual player inputs are bound
to their RTC peer in the honest client, but are not individually signed for
Hoon replay. Replay rejects impossible movement and health claims; it does not
prove player intent or establish economic fairness. No loot or transferable cargo is enabled.
The destination ship must remain online. The destination rejects incompatible control and replay versions. A peer without
the hybrid inbox cannot complete admission; its queued request needs operator
resolution rather than silently falling back to another protocol.
Files/assets never use this control protocol: cross-ship bytes remain exclusively
remote scry; browser-to-home asset delivery may use the authenticated Eyre cache.
