:: Application-owned persistent writer and Ames workers; no framework patches.
/<  ctrl  /lib/dungeons-live-control.hoon
/<  sim  /lib/dungeons-live-rules.hoon
/<  web  /lib/dungeons-web.hoon
|%
+$  message
  $%  [%submit host=@p request=json waiter=@ta]
      [%consume connections=(list @t) waiter=@ta]
      [%deliver packet=packet:ctrl]
      [%ack id=@ud]
  ==
++  tests
  (tests:ctrl ~)
++  migrate
  |=  old=bask:tarball
  ^-  bask:tarball
  ?:  =(old *bask:tarball)  [[/ %noun] initial:ctrl]
  ?>  =([/ %noun] p.old)
  ?:  ?=([%1 *] q.old)
    =/  prior=old-state:ctrl  ;;(old-state:ctrl q.old)
    =/  lease=(unit lease:ctrl)
      ?~  lease.prior  ~
      =/  old-lease=old-lease:ctrl  u.lease.prior
      `[holder.old-lease session.old-lease expires.old-lease (sub expires.old-lease ~s30) 0]
    [[/ %noun] `state:ctrl`[%2 world.prior lease receipts.prior ready.prior replicas.prior outbox.prior serial.prior seen.prior home.prior]]
  [[/ %noun] ;;(state:ctrl q.old)]
++  migration-tests
  |=  ~
  ^-  @ud
  =/  seed=state:ctrl  initial:ctrl
  =/  old=old-state:ctrl
    [%1 world.seed `[~bud 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' ~2026.11.14..00.00.30] receipts.seed ready.seed replicas.seed outbox.seed 7 seen.seed home.seed(pending `s+'held')]
  =/  next=state:ctrl  ;;(state:ctrl q:(migrate [[/ %noun] old]))
  ?>  =(2 version.next)
  ?>  =([world.old outbox.old home.old serial.old] [world.next outbox.next home.next serial.next])
  ?>  ?=(^ lease.next)
  ?>  =([~2026.11.14 0] [clock.u.lease.next credit.u.lease.next])
  ?>  =([[/ %noun] next] (migrate [[/ %noun] next]))
  5
++  read
  |=  up=@ud
  =/  m  (fiber:fiber:nexus ,state:ctrl)
  ;<  value=(unit state:ctrl)  bind:m  (peek-as:io [%| up %& / %'hybrid.noun'] ,state:ctrl)
  (pure:m (need value))
++  workers
  |=  s=state:ctrl
  =/  m  (fiber:fiber:nexus ,~)
  =/  entries=(list [who=@p queue=(list packet:ctrl)])  ~(tap by outbox.s)
  |-
  ?~  entries  (pure:m ~)
  =/  who=@p  who.i.entries
  =/  name=@ta  (cat 3 (scot %p who) '.noun')
  ;<  old=(unit @p)  bind:m  (peek-as:io [%| 0 %& /live-send name] ,@p)
  ;<  ~  bind:m
    ?^  old  (pure:m ~)
    (over:io [%| 0 %& /live-send name] [[/ %noun] who])
  $(entries t.entries)
++  ack
  |=  [who=@p id=@ud]
  =/  name=@ta  (cat 3 (scot %p who) '.noun')
  (over:io [%| 0 %& /live-ack name] [[/ %noun] [who id]])
++  writer
  =/  m  (fiber:fiber:nexus ,~)
  ;<  our=@p  bind:m  get-our:io
  ;<  restored=state:ctrl  bind:m  (get-state-as:io ,state:ctrl)
  ;<  ~  bind:m  (workers restored)
  |-
  ;<  [from=from:fiber:nexus sage=sage:tarball]  bind:m  take-poke-from:io
  ?.  =([/ %noun] p.sage)  $
  ?:  (gth (met 3 (jam q.q.sage)) 262.144)  $
  =/  msg=(unit message)  (mole |.(;;(message q.q.sage)))
  ?~  msg  $
  =/  src=(unit @p)  (get-poke-src:io from)
  ;<  s=state:ctrl  bind:m  (get-state-as:io ,state:ctrl)
  ;<  ~  bind:m
    ?-  -.u.msg
      %submit
        ?^  src  (pure:m ~)
        ?.  &(=(0 p.from) ?=([[%requests ~] @] q.from))  (pure:m ~)
        =/  answer=(unit [reason=@t next=state:ctrl])
          (mole |.((submit:ctrl s host.u.msg request.u.msg)))
        =/  reason=@t  ?~(answer 'outbox-full' reason.u.answer)
        ;<  ~  bind:m
          ?~  answer  (pure:m ~)
          ;<  ~  bind:m  (replace:io next.u.answer)
          (workers next.u.answer)
        ;<  *  bind:m  (poke-soft:io [%| 0 %& /requests waiter.u.msg] [[/ %noun] reason])
        (pure:m ~)
      %consume
        ?^  src  (pure:m ~)
        ?.  &(=(0 p.from) ?=([[%requests ~] @] q.from) (lte (lent connections.u.msg) 16))  (pure:m ~)
        =/  remaining=(list json)
          %+  skim  signals.home.s
          |=  j=json
          !(lien connections.u.msg |=(key=@t =(key (cat 3 (jget:web j 'connection') (jget:web j 'type')))))
        ;<  ~  bind:m  (replace:io s(home home.s(signals remaining)))
        ;<  *  bind:m  (poke-soft:io [%| 0 %& /requests waiter.u.msg] [[/ %noun] 'accepted'])
        (pure:m ~)
      %ack
        =/  who=(unit @p)
          ?^  src  src
          ?.  &(=(0 p.from) =([[%live-ack ~] (cat 3 (scot %p our) '.noun')] q.from))  ~
          `our
        ?~  who  (pure:m ~)
        =/  queue=(list packet:ctrl)  (~(gut by outbox.s) u.who ~)
        ?~  queue  (pure:m ~)
        ?.  =(id.u.msg id.i.queue)  (pure:m ~)
        (replace:io s(outbox (~(put by outbox.s) u.who t.queue)))
      %deliver
        =/  who=(unit @p)
          ?^  src  src
          ?.  &(=(0 p.from) =([[%live-send ~] (cat 3 (scot %p our) '.noun')] q.from))  ~
          `our
        ?~  who  (pure:m ~)
        ?:  (lte id.packet.u.msg (~(gut by seen.s) u.who 0))
          (ack u.who id.packet.u.msg)
        ;<  now=@da  bind:m  get-time:io
        =/  updated=(unit state:ctrl)
          (mole |.((receive:ctrl s our u.who now body.packet.u.msg)))
        :: Malformed or backpressured messages stay unacknowledged for retry;
        :: no partial transition or receipt may escape a failed pure transition.
        ?~  updated  (pure:m ~)
        =/  next=state:ctrl  u.updated(seen (~(put by seen.u.updated) u.who id.packet.u.msg))
        ;<  ~  bind:m  (replace:io next)
        ;<  ~  bind:m  (workers next)
        (ack u.who id.packet.u.msg)
    ==
  $
++  send
  |=  [who=@p msg=message]
  =/  m  (fiber:fiber:nexus ,?)
  ;<  our=@p  bind:m  get-our:io
  ?:  =(our who)
    ;<  err=(unit tang)  bind:m  (poke-soft:io [%| 1 %& / %'hybrid.noun'] [[/ %noun] msg])
    (pure:m ?=(~ err))
  ;<  root=(unit lane:tarball)  bind:m  (resolve-link-on:io who 'dungeons')
  ?.  ?=([~ %| *] root)  (pure:m %.n)
  ;<  err=(unit tang)  bind:m  (poke-soft:io [%& %& p.u.root %'hybrid.noun'] [[/ %noun] msg])
  (pure:m ?=(~ err))
++  news
  =/  m  (fiber:fiber:nexus ,~)
  |-
  ;<  ev=intake:fiber:nexus  bind:m
    |=  input:fiber:nexus
    :+  ~  q.state
    ?+  in  [%skip ~]
        ~  [%wait ~]
        [~ %news * *]
      ?.  =(/hybrid wire.u.in)  [%skip ~]
      [%done u.in]
        [~ %pack * *]  [%done u.in]
        [~ %peek * *]  [%done u.in]
        [~ %poke * *]
      ?.  |(=([/ %timer-wake] p.sage.u.in) =([/ %sig] p.sage.u.in) =([/ %time] p.sage.u.in) =([/ %entropy] p.sage.u.in) =([/ %ship] p.sage.u.in))  [%skip ~]
      [%done u.in]
    ==
  ?:  ?=(%news -.ev)  (pure:m ~)
  :: Called only after IO completed or timed out. Late completions from an
  :: abandoned await must not accumulate, or become a new game's outcome.
  ~&  [%dungeons-hybrid-retired-intake -.ev]
  $
++  sender
  =/  m  (fiber:fiber:nexus ,~)
  ;<  who=@p  bind:m  (get-state-as:io ,@p)
  ;<  *  bind:m  (keep:io /hybrid [%| 1 %& / %'hybrid.noun'] ~)
  |-
  ;<  s=state:ctrl  bind:m  (read 1)
  =/  queue=(list packet:ctrl)  (~(gut by outbox.s) who ~)
  ?~  queue
    ;<  ~  bind:m  news
    $
  ;<  *  bind:m  (send who [%deliver i.queue])
  :: Transport completion does not remove the packet. Only the receiver's
  :: application ACK, after saving its transition, advances this durable queue.
  ;<  *  bind:m  ((with-timeout:io ,~) /retry ~s2 (await-ack who id.i.queue))
  $
++  await-ack
  |=  [who=@p id=@ud]
  =/  m  (fiber:fiber:nexus ,~)
  |-
  ;<  s=state:ctrl  bind:m  (read 1)
  =/  queue=(list packet:ctrl)  (~(gut by outbox.s) who ~)
  ?~  queue  (pure:m ~)
  ?.  =(id id.i.queue)  (pure:m ~)
  ;<  ~  bind:m  news
  $
++  acker
  |=  name=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ;<  *  bind:m  (keep:io /hybrid [%| 1 %& /live-ack name] ~)
  |-
  ;<  [who=@p id=@ud]  bind:m  (get-state-as:io ,[@p @ud])
  ;<  *  bind:m  (send who [%ack id])
  ;<  ~  bind:m  news
  $
++  serve
  |=  [id=@ta our=@p req=inbound-request:eyre suffix=path]
  =/  m  (fiber:fiber:nexus ,~)
  ?:  =(/state suffix)
    ;<  s=state:ctrl  bind:m  (read 1)
    (send-json:web:web id (home-json:ctrl s our))
  ?:  =(/host suffix)
    ;<  s=state:ctrl  bind:m  (read 1)
    (send-json:web:web id (room-json:ctrl s))
  ?.  |(=(/action suffix) =(/consume suffix) =(/replay suffix))  (reply:web:web id 404 'Unknown hybrid route')
  ?.  =(%'POST' method.request.req)  (reply:web:web id 405 'POST required')
  ?~  body.request.req  (reply:web:web id 400 'JSON required')
  ?:  (gth p.u.body.request.req 262.144)  (reply:web:web id 413 'Control message too large')
  =/  j=(unit json)  (de:json:html q.u.body.request.req)
  ?~  j  (reply:web:web id 400 'Invalid JSON')
  ?:  =(/replay suffix)
    =/  world=(unit world:sim)  (decode-world:sim (field:sim u.j 'world'))
    =/  batch=(unit batch:sim)  (decode-batch:sim (field:sim u.j 'batch'))
    ?~  world  (reply:web:web id 400 'Invalid fixture world')
    ?~  batch  (reply:web:web id 400 'Invalid fixture batch')
    =/  result=verdict:sim  (replay:sim u.world u.batch)
    (send-json:web:web id (pairs:enjs:format ~[['reason' s+reason.result] ['world' (world-json:sim next.result)]]))
  =/  msg=(unit message)
    %-  mole
    |.
    ?:  =(/consume suffix)
      =/  items=json  (field:sim u.j 'connections')
      ?>  ?=(%a -.items)
      ?>  (lte (lent p.items) 16)
      =/  keys=(list @t)  (turn p.items |=(v=json ?>(?=(%s -.v) p.v)))
      [%consume keys id]
    =/  who=(unit @p)  (slaw %p (jget:web u.j 'host'))
    ?>  ?=(^ who)
    [%submit u.who u.j id]
  ?~  msg  (reply:web:web id 400 'Invalid control request')
  ;<  ~  bind:m  (poke:io [%| 1 %& / %'hybrid.noun'] [[/ %noun] u.msg])
  ;<  reply=sage:tarball  bind:m  take-poke:io
  =/  reason=@t  ;;(@t q.q.reply)
  (send-json:web:web id (pairs:enjs:format ~[['queued' b+|(=('accepted' reason) =('already-completed' reason))] ['reason' s+reason]]))
--
