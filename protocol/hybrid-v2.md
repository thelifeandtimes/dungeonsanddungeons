# Hybrid exploration protocol 2 / map 2

App 0.8.0 refines the shared exploration grid and adds player occupancy. The
Ames control, checkpoint, replica and lease model in [protocol 1](hybrid-v1.md)
remains applicable except for the changes below. The separate legacy
exploration endpoint and local gameplay prototype retain their own formats.

## Grid and collision

Cells are one metre wide, three subdivisions per old cell axis. The outdoor map
is 36×30; keep and dungeon are 24×24. Physical scene dimensions and prop placement
are unchanged. A saved coordinate migrates by `fine = coarse * 3 + 1`.

`dev/build-map.mjs` generates browser collision rows and Hoon bit masks from the
shared scenery's scaled, rotated model bounds, with a 0.35 m actor clearance.
Walls, tables and door pillars occupy multiple cells. Runtime movement uses the
versioned generated masks, with no asset lookup. `dev/build.py` rejects stale
generated masks; a layout/collision change requires an explicit map review.

Outdoor door centres are (16,10) for the keep and (25,10) for the dungeon.
Interior exits centre on (4,4). Each threshold spans three columns and two rows,
excluding blocked pillar cells. Entry arrives at (4,4); exit arrives at the
corresponding outdoor centre.

Active actors cannot share `(zone,x,y)`. Movement, entry and exit into an occupied
cell reject with `occupied`, consuming the input sequence without changing the
position. The ordered checkpoint inputs resolve contested cells identically in
JavaScript and Hoon; the live simulator sorts queued actors by ship name within
a tick. An actor may enter a cell after its occupant has moved away. Inactive
actors do not reserve cells. New admissions choose the first free cell from the
fixed nine-cell spawn neighbourhood; the eight-player bound guarantees capacity.
If a late admission conflicts with a provisional position, the simulator fences
and reconciles its unsaved suffix before displaying the new actor. Tap-to-walk
routes around current participants; moving participants can still stop a route.

## Connections

Control envelopes, checkpoint batches and live messages carry protocol 2;
checkpoint/live world data also carries map 2. The HTTP action endpoint returns
426 for obsolete clients before allocating durable work. Reload all player tabs
when upgrading. No automatic interpretation of protocol-1 input is allowed.

An idle participant refreshes its cached world lease when ten seconds remain,
with at most one refresh in flight and five seconds between failed attempts.
Ordinary renewal retains the authenticated data channel and epoch. WebRTC
ping/pong runs every five seconds independently of movement. A running
participant retires a silent host link after fifteen seconds; normal home
polling reconnects it. The host retains quiet participants. A timer resumed after
suspension gives the remote a fresh response window. Visibility and online
recovery request a current snapshot. Mobile operating systems may suspend open
background tabs; resumed tabs reconnect, while the dedicated host continues.

## Upgrade and verification

Persisted hybrid state changes from schema 2 to 3. Migration requires empty
pending controls and drained outboxes. Checkpoint and pause the simulator first,
upgrade all three ships, then restart it. Migration retains sessions, input
sequences, health, replica revisions and tick; scales world and replica positions;
increments the epoch; clears leases, readiness and stale signaling. Already
migrated state is unchanged. An existing authoritative overlap fails closed for
operator repair instead of silently moving a player's save. Framework source
mounts are unnecessary for this application update.

[Portable fixtures](fixtures/hybrid-v2.json) cover grid refinement, static and
player collision, room thresholds, contention, replay bounds and version
rejection. `dev/hybrid-fixtures.py` executes them in Hoon and compares all 2,232
collision cells with the browser masks. Historical v1 fixtures remain archived.
