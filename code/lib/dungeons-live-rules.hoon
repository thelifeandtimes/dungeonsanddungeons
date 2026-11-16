:: Pure hybrid exploration replay. No IO, clock, artwork or client state trust.
/<  rules  /lib/dungeons-fine-rules.hoon
/<  web  /lib/dungeons-web.hoon
|%
+$  actor
  [session=@t active=? pos=position:rules seq=@ud hp=@ud last=(unit [op=@t dir=@t reason=@t])]
+$  world  [version=@ud map=@ud epoch=@ud tick=@ud players=(map @p actor)]
+$  input  [tick=@ud ship=@p session=@t seq=@ud op=@t dir=@t]
+$  batch  [version=@ud map=@ud epoch=@ud base=@ud end=@ud inputs=(list input) claim=json]
+$  verdict  [reason=@t next=world]
++  fresh
  |=  session=@t
  ^-  actor
  [session %.y ['outdoor' 4 4] 0 100 ~]
++  occupied
  |=  [players=(map @p actor) except=@p pos=position:rules]
  ^-  ?
  %+  lien  ~(tap by players)
  |=  [who=@p a=actor]
  &(!=(who except) active.a =(pos pos.a))
++  spawn
  |=  [players=(map @p actor) who=@p session=@t]
  ^-  actor
  =/  a=actor  (fresh session)
  =/  cells=(list [@ud @ud])  ~[[4 4] [5 4] [4 5] [3 4] [4 3] [5 5] [3 5] [5 3] [3 3]]
  |-
  ?>  ?=(^ cells)
  =/  pos=position:rules  ['outdoor' i.cells]
  ?:  |((blocked:rules pos) (occupied players who pos))  $(cells t.cells)
  a(pos pos)
++  field
  |=  [j=json key=@t]
  ^-  json
  ?.  ?=([%o *] j)  ~
  (fall (~(get by p.j) key) ~)
++  number
  |=  [j=json key=@t]
  ^-  @ud
  (jnum:web j key 2.147.483.648)
++  session-ok
  |=  s=@t
  ^-  ?
  ?&  =(32 (met 3 s))
      (levy (trip s) |=(c=@t ?|(&((gte c 48) (lte c 57)) &((gte c 97) (lte c 102)))))
  ==
++  actor-json
  |=  a=actor
  ^-  json
  %-  pairs:enjs:format
  :~  ['session' s+session.a]
      ['active' b+active.a]
      ['zone' s+zone.pos.a]
      ['x' (numb:enjs:format x.pos.a)]
      ['y' (numb:enjs:format y.pos.a)]
      ['seq' (numb:enjs:format seq.a)]
      ['hp' (numb:enjs:format hp.a)]
  ==
++  claim-json
  |=  w=world
  ^-  json
  %-  pairs:enjs:format
  %+  turn  ~(tap by players.w)
  |=  [who=@p a=actor]
  [(scot %p who) (actor-json a)]
++  world-json
  |=  w=world
  ^-  json
  %-  pairs:enjs:format
  :~  ['version' n+'2']
      ['map' n+'2']
      ['epoch' (numb:enjs:format epoch.w)]
      ['tick' (numb:enjs:format tick.w)]
      ['players' (claim-json w)]
  ==
++  decode-world
  |=  j=json
  ^-  (unit world)
  %-  mole
  |.
  ?>  &(=(2 (number j 'version')) =(2 (number j 'map')))
  =/  players=json  (field j 'players')
  ?>  ?=([%o *] players)
  ?>  (lte ~(wyt by p.players) 8)
  =/  entries=(list [@p actor])
    %+  turn  ~(tap by p.players)
    |=  [ship=@t value=json]
    =/  who=(unit @p)  (slaw %p ship)
    ?>  ?=(^ who)
    =/  active=json  (field value 'active')
    ?>  ?=([%b *] active)
    =/  a=actor
      [(jget:web value 'session') p.active [(jget:web value 'zone') (number value 'x') (number value 'y')] (number value 'seq') (number value 'hp') ~]
    ?>  &((session-ok session.a) =(100 hp.a) (lth seq.a 2.147.483.648))
    [u.who a]
  [%2 %2 (number j 'epoch') (number j 'tick') (malt entries)]
++  decode-input
  |=  j=json
  ^-  input
  =/  ship=(unit @p)  (slaw %p (jget:web j 'ship'))
  ?>  ?=(^ ship)
  =/  item=input
    [(number j 'tick') u.ship (jget:web j 'session') (number j 'seq') (jget:web j 'op') (jget:web j 'dir')]
  ?>  ?&  (lth tick.item 2.147.483.648)
          (lth seq.item 2.147.483.648)
          (gth seq.item 0)
          (session-ok session.item)
          (lte (met 3 op.item) 16)
          (lte (met 3 dir.item) 16)
      ==
  item
++  decode-batch
  |=  j=json
  ^-  (unit batch)
  %-  mole
  |.
  =/  items=json  (field j 'inputs')
  ?>  ?=(%a -.items)
  ?>  (lte (lent p.items) 256)
  ^-  batch
  [(number j 'version') (number j 'map') (number j 'epoch') (number j 'baseTick') (number j 'endTick') (turn p.items decode-input) (field j 'claim')]
++  apply-input
  |=  [w=world cmd=input]
  ^-  verdict
  =/  old=(unit actor)  (~(get by players.w) ship.cmd)
  ?~  old  ['session-mismatch' w]
  =/  a=actor  u.old
  ?.  =(session.cmd session.a)  ['session-mismatch' w]
  ?:  =(seq.cmd seq.a)
    ?~  last.a  ['id-conflict' w]
    ?.  =([op.cmd dir.cmd] [op.u.last.a dir.u.last.a])  ['id-conflict' w]
    ['accepted' w]
  ?.  =(seq.cmd +(seq.a))  ['sequence-gap' w]
  =/  old-session=session:rules  [1 seq.a 0 pos.a active.a ~]
  =/  moved=[reason=@t next=session:rules]
    (transition:rules old-session [1 seq.cmd 0 op.cmd dir.cmd])
  :: Admission is exclusively a nexus control operation, never a live input.
  =?  moved  =('admit' op.cmd)  ['unknown-intent' old-session]
  =?  moved  &(=('accepted' reason.moved) active.next.moved (occupied players.w ship.cmd pos.next.moved))  ['occupied' old-session]
  =.  a  a(active active.next.moved, pos pos.next.moved, seq seq.cmd, last `[op.cmd dir.cmd reason.moved])
  ['accepted' w(players (~(put by players.w) ship.cmd a))]
++  replay
  |=  [w=world b=batch]
  ^-  verdict
  ?.  ?&(=(2 version.b) =(2 map.b) =(2 version.w) =(2 map.w))  ['version-mismatch' w]
  ?.  =(epoch.b epoch.w)  ['stale-epoch' w]
  ?.  ?&  =(base.b tick.w)
          (gth end.b base.b)
          (lte (sub end.b base.b) 40)
          (lth end.b 2.147.483.648)
      ==
    ['invalid-tick-range' w]
  ?:  (gth (lent inputs.b) 256)  ['input-budget' w]
  =/  next=world  w
  =/  rest=(list input)  inputs.b
  =/  prior=@ud  base.b
  =/  used=(set [@ud @p])  ~
  |-
  ?~  rest
    =.  next  next(tick end.b)
    ?.  =((claim-json next) claim.b)  ['claim-mismatch' w]
    ['accepted' next]
  =/  cmd=input  i.rest
  ?.  &((gth tick.cmd base.b) (lte tick.cmd end.b) (gte tick.cmd prior))
    ['input-order' w]
  ?:  (~(has in used) [tick.cmd ship.cmd])  ['actor-tick-budget' w]
  =/  answer=verdict  (apply-input next cmd)
  ?.  =('accepted' reason.answer)  [reason.answer w]
  $(next next.answer, rest t.rest, prior tick.cmd, used (~(put in used) [tick.cmd ship.cmd]))
++  tests
  |=  ~
  ^-  @ud
  =/  sid=@t  'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
  ?>  (session-ok sid)
  ?>  !(session-ok 'bad')
  =/  seed=actor  (fresh sid)
  =/  w=world  [%2 %2 1 0 (~(put by *(map @p actor)) ~bud seed(pos ['outdoor' 2 4]))]
  =/  i=input  [1 ~bud sid 1 'move' 'west']
  =/  r=verdict  (apply-input w i)
  =/  a=actor  (need (~(get by players.next.r) ~bud))
  ?>  ?=(^ last.a)
  ?>  &(=(1 seq.a) =('collision' reason.u.last.a) =(['outdoor' 2 4] pos.a))
  ?>  =(next.r next:(apply-input next.r i))
  ?>  =('id-conflict' reason:(apply-input next.r i(dir 'east')))
  ?>  =('sequence-gap' reason:(apply-input w i(seq 2)))
  =/  b=batch  [2 2 1 0 1 ~[i] (claim-json next.r)]
  ?>  =('accepted' reason:(replay w b))
  ?>  =('stale-epoch' reason:(replay w b(epoch 2)))
  ?>  =('claim-mismatch' reason:(replay w b(claim ~)))
  ?>  =('actor-tick-budget' reason:(replay w b(inputs ~[i i])))
  10
--
