/<  tests  /lib/dungeons-tests.hoon
/<  art  /lib/dungeons-assets.hoon
/<  rules  /lib/dungeons-rules.hoon
/<  nw  /lib/dungeons-web.hoon
/<  permissions  /lib/dungeons-permissions.hoon
/<  groups  /lib/dungeons-groups.hoon
/<  ui  index.html
/<  js  app.js
/<  core  core.mjs
/<  atlas-manifest  /lib/dungeons-manifest.hoon
=<  ^-  nexus:nexus
|%
++  on-load
  |=  ball=ball:tarball
  ^-  bole:tarball
  %+  spin:loader  ball
  :~  (manifest:loader 1)
      [%over %& [/ %'weir.json'] [[/ %json] permissions]]
      [%over %& [/ %'groups.json'] [[/ %json] groups]]
      [%over %& [/ %'link.json'] [[/ %json] (pairs:enjs:format ~[['name' s+'dungeons'] ['share' a+~[s+'/public']]])]]
      [%over %& [/ %'protocol.json'] [[/ %json] (pairs:enjs:format ~[['protocol' n+'1']])]]
      [%over %& [/ %'index.html'] [[/ %mime] ui]]
      [%over %& [/ %'app.js'] [[/ %mime] js]]
      [%over %& [/ %'core.mjs'] [[/ %mime] core]]
      [%fall %& [/ %state] [[/ %noun] `state`[%1 *world:rules [~zod ~ ~ %.n]]]]
      [%over %& [/ %'peer-roots'] [[/ %noun] *(map @p [until=@da at=path])]]
      [%fall %& [/ %turns] [[/ %noun] *turns]]
      [%fall %& [/ %'cadence.json'] [[/ %json] n+'0']]
      [%fall %& [/ %'timing.json'] [[/ %json] ~]]
      [%fall %& [/ %'clock.sig'] [[/ %sig] ~]]
      [%fall %& [/ %'main.sig'] [[/ %sig] ~]]
      [%fall %& [/ %'web.sig'] [[/ %sig] ~]]
      [%fall %& [/ %'relay.sig'] [[/ %sig] ~]]
      [%fall %| /sources empty-dir:loader]
      [%fall %| /cache empty-dir:loader]
      [%fall %| /fetch empty-dir:loader]
      [%fall %| /asset-status empty-dir:loader]
      [%fall %& [/ %'assets.noun'] [[/ %noun] *control:art]]
      [%fall %& [/ %'publisher.sig'] [[/ %sig] ~]]
      [%over %| /requests empty-dir:loader]
      [%over %| /replies empty-dir:loader]
  ==
++  on-file
  |=  [rail=rail:tarball blot=blot:tarball]
  ^-  spool:fiber:nexus
  |=  prod=prod:fiber:nexus
  =/  m  (fiber:fiber:nexus ,~)
  ^-  process:fiber:nexus
  ?+  rail  stay:m
    [~ %'web.sig']
      ;<  ~  bind:m  (rise-wait:io prod "dungeons web")
      ;<  ~  bind:m  (bind-http-self:io [~ /apps/dungeons])
      http-dispatch:io
    [~ %'main.sig']
      ;<  ~  bind:m  (rise-wait:io prod "dungeons writer")
      writer
    [~ %'clock.sig']
      ;<  ~  bind:m  (rise-wait:io prod "dungeons clock")
      clock
    [~ %'relay.sig']
      ;<  ~  bind:m  (rise-wait:io prod "dungeons relay")
      relay
    [~ %'assets.noun']
      ;<  ~  bind:m  (rise-wait:io prod "dungeons assets")
      manager:art
    [~ %'publisher.sig']
      ;<  ~  bind:m  (rise-wait:io prod "dungeons publisher")
      |-
      ;<  ~  bind:m  publish:art
      ;<  *  bind:m  take-poke:io
      $
    [[%fetch ~] @]
      ;<  ~  bind:m  (rise-wait:io prod "dungeons remote scry")
      (fetch:art name.rail)
    [[%requests ~] @]
      ;<  ~  bind:m  (rise-wait:io prod "dungeons request")
      (serve name.rail)
    [[%replies ~] @]
      ;<  ~  bind:m  (rise-wait:io prod "dungeons reply")
      ;<  [who=@p cmd=command:rules res=result:rules timing=json]  bind:m  (get-state-as:io ,[@p command:rules result:rules json])
      ;<  *  bind:m  (send-peer 1 who [%result %1 cmd res timing])
      (pure:m ~)
  ==
--
|%
+$  home
  [host=@p pending=(unit command:rules) result=(unit result:rules) ack=?]
+$  state  [version=%1 world=world:rules home=home]
+$  message
  $%  [%submit host=@p cmd=command:rules request=@ta]
      [%command version=%1 cmd=command:rules]
      [%result version=%1 cmd=command:rules res=result:rules timing=json]
      [%ack cmd=command:rules]
      [%configure ms=@ud]
      [%tick now=@da]
  ==
+$  scheduled  [cmd=command:rules arrived=@da due=@da ms=@ud depth=@ud]
+$  turns  (map @p scheduled)
++  read-state
  |=  up=@ud
  =/  m  (fiber:fiber:nexus ,state)
  ;<  v=view:nexus  bind:m  (peek:io [%| up %& / %state] ~)
  ?>  ?=(%file -.v)
  (pure:m ;;(state (sang-noun:tarball sang.v)))
++  save
  |=  s=state
  (over:io [%| 0 %& / %state] [[/ %noun] s])
++  send-peer
  |=  [up=@ud who=@p msg=message]
  =/  m  (fiber:fiber:nexus ,?)
  =/  u  (fiber:fiber:nexus ,~)
  ;<  now=@da  bind:m  get-time:io
  ;<  cache=(unit (map @p [until=@da at=path]))  bind:m
    (peek-as:io [%| up %& / %'peer-roots'] ,(map @p [until=@da at=path]))
  =/  roots=(map @p [until=@da at=path])  (fall cache ~)
  =/  old  (~(get by roots) who)
  =/  fresh=?  ?~(old %.n (gth until.u.old now))
  ;<  root=(unit lane:tarball)  bind:m  (cached-root who old fresh)
  ?.  ?=([~ %| *] root)  (pure:m %.n)
  ;<  ~  bind:m
    ?:  fresh  (pure:u ~)
    =/  base=(map @p [until=@da at=path])  ?:(=(8 ~(wyt by roots)) ~ roots)
    (over:io [%| up %& / %'peer-roots'] [[/ %noun] (~(put by base) who [(add now ~s10) p.u.root])])
  ;<  err=(unit tang)  bind:m  (poke-soft:io [%& %& p.u.root %'main.sig'] [[/ %noun] msg])
  ;<  ~  bind:m
    ?~  err  (pure:u ~)
    (over:io [%| up %& / %'peer-roots'] [[/ %noun] (~(del by roots) who)])
  (pure:m =(~ err))
++  cached-root
  |=  [who=@p old=(unit [until=@da at=path]) fresh=?]
  =/  m  (fiber:fiber:nexus ,(unit lane:tarball))
  ?.  fresh  (resolve-link-on:io who 'dungeons')
  ?~  old  (resolve-link-on:io who 'dungeons')
  (pure:m `[%| at.u.old])
++  verify-admission
  |=  [who=@p op=@t]
  =/  m  (fiber:fiber:nexus ,?)
  ?.  |(=('sync' op) =('admit' op))  (pure:m %.y)
  (peer-version who)
++  peer-version
  |=  who=@p
  =/  m  (fiber:fiber:nexus ,?)
  ;<  root=(unit lane:tarball)  bind:m  (resolve-link-on:io who 'dungeons')
  ?.  ?=([~ %| *] root)  (pure:m %.n)
  ;<  v=(unit view:nexus)  bind:m  (peek-soft:io [%& %& p.u.root %'protocol.json'] ~)
  ?.  ?=([~ %file *] v)  (pure:m %.n)
  =/  j=(unit json)  (mole |.(;;(json (sang-noun:tarball sang.u.v))))
  ?~  j  (pure:m %.n)
  (pure:m =(1 (jnum:nw u.j 'protocol' 0)))
++  writer
  =/  m  (fiber:fiber:nexus ,~)
  |-
  ;<  [from=from:fiber:nexus sage=sage:tarball]  bind:m  take-poke-from:io
  ?.  =([/ %noun] p.sage)  $
  =/  msg=(unit message)  (mole |.(;;(message q.q.sage)))
  ?~  msg  $
  =/  src=(unit @p)  (get-poke-src:io from)
  ;<  s=state  bind:m  (read-state 0)
  ;<  ~  bind:m
    ?-  -.u.msg
      %submit
        ?^  src  (pure:m ~)
        ?.  =(0 p.from)  (pure:m ~)
        =/  allow=?
          ?&  ?=(~ pending.home.s)
              !?&(?=(^ result.home.s) active.u.result.home.s !=(host.u.msg host.home.s))
          ==
        ;<  ~  bind:m
          ?.  allow  (pure:m ~)
          (save s(home [host.u.msg `cmd.u.msg result.home.s %.n]))
        (poke:io [%| 0 %& /requests request.u.msg] [[/ %noun] allow])
      %ack
        ?^  src  (pure:m ~)
        ?.  &(=(0 p.from) =([/ %'relay.sig'] q.from))  (pure:m ~)
        ?.  ?&(?=(^ pending.home.s) =(cmd.u.msg u.pending.home.s))  (pure:m ~)
        (save s(home home.s(ack %.y)))
      %result
        ?~  src  (pure:m ~)
        ?.  =(u.src host.home.s)  (pure:m ~)
        ?~  pending.home.s  (pure:m ~)
        ?.  =(cmd.u.msg u.pending.home.s)
          (pure:m ~)
        ;<  ~  bind:m  (over:io [%| 0 %& / %'timing.json'] [[/ %json] timing.u.msg])
        (save s(home home.s(pending ~, result `res.u.msg)))
      %command
        ?~  src  (pure:m ~)
        (receive-command u.src cmd.u.msg)
      %configure
        ?^  src  (pure:m ~)
        ?.  =(0 p.from)  (pure:m ~)
        ?.  (~(has in (sy ~[0 250 500 1.000 2.000])) ms.u.msg)  (pure:m ~)
        ;<  q=turns  bind:m  (read-turns 0)
        ?.  =(~ q)  (pure:m ~)
        (over:io [%| 0 %& / %'cadence.json'] [[/ %json] (numb:enjs:format ms.u.msg)])
      %tick
        ?^  src  (pure:m ~)
        ?.  &(=(0 p.from) =([/ %'clock.sig'] q.from))  (pure:m ~)
        (flush now.u.msg)
    ==
  $
++  read-turns
  |=  up=@ud
  =/  m  (fiber:fiber:nexus ,turns)
  ;<  v=view:nexus  bind:m  (peek:io [%| up %& / %turns] ~)
  ?>  ?=(%file -.v)
  (pure:m ;;(turns (sang-noun:tarball sang.v)))
++  millis
  |=  duration=@dr
  (div (mul duration 1.000) ~s1)
++  receive-command
  |=  [who=@p cmd=command:rules]
  =/  m  (fiber:fiber:nexus ,~)
  ;<  now=@da  bind:m  get-time:io
  ;<  cj=(unit json)  bind:m  (peek-as:io [%| 0 %& / %'cadence.json'] ,json)
  =/  ms=@ud  ?:(?=([~ %n *] cj) (fall (rush p.u.cj dem) 0) 0)
  ?:  |(=(0 ms) =('sync' op.cmd))
    (resolve-command who [cmd now now 0 1])
  ;<  q=turns  bind:m  (read-turns 0)
  ?:  (~(has by q) who)  (pure:m ~)
  ?:  (gte ~(wyt by q) 8)  (pure:m ~)
  =/  delta=@ud  (sub ms (mod (millis (sub now ~1970.1.1)) ms))
  =/  due=@da  (add now (div (mul delta ~s1) 1.000))
  (over:io [%| 0 %& / %turns] [[/ %noun] (~(put by q) who [cmd now due ms +(~(wyt by q))])])
++  resolve-command
  |=  [who=@p t=scheduled]
  =/  m  (fiber:fiber:nexus ,~)
  ;<  start=@da  bind:m  get-time:io
  ;<  s=state  bind:m  (read-state 0)
  =/  pair  (resolve:rules world.s who cmd.t)
  ;<  ~  bind:m  (save s(world next.pair))
  ;<  end=@da  bind:m  get-time:io
  =/  timing=json
    %-  pairs:enjs:format
    :~  ['windowMs' (numb:enjs:format ms.t)]
        ['windowVersion' n+'1']
        ['turn' (numb:enjs:format ?:(=(0 ms.t) 0 (div (millis (sub due.t ~1970.1.1)) ms.t)))]
        ['waitMs' (numb:enjs:format (millis (sub start arrived.t)))]
        ['lateMs' (numb:enjs:format (millis (sub (max start due.t) due.t)))]
        ['serviceMs' (numb:enjs:format (millis (sub end start)))]
        ['queueDepth' (numb:enjs:format depth.t)]
    ==
  (put:io [%| 0 %& /replies (scot %p who)] [[/ %noun] [who cmd.t res.pair timing]])
++  flush
  |=  now=@da
  =/  m  (fiber:fiber:nexus ,~)
  ;<  q=turns  bind:m  (read-turns 0)
  =/  todo=(list [who=@p t=scheduled])
    (sort ~(tap by q) |=([a=[@p scheduled] b=[@p scheduled]] (lth -.a -.b)))
  |-
  ?~  todo  (over:io [%| 0 %& / %turns] [[/ %noun] q])
  ?:  (gth due.t.i.todo now)  $(todo t.todo)
  ;<  ~  bind:m  (resolve-command who.i.todo t.i.todo)
  $(q (~(del by q) who.i.todo), todo t.todo)
++  clock
  =/  m  (fiber:fiber:nexus ,~)
  ;<  *  bind:m  (keep:io /turns [%| 0 %& / %turns] ~)
  |-
  ;<  q=turns  bind:m  (read-turns 0)
  =/  ordered=(list scheduled)  (sort ~(val by q) |=([a=scheduled b=scheduled] (lth due.a due.b)))
  ?~  ordered
    ;<  *  bind:m  ((with-timeout:io ,~) /clock-watchdog ~s1 clock-news)
    $
  =/  due=@da  due.i.ordered
  ;<  now=@da  bind:m  get-time:io
  ;<  ~  bind:m  ?:((gte now due) (pure:m ~) (wait:io due))
  ;<  now=@da  bind:m  get-time:io
  ;<  ~  bind:m  (poke:io [%| 0 %& / %'main.sig'] [[/ %noun] `message`[%tick now]])
  ;<  *  bind:m  ((with-timeout:io ,~) /clock-watchdog ~s1 clock-news)
  $
++  clock-news
  =/  m  (fiber:fiber:nexus ,~)
  ;<  *  bind:m  (take-news:io /turns)
  (pure:m ~)
++  relay
  =/  m  (fiber:fiber:nexus ,~)
  ;<  *  bind:m  (keep:io /state [%| 0 %& / %state] ~)
  |-
  ;<  s=state  bind:m  (read-state 0)
  ?~  pending.home.s
    ;<  *  bind:m  (take-news:io /state)
    $
  =/  cmd=command:rules  u.pending.home.s
  ;<  sent=(unit ?)  bind:m
    ((with-timeout:io ,?) /peer ~s5 (send-peer 0 host.home.s [%command %1 cmd]))
  ?:  =(`%.y sent)
    ;<  ~  bind:m  (poke:io [%| 0 %& / %'main.sig'] [[/ %noun] `message`[%ack cmd]])
    ;<  *  bind:m  ((with-timeout:io ,~) /retry ~s5 await-home)
    $
  ;<  ~  bind:m  (sleep:io ~s1)
  $
++  await-home
  =/  m  (fiber:fiber:nexus ,~)
  |-
  ;<  s=state  bind:m  (read-state 0)
  ?~  pending.home.s  (pure:m ~)
  ;<  *  bind:m  (take-news:io /state)
  $
++  result-json
  |=  r=result:rules
  ^-  json
  %-  pairs:enjs:format
  :~  ['epoch' (numb:enjs:format epoch.r)]
      ['seq' (numb:enjs:format seq.r)]
      ['accepted' b+accepted.r]
      ['reason' s+reason.r]
      ['revision' (numb:enjs:format revision.r)]
      ['worldRevision' (numb:enjs:format world.r)]
      ['zone' s+zone.pos.r]
      ['x' (numb:enjs:format x.pos.r)]
      ['y' (numb:enjs:format y.pos.r)]
      ['active' b+active.r]
  ==
++  state-json
  |=  s=state
  ^-  json
  %-  pairs:enjs:format
  :~  ['protocol' n+'1']
      ['host' s+(scot %p host.home.s)]
      ['pending' b+?=(^ pending.home.s)]
      ['transportAck' b+ack.home.s]
      ['result' ?~(result.home.s ~ (result-json u.result.home.s))]
      ['hostRevision' (numb:enjs:format revision.world.s)]
  ==
++  decode-command
  |=  j=json
  ^-  (unit command:rules)
  =/  op=@t  (jget:nw j 'op')
  ?.  (~(has in (sy ~['sync' 'admit' 'move' 'enter' 'exit' 'return'])) op)  ~
  =/  nums=(list @ud)
    (turn ~['epoch' 'seq' 'expected'] |=(k=@t (jnum:nw j k 4.294.967.295)))
  ?:  (lien nums |=(n=@ud (gte n 4.294.967.295)))  ~
  `[(snag 0 nums) (snag 1 nums) (snag 2 nums) op (jget:nw j 'dir')]
++  serve
  |=  id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ;<  [src=@p req=inbound-request:eyre]  bind:m  (get-state-as:io ,[@p inbound-request:eyre])
  ?.  authenticated.req  (reply:web:nw id 401 'Log into your home ship first')
  ;<  our=@p  bind:m  get-our:io
  ?.  =(src our)  (reply:web:nw id 403 'Owner only')
  =/  [site=path args=quay:eyre]  (parse-url:http-utils url.request.req)
  =/  suffix=path  (slag 2 site)
  ?:  =(/test suffix)
    (send-json:web:nw id (numb:enjs:format (run:tests ~)))
  ?:  =(/cadence suffix)
    ;<  *  bind:m  (keep:io /cadence [%| 1 %& / %'cadence.json'] ~)
    ;<  ~  bind:m
      ?.  =(%'POST' method.request.req)  (pure:m ~)
      =/  j=(unit json)  (post-json:nw req)
      ?~  j  (pure:m ~)
      =/  ms=@ud  (jnum:nw u.j 'windowMs' 99)
      ;<  ~  bind:m  (poke:io [%| 1 %& / %'main.sig'] [[/ %noun] `message`[%configure ms]])
      ;<  *  bind:m  ((with-timeout:io ,~) /configure ~s2 (await-cadence ms))
      (pure:m ~)
    ;<  j=(unit json)  bind:m  (peek-as:io [%| 1 %& / %'cadence.json'] ,json)
    (send-json:web:nw id (fall j ~))
  ?:  =(/manifest suffix)
    (send-json:web:nw id atlas-manifest)
  ?:  ?=([%peer-check @ ~] suffix)
    =/  who=(unit @p)  (slaw %p i.t.suffix)
    ?~  who  (reply:web:nw id 400 'Invalid peer')
    ;<  root=(unit lane:tarball)  bind:m  (resolve-link-on:io u.who 'dungeons')
    ?.  ?=([~ %| *] root)  (reply:web:nw id 404 'No peer alias')
    ;<  public=(unit view:nexus)  bind:m  (peek-soft:io [%& %& p.u.root %'protocol.json'] ~)
    ;<  private=(unit view:nexus)  bind:m  (peek-soft:io [%& %& p.u.root %state] ~)
    ;<  write=(unit tang)  bind:m  (poke-soft:io [%& %& p.u.root %state] [[/ %noun] 42])
    (send-json:web:nw id (pairs:enjs:format ~[['publicReadable' b+?=([~ %file *] public)] ['privateReadable' b+?=([~ %file *] private)] ['privateWritable' b+?=(~ write)]]))
  ?:  =(/publish suffix)
    ?.  =(%'POST' method.request.req)  (reply:web:nw id 405 'POST required')
    ;<  ~  bind:m  (poke:io [%| 1 %& / %'publisher.sig'] [[/ %noun] ~])
    (reply:web:nw id 200 'Publication requested; verify with a second ship')
  ?:  =(/assets suffix)
    ;<  v=view:nexus  bind:m  (peek:io [%| 1 %& / %'assets.noun'] ~)
    ?>  ?=(%file -.v)
    (send-json:web:nw id (metrics:art ;;(control:art (sang-noun:tarball sang.v))))
  ?:  ?=([%asset @ @ ~] suffix)
    =/  who=(unit @p)  (slaw %p i.t.suffix)
    ?~  who  (reply:web:nw id 400 'Invalid publisher')
    ?:  =(u.who our)  (reply:web:nw id 400 'Use another ship')
    (serve:art id u.who i.t.t.suffix)
  ?:  ?=([%asset-cancel @ @ ~] suffix)
    ?.  =(%'POST' method.request.req)  (reply:web:nw id 405 'POST required')
    =/  who=(unit @p)  (slaw %p i.t.suffix)
    ?~  who  (reply:web:nw id 400 'Invalid publisher')
    ;<  ~  bind:m  (poke:io [%| 1 %& / %'assets.noun'] [[/ %noun] `action:art`[%cancel (key:art u.who i.t.t.suffix)]])
    (reply:web:nw id 200 'Cancellation requested')
  ?:  =(/state suffix)
    ;<  s=state  bind:m  (read-state 1)
    (send-state id s 0)
  ?:  =(/command suffix)
    =/  j=(unit json)  (post-json:nw req)
    ?~  j  (reply:web:nw id 400 'JSON required')
    =/  who=(unit @p)  (slaw %p (jget:nw u.j 'host'))
    =/  cmd=(unit command:rules)  (decode-command u.j)
    ?~  who  (reply:web:nw id 400 'Invalid host')
    ?~  cmd  (reply:web:nw id 400 'Invalid command')
    ?:  =(u.who our)  (reply:web:nw id 400 'Choose another ship for this experiment')
    ;<  compatible=(unit ?)  bind:m
      ((with-timeout:io ,?) /protocol ~s5 (verify-admission u.who op.u.cmd))
    ?.  =(`%.y compatible)  (reply:web:nw id 409 'Peer protocol unavailable or incompatible; no intent submitted')
    ;<  *  bind:m  (keep:io /result [%| 1 %& / %state] ~)
    ;<  s=state  bind:m  (read-state 1)
    ?^  pending.home.s  (reply:web:nw id 409 'One command is already pending')
    ?:  ?&(?=(^ result.home.s) active.u.result.home.s !=(u.who host.home.s))
      (reply:web:nw id 409 'Return from the active world first')
    ;<  ~  bind:m  (poke:io [%| 1 %& / %'main.sig'] [[/ %noun] `message`[%submit u.who u.cmd id]])
    ;<  receipt=sage:tarball  bind:m  take-poke:io
    ?.  =([[/ %noun] %.y] [p.receipt q.q.receipt])  (reply:web:nw id 409 'Writer declined: another command or world is active')
    ;<  done=(unit [s=state reads=@ud])  bind:m
      ((with-timeout:io ,[s=state reads=@ud]) /response ~s20 await-result)
    ?~  done  (reply:web:nw id 202 'Pending; reconnect using /state')
    (send-state id s.u.done reads.u.done)
  (serve-static:web:nw id suffix)
++  send-state
  |=  [id=@ta s=state reads=@ud]
  =/  m  (fiber:fiber:nexus ,~)
  ;<  timing=(unit json)  bind:m  (peek-as:io [%| 1 %& / %'timing.json'] ,json)
  ;<  q=turns  bind:m  (read-turns 1)
  =/  j=json  (state-json s)
  ?>  ?=(%o -.j)
  =.  p.j  (~(put by p.j) 'timing' (fall timing ~))
  =.  p.j  (~(put by p.j) 'homeStateReads' (numb:enjs:format reads))
  =.  p.j  (~(put by p.j) 'hostQueue' (numb:enjs:format ~(wyt by q)))
  (send-json:web:nw id j)
++  await-result
  =/  m  (fiber:fiber:nexus ,[s=state reads=@ud])
  =/  reads=@ud  0
  |-
  ;<  s=state  bind:m  (read-state 1)
  ?~  pending.home.s  (pure:m [s +(reads)])
  ;<  *  bind:m  (take-news:io /result)
  $(reads +(reads))
++  await-cadence
  |=  ms=@ud
  =/  m  (fiber:fiber:nexus ,~)
  |-
  ;<  j=(unit json)  bind:m  (peek-as:io [%| 1 %& / %'cadence.json'] ,json)
  ?:  =(`(numb:enjs:format ms) j)  (pure:m ~)
  ;<  *  bind:m  (take-news:io /cadence)
  $
--
