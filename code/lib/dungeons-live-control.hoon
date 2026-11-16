:: Pure durable control transitions. The nexus supplies authenticated ships/time.
/<  sim  /lib/dungeons-live-rules.hoon
/<  web  /lib/dungeons-web.hoon
|%
+$  old-lease  [holder=@p session=@t expires=@da]
+$  lease  [holder=@p session=@t expires=@da clock=@da credit=@ud]
+$  receipt  [session=@t number=@ud request=json response=json]
+$  replica  [revision=@ud value=json]
+$  home
  [host=@p session=@t sequence=@ud pending=(unit json) receipt=json room=json replica=replica signals=(list json) repairs=@ud]
+$  body
  $%  [%request request=json]
      [%response session=@t number=@ud response=json]
      [%view value=json]
      [%replica session=@t base=@ud revision=@ud patch=json full=?]
      [%gap session=@t]
      [%signal value=json]
  ==
+$  packet  [id=@ud body=body]
+$  old-state
  [version=%1 world=world:sim lease=(unit old-lease) receipts=(map @p receipt) ready=(map @p [session=@t epoch=@ud tick=@ud]) replicas=(map @p replica) outbox=(map @p (list packet)) serial=@ud seen=(map @p @ud) home=home]
+$  previous-state
  [version=%2 world=world:sim lease=(unit lease) receipts=(map @p receipt) ready=(map @p [session=@t epoch=@ud tick=@ud]) replicas=(map @p replica) outbox=(map @p (list packet)) serial=@ud seen=(map @p @ud) home=home]
+$  state
  [version=%3 world=world:sim lease=(unit lease) receipts=(map @p receipt) ready=(map @p [session=@t epoch=@ud tick=@ud]) replicas=(map @p replica) outbox=(map @p (list packet)) serial=@ud seen=(map @p @ud) home=home]
++  initial
  ^-  state
  [%3 [%2 %2 0 0 ~] ~ ~ ~ ~ ~ 0 ~ [~zod '' 0 ~ ~ ~ [0 ~] ~ 0]]
++  enqueue
  |=  [s=state who=@p message=body]
  ^-  state
  ?>  |((~(has by outbox.s) who) (lth ~(wyt by outbox.s) 16))
  =/  queue=(list packet)  (~(gut by outbox.s) who ~)
  ?>  (lth (lent queue) 32)
  s(serial +(serial.s), outbox (~(put by outbox.s) who (weld queue ~[[+(serial.s) message]])))
++  lease-json
  |=  s=state
  ^-  json
  ?~  lease.s  ~
  %-  pairs:enjs:format
  :~  ['holder' s+(scot %p holder.u.lease.s)]
      ['session' s+session.u.lease.s]
      ['epoch' (numb:enjs:format epoch.world.s)]
      ['expires' (numb:enjs:format (div (mul (sub expires.u.lease.s ~1970.1.1) 1.000) ~s1))]
  ==
++  room-json
  |=  s=state
  ^-  json
  (pairs:enjs:format ~[['world' (world-json:sim world.s)] ['lease' (lease-json s)]])
++  response-json
  |=  [s=state reason=@t]
  ^-  json
  (pairs:enjs:format ~[['ok' b+=('accepted' reason)] ['reason' s+reason] ['room' (room-json s)]])
++  pressure
  |=  s=state
  ^-  ?
  (lien ~(tap by outbox.s) |=([who=@p q=(list packet)] (gte (lent q) 24)))
++  broadcast
  |=  s=state
  ^-  state
  =/  peers=(list [@p actor:sim])  ~(tap by players.world.s)
  |-
  ?~  peers  s
  =/  [who=@p a=actor:sim]  i.peers
  $(s (enqueue s who [%view (room-json s)]), peers t.peers)
++  diff
  |=  [old=json new=json]
  ^-  json
  ?>  ?=([%o *] new)
  %-  pairs:enjs:format
  %+  skim  ~(tap by p.new)
  |=  [key=@t val=json]
  !=(val (field:sim old key))
++  patch
  |=  [old=json delta=json]
  ^-  json
  ?>  ?=([%o *] delta)
  =/  data=(map @t json)  ?:(?=([%o *] old) p.old ~)
  =/  entries=(list [p=@t q=json])  ~(tap by p.delta)
  |-
  ?~  entries  [%o data]
  $(entries t.entries, data (~(put by data) p.i.entries q.i.entries))
++  replicate
  |=  s=state
  ^-  state
  =/  peers=(list [@p actor:sim])  ~(tap by players.world.s)
  |-
  ?~  peers  s
  =/  [who=@p a=actor:sim]  i.peers
  =/  previous=replica  (~(gut by replicas.s) who [0 ~])
  =/  value=json  (actor-json:sim a)
  ?:  =(value value.previous)  $(peers t.peers)
  =/  full=?  |(=(0 revision.previous) !=(session.a (jget:web value.previous 'session')))
  =/  revision=@ud  +(revision.previous)
  =.  s  (enqueue s who [%replica session.a revision.previous revision ?:(full value (diff value.previous value)) full])
  $(s s(replicas (~(put by replicas.s) who [revision value])), peers t.peers)
++  admitted
  |=  [s=state who=@p session=@t]
  ^-  ?
  =/  a=(unit actor:sim)  (~(get by players.world.s) who)
  ?~  a  %.n
  &(active.u.a =(session session.u.a))
++  owns-lease
  |=  [s=state who=@p session=@t now=@da]
  ^-  ?
  ?~  lease.s  %.n
  &(=(who holder.u.lease.s) =(session session.u.lease.s) (lth now expires.u.lease.s))
++  operate
  |=  [s=state our=@p who=@p now=@da j=json]
  ^-  [reason=@t next=state]
  =/  session=@t  (jget:web j 'session')
  =/  kind=@t  (jget:web j 'kind')
  ?.  &(=(2 (number:sim j 'version')) (session-ok:sim session))  ['invalid-envelope' s]
  ?:  =('join' kind)
    =/  prior=(unit actor:sim)  (~(get by players.world.s) who)
    ?^  prior
      ?:  &(active.u.prior !=(session session.u.prior))  ['session-active' s]
      ?:  &(active.u.prior =(session session.u.prior))  ['accepted' s]
      ?:  ?&(?=(^ lease.s) =(who holder.u.lease.s) (lth now expires.u.lease.s))  ['lease-active' s]
      =.  s  s(world world.s(players (~(put by players.world.s) who (spawn:sim players.world.s who session))))
      ['accepted' (broadcast (replicate s))]
    ?:  (gte ~(wyt by players.world.s) 8)  ['world-full' s]
    =.  s  s(world world.s(players (~(put by players.world.s) who (spawn:sim players.world.s who session))))
    ['accepted' (broadcast (replicate s))]
  ?.  (admitted s who session)  ['not-admitted' s]
  ?:  =('sync' kind)  ['accepted' s]
  ?:  =('claim' kind)
    =/  held=?  ?~(lease.s %.n (lth now expires.u.lease.s))
    ?:  held  ['lease-active' s]
    =.  s  s(world world.s(epoch +(epoch.world.s)), lease `[who session (add now ~s30) now 0], ready ~)
    ['accepted' (broadcast s)]
  ?:  =('recover' kind)
    ?~  lease.s  ['no-lease' s]
    ?.  &(=(who holder.u.lease.s) =(session session.u.lease.s) =(epoch.world.s (number:sim j 'epoch')))
      ['not-simulator' s]
    =.  s  s(world world.s(epoch +(epoch.world.s)), lease `[who session (add now ~s30) now 0], ready ~)
    ['accepted' (broadcast s)]
  ?:  =('ready' kind)
    ?.  &(=(epoch.world.s (number:sim j 'epoch')) =(tick.world.s (number:sim j 'tick')))
      ['stale-checkpoint' s]
    ['accepted' s(ready (~(put by ready.s) who [session epoch.world.s tick.world.s]))]
  ?:  =('signal' kind)
    =/  to=(unit @p)  (slaw %p (jget:web j 'to'))
    ?~  to  ['invalid-recipient' s]
    =/  target-session=@t  (jget:web j 'targetSession')
    ?.  (admitted s u.to target-session)  ['recipient-not-admitted' s]
    ?~  lease.s  ['no-lease' s]
    ?.  &(=(epoch.world.s (number:sim j 'epoch')) (lth now expires.u.lease.s))  ['stale-epoch' s]
    ?.  |(=(who holder.u.lease.s) =(u.to holder.u.lease.s))  ['not-simulator-link' s]
    =/  sdp=@t  (jget:web j 'sdp')
    =/  kind=@t  (jget:web j 'type')
    =/  connection=@t  (jget:web j 'connection')
    ?.  &((lte (met 3 sdp) 24.576) (gth (met 3 sdp) 0) (session-ok:sim connection) |(=('offer' kind) =('answer' kind)))
      ['invalid-signal' s]
    =/  value=json
      (pairs:enjs:format ~[['from' s+(scot %p who)] ['session' s+session] ['targetSession' s+target-session] ['epoch' (numb:enjs:format epoch.world.s)] ['connection' s+connection] ['type' s+kind] ['sdp' s+sdp]])
    ['accepted' (enqueue s u.to [%signal value])]
  ?.  (owns-lease s who session now)  ['not-simulator' s]
  ?.  =(epoch.world.s (number:sim j 'epoch'))  ['stale-epoch' s]
  ?:  =('checkpoint' kind)
    ?:  (pressure s)  ['replication-backpressure' s]
    =/  batch=(unit batch:sim)  (decode-batch:sim (field:sim j 'batch'))
    ?~  batch  ['invalid-batch' s]
    =/  answer=verdict:sim  (replay:sim world.s u.batch)
    ?.  =('accepted' reason.answer)  [reason.answer s]
    =/  held=lease  (need lease.s)
    ?:  (lth now clock.held)  ['clock-regressed' s]
    :: Server-clock token bucket: 20 input frames/second, bounded catch-up for
    :: at most the 80-frame uncommitted suffix. Idle time cannot bank infinity.
    =/  earned=@ud  (div (mul (sub now clock.held) 20) ~s1)
    =/  available=@ud  (min 80 (add credit.held earned))
    =/  cost=@ud  (sub end.u.batch base.u.batch)
    ?:  (gth cost available)  ['tick-budget' s]
    =.  s  s(world next.answer, lease `held(expires (add now ~s30), clock now, credit (sub available cost)))
    ['accepted' s]
  ?:  =('handoff' kind)
    =/  to=(unit @p)  (slaw %p (jget:web j 'to'))
    ?~  to  ['invalid-recipient' s]
    =/  target-session=@t  (jget:web j 'targetSession')
    ?.  (admitted s u.to target-session)  ['recipient-not-admitted' s]
    =/  ready=(unit [session=@t epoch=@ud tick=@ud])  (~(get by ready.s) u.to)
    ?.  =(`[target-session epoch.world.s tick.world.s] ready)  ['successor-not-ready' s]
    ?.  =(tick.world.s (number:sim j 'tick'))  ['stale-checkpoint' s]
    =.  s  s(world world.s(epoch +(epoch.world.s)), lease `[u.to target-session (add now ~s30) now 0], ready ~)
    ['accepted' (broadcast s)]
  ['unknown-operation' s]
++  request
  |=  [s=state our=@p who=@p now=@da j=json]
  ^-  state
  =/  session=@t  (jget:web j 'session')
  =/  number=@ud  (number:sim j 'request')
  ?>  &((gth number 0) (lth number 2.147.483.648) (session-ok:sim session))
  =/  prior=(unit receipt)  (~(get by receipts.s) who)
  ?:  ?&(?=(^ prior) =(session session.u.prior) =(number number.u.prior))
    =/  answer=json
      ?:  =(j request.u.prior)  response.u.prior
      (response-json s 'id-conflict')
    (enqueue s who [%response session number answer])
  ?:  ?&(?=(^ prior) =(session session.u.prior) !=(number +(number.u.prior)))
    (enqueue s who [%response session number (response-json s 'request-sequence')])
  ?:  ?&(?=(^ prior) !=(session session.u.prior) !=('join' (jget:web j 'kind')))
    (enqueue s who [%response session number (response-json s 'session-mismatch')])
  =/  answer=[reason=@t next=state]  (operate s our who now j)
  =/  response=json  (response-json next.answer reason.answer)
  =.  s  next.answer(receipts (~(put by receipts.next.answer) who [session number j response]))
  =.  s  (enqueue s who [%response session number response])
  ?:  &(=('accepted' reason.answer) =('checkpoint' (jget:web j 'kind')))  (replicate s)
  s
++  receive
  |=  [s=state our=@p who=@p now=@da msg=body]
  ^-  state
  ?-  -.msg
    %request  (request s our who now request.msg)
    %response
      ?.  &(=(who host.home.s) =(session.msg session.home.s) =(number.msg sequence.home.s))  s
      ?~  pending.home.s  s
      ?>  ?=([%o *] response.msg)
      =/  answer=json  [%o (~(put by p.response.msg) 'requestEnvelope' u.pending.home.s)]
      s(home home.s(pending ~, receipt answer, room (field:sim response.msg 'room')))
    %view
      ?.  =(who host.home.s)  s
      s(home home.s(room value.msg))
    %signal
      ?.  &(=(who host.home.s) =(session.home.s (jget:web value.msg 'targetSession')))  s
      :: A bounded mailbox; the browser explicitly consumes processed connection IDs.
      ?>  (lth (lent signals.home.s) 16)
      s(home home.s(signals (weld signals.home.s ~[value.msg])))
    %replica
      ?.  &(=(who host.home.s) =(session.msg session.home.s))  s
      ?:  (lte revision.msg revision.replica.home.s)  s
      ?:  &(!full.msg !=(base.msg revision.replica.home.s))
        (enqueue s who [%gap session.msg])
      =/  value=json  ?:(full.msg patch.msg (patch value.replica.home.s patch.msg))
      s(home home.s(replica [revision.msg value], repairs (add repairs.home.s ?:(full.msg 1 0))))
    %gap
      =/  prior=(unit replica)  (~(get by replicas.s) who)
      ?~  prior  s
      ?.  =(session.msg (jget:web value.u.prior 'session'))  s
      (enqueue s who [%replica session.msg 0 revision.u.prior value.u.prior %.y])
  ==
++  submit
  |=  [s=state host=@p j=json]
  ^-  [reason=@t next=state]
  ?.  =(2 (number:sim j 'version'))  ['client-update-required' s]
  =/  session=@t  (jget:web j 'session')
  =/  number=@ud  (number:sim j 'request')
  ?.  &((session-ok:sim session) (gth number 0) (lth number 2.147.483.648))  ['invalid-envelope' s]
  ?^  pending.home.s
    ?:  &(=(host host.home.s) =(j u.pending.home.s))  ['accepted' s]
    ['request-pending' s]
  =/  same=?  &(=(session session.home.s) =(host host.home.s))
  ?:  &(same =(number sequence.home.s))
    [?:(=(j (field:sim receipt.home.s 'requestEnvelope')) 'already-completed' 'id-conflict') s]
  ?:  &(same !=(number +(sequence.home.s)))  ['request-sequence' s]
  ?.  same
    ?:  =([%b %.y] (field:sim value.replica.home.s 'active'))  ['expedition-active' s]
    ?.  &(=('join' (jget:web j 'kind')) =(number 1))  ['join-first' s]
    =.  s  s(home [host session 0 ~ ~ ~ [0 ~] ~ 0])
    $(s s)
  =/  clean=state  s
  =.  clean  clean(home home.clean(host host, session session, sequence number, pending `j))
  ['accepted' (enqueue clean host [%request j])]
++  home-json
  |=  [s=state our=@p]
  ^-  json
  %-  pairs:enjs:format
  :~  ['protocol' n+'2']
      ['our' s+(scot %p our)]
      ['host' s+(scot %p host.home.s)]
      ['session' s+session.home.s]
      ['request' (numb:enjs:format sequence.home.s)]
      ['pending' ?~(pending.home.s ~ u.pending.home.s)]
      ['receipt' receipt.home.s]
      ['room' room.home.s]
      ['replica' (pairs:enjs:format ~[['revision' (numb:enjs:format revision.replica.home.s)] ['value' value.replica.home.s]])]
      ['signals' a+signals.home.s]
      ['repairs' (numb:enjs:format repairs.home.s)]
      ['outboxDepth' (numb:enjs:format (roll ~(tap by outbox.s) |=([kv=[who=@p queue=(list packet)] n=@ud] (add n (lent queue.kv)))))]
  ==
++  tests
  |=  ~
  ^-  @ud
  =/  j=json
    (need (de:json:html '{"host":"~bud","session":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","request":1,"kind":"join","version":2}'))
  =/  answer=[reason=@t next=state]  (submit initial ~bud j)
  ?>  =('accepted' reason.answer)
  ?>  ?=(^ pending.home.next.answer)
  ?>  =(1 serial.next.answer)
  =/  received=state  (receive next.answer ~bud ~bud ~2026.11.14 [%request j])
  ?>  =(1 ~(wyt by players.world.received))
  ?>  =(100 hp:(need (~(get by players.world.received) ~bud)))
  =/  changed=json  (patch (pairs:enjs:format ~[['seq' n+'0'] ['hp' n+'100']]) (pairs:enjs:format ~[['seq' n+'5']]))
  ?>  =(5 (number:sim changed 'seq'))
  ?>  =(100 (number:sim changed 'hp'))
  ?>  =(~ (field:sim ~ 'absent'))
  =/  edit
    |=  [object=json key=@t value=json]
    ^-  json
    ?>  ?=([%o *] object)
    [%o (~(put by p.object) key value)]
  =/  claimed=[reason=@t next=state]
    (operate received ~bud ~bud ~2026.11.14 (edit j 'kind' s+'claim'))
  ?>  =('accepted' reason.claimed)
  ?>  =(1 epoch.world.next.claimed)
  ?>  =('lease-active' reason:(operate next.claimed ~bud ~bud ~2026.11.14 (edit j 'kind' s+'claim')))
  =/  guest=json  (edit j 'session' s+'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')
  =/  joined=[reason=@t next=state]  (operate next.claimed ~bud ~zod ~2026.11.14 guest)
  ?>  =('accepted' reason.joined)
  =/  transfer=json
    (edit (edit (edit (edit (edit j 'kind' s+'handoff') 'epoch' n+'1') 'tick' n+'0') 'to' s+'~zod') 'targetSession' s+'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')
  ?>  =('successor-not-ready' reason:(operate next.joined ~bud ~bud ~2026.11.14 transfer))
  =/  prepare=json  (edit (edit (edit guest 'kind' s+'ready') 'epoch' n+'1') 'tick' n+'0')
  =/  prepared=[reason=@t next=state]  (operate next.joined ~bud ~zod ~2026.11.14 prepare)
  ?>  =('accepted' reason.prepared)
  =/  moved=[reason=@t next=state]  (operate next.prepared ~bud ~bud ~2026.11.14 transfer)
  ?>  =('accepted' reason.moved)
  ?>  =(2 epoch.world.next.moved)
  ?>  =('not-simulator' reason:(operate next.moved ~bud ~bud ~2026.11.14 transfer))
  =/  recovered=[reason=@t next=state]
    (operate next.moved ~bud ~zod ~2026.11.14 (edit (edit guest 'kind' s+'recover') 'epoch' n+'2'))
  ?>  =(3 epoch.world.next.recovered)
  =/  expired=[reason=@t next=state]
    (operate next.recovered ~bud ~bud (add ~2026.11.14 ~s31) (edit j 'kind' s+'claim'))
  ?>  &(=('accepted' reason.expired) =(4 epoch.world.next.expired))
  =/  applied=state  (receive received ~bud ~bud ~2026.11.14 [%response 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' 1 (response-json received 'accepted')])
  ?>  =(~ pending.home.applied)
  ?>  =('already-completed' reason:(submit applied ~bud j))
  ?>  =('id-conflict' reason:(submit applied ~bud (edit j 'kind' s+'claim')))
  =/  batch=json
    (pairs:enjs:format ~[['version' n+'2'] ['map' n+'2'] ['epoch' n+'1'] ['baseTick' n+'0'] ['endTick' n+'20'] ['inputs' a+~] ['claim' (claim-json:sim world.next.claimed)]])
  =/  checkpoint=json  (edit (edit (edit j 'kind' s+'checkpoint') 'epoch' n+'1') 'batch' batch)
  ?>  =('tick-budget' reason:(operate next.claimed ~bud ~bud ~2026.11.14 checkpoint))
  =/  paced=[reason=@t next=state]  (operate next.claimed ~bud ~bud (add ~2026.11.14 ~s1) checkpoint)
  ?>  &(=('accepted' reason.paced) =(20 tick.world.next.paced))
  =/  following=json  (edit checkpoint 'batch' (edit (edit batch 'baseTick' n+'20') 'endTick' n+'21'))
  ?>  =('tick-budget' reason:(operate next.paced ~bud ~bud (add ~2026.11.14 ~s1) following))
  ?>  =('accepted' reason:(operate next.paced ~bud ~bud (add ~2026.11.14 ~s2) following))
  =/  caught-up=[reason=@t next=state]  (operate next.claimed ~bud ~bud (add ~2026.11.14 ~s10) checkpoint)
  ?>  =(60 credit:(need lease.next.caught-up))
  =/  value=json  (actor-json:sim (need (~(get by players.world.received) ~bud)))
  =/  update=body  [%replica 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' 0 1 value %.y]
  ?>  =(received (receive received ~bud ~nec ~2026.11.14 update))
  =/  mirrored=state  (receive received ~bud ~bud ~2026.11.14 update)
  =/  delta=body  [%replica 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' 1 2 (pairs:enjs:format ~[['seq' n+'1']]) %.n]
  =/  advanced=state  (receive mirrored ~bud ~bud ~2026.11.14 delta)
  ?>  &(=(2 revision.replica.home.advanced) =(1 (number:sim value.replica.home.advanced 'seq')))
  ?>  =(advanced (receive advanced ~bud ~bud ~2026.11.14 delta))
  =/  gap=state  (receive advanced ~bud ~bud ~2026.11.14 [%replica 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' 4 5 (pairs:enjs:format ~[['seq' n+'5']]) %.n])
  ?>  =(replica.home.advanced replica.home.gap)
  =/  repaired=state  (receive gap ~bud ~bud ~2026.11.14 [%replica 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' 0 5 (edit value 'seq' n+'5') %.y])
  ?>  &(=(5 revision.replica.home.repaired) =(5 (number:sim value.replica.home.repaired 'seq')))
  32
--
