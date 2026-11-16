:: Pure map-1 -> map-2 migration. Run only after checkpointing and draining
:: control messages; never reinterpret an in-flight checkpoint or replica patch.
/<  ctrl  /lib/dungeons-live-control.hoon
/<  sim  /lib/dungeons-live-rules.hoon
|%
++  edit
  |=  [j=json key=@t value=json]
  ^-  json
  ?>  ?=([%o *] j)
  [%o (~(put by p.j) key value)]
++  coordinate
  |=  n=@ud
  ^-  @ud
  +((mul n 3))
++  actor-json
  |=  j=json
  ^-  json
  ?.  ?=([%o *] j)  j
  (edit (edit j 'x' (numb:enjs:format (coordinate (number:sim j 'x')))) 'y' (numb:enjs:format (coordinate (number:sim j 'y'))))
++  world
  |=  w=world:sim
  ^-  world:sim
  ?>  &(=(1 version.w) =(1 map.w))
  =/  players=(map @p actor:sim)
    %-  malt
    %+  turn  ~(tap by players.w)
    |=  [who=@p a=actor:sim]
    [who a(pos pos.a(x (coordinate x.pos.a), y (coordinate y.pos.a)))]
  :: An existing overlap requires explicit repair, never silently moving a save.
  ?>  (levy ~(tap by players) |=([who=@p a=actor:sim] |(!active.a !(occupied:sim players who pos.a))))
  w(version 2, map 2, epoch +(epoch.w), players players)
++  room-json
  |=  j=json
  ^-  json
  ?.  ?=([%o *] j)  j
  =/  w=json  (field:sim j 'world')
  ?.  ?=([%o *] w)  j
  ?>  &(=(1 (number:sim w 'version')) =(1 (number:sim w 'map')))
  =/  players=json  (field:sim w 'players')
  ?>  ?=([%o *] players)
  =/  next=json
    %-  pairs:enjs:format
    %+  turn  ~(tap by p.players)
    |=  [ship=@t a=json]
    [ship (actor-json a)]
  =/  next-world=json  (edit (edit (edit (edit w 'players' next) 'version' n+'2') 'map' n+'2') 'epoch' (numb:enjs:format +((number:sim w 'epoch'))))
  (edit (edit j 'world' next-world) 'lease' ~)
++  response-json
  |=  j=json
  ^-  json
  ?.  ?=([%o *] j)  j
  (edit j 'room' (room-json (field:sim j 'room')))
++  from-v2
  |=  s=previous-state:ctrl
  ^-  state:ctrl
  ?>  ?=(~ pending.home.s)
  ?>  (levy ~(tap by outbox.s) |=([who=@p queue=(list packet:ctrl)] ?=(~ queue)))
  =/  receipts=(map @p receipt:ctrl)
    %-  malt
    %+  turn  ~(tap by receipts.s)
    |=  [who=@p r=receipt:ctrl]
    [who r(response (response-json response.r))]
  =/  replicas=(map @p replica:ctrl)
    %-  malt
    %+  turn  ~(tap by replicas.s)
    |=  [who=@p r=replica:ctrl]
    [who r(value (actor-json value.r))]
  =/  home=home:ctrl
    home.s(room (room-json room.home.s), receipt (response-json receipt.home.s), replica replica.home.s(value (actor-json value.replica.home.s)), signals ~)
  [%3 (world world.s) ~ receipts ~ replicas outbox.s serial.s seen.s home]
--
