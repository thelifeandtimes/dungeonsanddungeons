/<  hybrid  /lib/dungeons-live.hoon
/<  live-rules  /lib/dungeons-live-rules.hoon
/<  tests  /lib/dungeons-tests.hoon
/<  art  /lib/dungeons-assets.hoon
/<  fastio  /lib/dungeons-io.hoon
/<  rules  /lib/dungeons-rules.hoon
/<  nw  /lib/dungeons-web.hoon
/<  permissions  /lib/dungeons-permissions.hoon
/<  groups  /lib/dungeons-groups.hoon
/<  network-ui  network.html
/<  play-ui  play.html
/<  play-worker  play-sw.js
/<  play-manifest  play.webmanifest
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
      [%over %& [/ %'protocol.json'] [[/ %json] (pairs:enjs:format ~[['protocol' n+'1'] ['hybrid' n+'1'] ['inbox' s+'state.noun']])]]
      [%over %& [/ %'network.html'] [[/ %mime] network-ui]]
      [%over %& [/ %'play.html'] [[/ %mime] play-ui]]
      [%over %& [/ %'play-sw.js'] [[/ %mime] play-worker]]
      [%over %& [/ %'play.webmanifest'] [[/ %mime] play-manifest]]
      [%over %& [/ %'index.html'] [[/ %mime] ui]]
      [%over %& [/ %'app.js'] [[/ %mime] js]]
      [%over %& [/ %'core.mjs'] [[/ %mime] core]]
      [%load %& (state-source ball) [/ %'state.noun'] migrate-state]
      [%load %& [/ %'hybrid.noun'] [/ %'hybrid.noun'] migrate:hybrid]
      [%fall %| /live-send empty-dir:loader]
      [%fall %| /live-ack empty-dir:loader]
      [%over %& [/ %'peer-roots'] [[/ %noun] *(map @p [at=path inbox=@ta])]]
      [%load %& [/ %turns] [/ %turns] migrate-turns]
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
      [%fall %& [/ %'http-cache.noun'] [[/ %noun] *(map @ta @t)]]
      [%fall %& [/ %'publisher.sig'] [[/ %sig] ~]]
      [%fall %& [/ %'published.noun'] [[/ %noun] *(map @t @ux)]]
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
    [~ %'hybrid.noun']
      ;<  ~  bind:m  (rise-wait:io prod "dungeons hybrid writer")
      writer:hybrid
    [[%live-send ~] @]
      ;<  ~  bind:m  (rise-wait:io prod "dungeons hybrid outbox")
      sender:hybrid
    [[%live-ack ~] @]
      ;<  ~  bind:m  (rise-wait:io prod "dungeons hybrid acknowledgment")
      (acker:hybrid name.rail)
    [~ %'web.sig']
      ;<  ~  bind:m  (rise-wait:io prod "dungeons web")
      ;<  ~  bind:m  (bind-http-self:io [~ /apps/dungeons])
      dispatch
    [~ %'main.sig']
      ;<  ~  bind:m  (rise-wait:io prod "dungeons command inbox")
      forwarder
    [~ %'state.noun']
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
      ;<  [who=@p cmd=command:rules res=result:rules timing=json route=(unit delivery)]  bind:m
        (get-state-as:io ,[@p command:rules result:rules json (unit delivery)])
      ?~  route
        ;<  *  bind:m  (send-peer 1 who [%result %1 cmd res timing])
        reply-idle
      ;<  err=(unit tang)  bind:m
        (poke:fastio (delivery-wire who u.route) dest.u.route [[/ %noun] `message`[%result %1 cmd res timing]])
      ?~  err  reply-idle
      :: Only this local reply process may invalidate the writer's route cache.
      ;<  *  bind:m
        (poke-soft:io [%| 1 %& / %'state.noun'] [[/ %noun] `message`[%route-failed who token.u.route]])
      reply-idle
  ==
--
|%
++  state-source
  |=  old=ball:tarball
  ^-  rail:tarball
  :: The pinned shell interprets an extensionless group road as a folder.
  :: Use a dotted file name for the writer's exact public poke grant. Carry
  :: the previous saved file forward once; never broaden the subtree grant.
  ?:  ?=(^ (~(get ba:tarball old) [/ %'state.noun']))  [/ %'state.noun']
  [/ %state]
:: Optional internal timing adds bowl requests. End-to-end driver timing remains
:: enabled independently; null homeOutcomeMs means this observer is disabled.
++  measure-home  %.n
:: Scheduling diagnostics remain available in windowed trials. Immediate play
:: carries only the authoritative result; observer fields are optional metadata.
++  measure-wire  %.n
+$  home
  [host=@p pending=(unit command:rules) result=(unit result:rules) ack=?]
+$  old-state  [version=%1 world=world:rules home=home]
+$  state
  [version=%2 world=world:rules home=home waiting=(unit @ta) started=@da metrics=json]
++  migrate-state
  |=  old=bask:tarball
  ^-  bask:tarball
  ?:  =(old *bask:tarball)
    [[/ %noun] `state`[%2 *world:rules [~zod ~ ~ %.n] ~ ~2000.1.1 ~]]
  ?>  =([/ %noun] p.old)
  ?:  ?=([%1 *] q.old)
    =/  prior=old-state  ;;(old-state q.old)
    [[/ %noun] `state`[%2 world.prior home.prior ~ ~2000.1.1 ~]]
  [[/ %noun] ;;(state q.old)]
++  migration-tests
  |=  ~
  ^-  @ud
  =/  boot=state  ;;(state q:(migrate-state *bask:tarball))
  ?>  &(=(%2 version.boot) =(~ pending.home.boot))
  =/  before=old-state  [%1 *world:rules [~nec `[1 4 6 'move' 'east'] ~ %.n]]
  =/  upgraded=state  ;;(state q:(migrate-state [[/ %noun] before]))
  ?>  &(=(world.before world.upgraded) =(home.before home.upgraded))
  =/  active=state  upgraded(waiting `~.request, started ~2026.11.14, metrics n+'7')
  ?>  =([[/ %noun] active] (migrate-state [[/ %noun] active]))
  =/  queued=(map @p old-scheduled)
    (~(put by *(map @p old-scheduled)) ~bud [[1 4 6 'move' 'east'] ~2026.11.14 ~2026.11.14 250 1 /discarded-experimental-route])
  =/  converted=turns  ;;(turns q:(migrate-turns [[/ %noun] queued]))
  =/  turn=scheduled  (need (~(get by converted) ~bud))
  ?>  &(=(250 ms.turn) =(4 seq.cmd.turn))
  ?>  =([[/ %noun] converted] (migrate-turns [[/ %noun] converted]))
  5
+$  endpoint  [at=path inbox=@ta]
+$  delivery  [dest=road:tarball token=@uvJ serial=@ud]
+$  message
  $%  [%submit host=@p cmd=command:rules request=@ta]
      [%command version=%1 cmd=command:rules]
      [%result version=%1 cmd=command:rules res=result:rules timing=json]
      [%ack cmd=command:rules]
      [%unwait request=@ta]
      [%configure ms=@ud]
      [%tick now=@da]
      [%route-failed who=@p token=@uvJ]
  ==
+$  old-scheduled  [cmd=command:rules arrived=@da due=@da ms=@ud depth=@ud back=path]
+$  scheduled  [cmd=command:rules arrived=@da due=@da ms=@ud depth=@ud]
+$  turns  (map @p scheduled)
++  migrate-turns
  |=  old=bask:tarball
  ^-  bask:tarball
  ?:  =(old *bask:tarball)  [[/ %noun] *turns]
  ?>  =([/ %noun] p.old)
  =/  entries=(map @p *)  ;;((map @p *) q.old)
  :-  [/ %noun]
  %-  malt
  %+  turn  ~(tap by entries)
  |=  [who=@p raw=*]
  =/  current=(unit scheduled)  (mole |.(;;(scheduled raw)))
  ?^  current  [who u.current]
  =/  prior=old-scheduled  ;;(old-scheduled raw)
  [who [cmd.prior arrived.prior due.prior ms.prior depth.prior]]
++  read-state
  |=  up=@ud
  =/  m  (fiber:fiber:nexus ,state)
  ;<  v=view:nexus  bind:m  (peek:io [%| up %& / %'state.noun'] ~)
  ?>  ?=(%file -.v)
  (pure:m ;;(state (sang-noun:tarball sang.v)))
++  save
  |=  s=state
  :: Only the /state writer calls save. State and its transition share one grub.
  (replace:io s)
++  send-peer
  |=  [up=@ud who=@p msg=message]
  =/  m  (fiber:fiber:nexus ,?)
  =/  u  (fiber:fiber:nexus ,~)
  ;<  cache=(unit (map @p [at=path inbox=@ta]))  bind:m
    (peek-as:io [%| up %& / %'peer-roots'] ,(map @p [at=path inbox=@ta]))
  =/  roots=(map @p [at=path inbox=@ta])  (fall cache ~)
  =/  old  (~(get by roots) who)
  :: Bind routes at admission/sync; a failed send and reload also invalidate.
  :: No clock/ten-second renewal is needed for every move in the same visit.
  =/  renew=?
    ?+  -.msg  %.n
      %command  |(=('admit' op.cmd.msg) =('sync' op.cmd.msg))
      %result   |(=('admit' op.cmd.msg) =('sync' op.cmd.msg))
    ==
  =/  fresh=?  &(?=(^ old) !renew)
  ;<  root=(unit lane:tarball)  bind:m  (cached-root who old fresh)
  ?.  ?=([~ %| *] root)  (pure:m %.n)
  ;<  inbox=@ta  bind:m
    ?:  fresh
      =/  held=[at=path inbox=@ta]  (need old)
      (pure:(fiber:fiber:nexus ,@ta) inbox.held)
    (peer-inbox p.u.root)
  ;<  ~  bind:m
    ?:  fresh  (pure:u ~)
    =/  base=(map @p [at=path inbox=@ta])  ?:(=(8 ~(wyt by roots)) ~ roots)
    (over:io [%| up %& / %'peer-roots'] [[/ %noun] (~(put by base) who [p.u.root inbox])])
  ;<  err=(unit tang)  bind:m  (poke-soft:io [%& %& p.u.root inbox] [[/ %noun] msg])
  ;<  ~  bind:m
    ?~  err  (pure:u ~)
    (over:io [%| up %& / %'peer-roots'] [[/ %noun] (~(del by roots) who)])
  (pure:m =(~ err))
++  peer-inbox
  |=  root=path
  =/  m  (fiber:fiber:nexus ,@ta)
  ;<  v=(unit view:nexus)  bind:m  (peek-soft:io [%& %& root %'protocol.json'] ~)
  ?.  ?=([~ %file *] v)  (pure:m %'main.sig')
  =/  j=(unit json)  (mole |.(;;(json (sang-noun:tarball sang.u.v))))
  ?~  j  (pure:m %'main.sig')
  :: Exact advertised capability only; never accept a caller-supplied target path.
  (pure:m ?:(=('state.noun' (jget:nw u.j 'inbox')) %'state.noun' %'main.sig'))
++  cached-root
  |=  [who=@p old=(unit [at=path inbox=@ta]) fresh=?]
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
++  forwarder
  =/  m  (fiber:fiber:nexus ,~)
  |-
  ;<  [from=from:fiber:nexus sage=sage:tarball]  bind:m  take-poke-from:io
  ?.  =([/ %noun] p.sage)  $
  =/  msg=(unit message)  (mole |.(;;(message q.q.sage)))
  ?~  msg  $
  ;<  ~  bind:m  (poke:io [%| 0 %& / %'state.noun'] [[/ %noun] [from u.msg]])
  $
++  writer
  =/  m  (fiber:fiber:nexus ,~)
  ;<  cadence=@ud  bind:m  read-cadence
  ;<  generation=@uvJ  bind:m  get-entropy:io
  =/  serial=@ud  0
  =/  routes=(map @p endpoint)  ~
  |-
  ;<  [via=from:fiber:nexus sage=sage:tarball]  bind:m  take-poke-from:io
  ?.  =([/ %noun] p.sage)  $
  =/  forwarded=(unit [from=from:fiber:nexus msg=message])
    ?:  &(=(0 p.via) =([/ %'main.sig'] q.via))
      (mole |.(;;([from:fiber:nexus message] q.q.sage)))
    :: The state-owning writer accepts messages directly. Only the local legacy
    :: inbox can forward an origin envelope; peer payloads cannot forge origins.
    =/  direct=(unit message)  (mole |.(;;(message q.q.sage)))
    ?~  direct  ~
    `[via u.direct]
  ?~  forwarded  $
  =/  from=from:fiber:nexus  from.u.forwarded
  =/  msg=(unit message)  `msg.u.forwarded
  ?~  msg  $
  =/  src=(unit @p)  (get-poke-src:io from)
  ;<  target=(unit endpoint)  bind:m
    ?~  src  (pure:(fiber:fiber:nexus ,(unit endpoint)) ~)
    ?.  ?=(%command -.u.msg)  (pure:(fiber:fiber:nexus ,(unit endpoint)) ~)
    ?.  |(=(0 cadence) =('sync' op.cmd.u.msg))  (pure:(fiber:fiber:nexus ,(unit endpoint)) ~)
    (cached-reply-route u.src cmd.u.msg routes)
  =/  outgoing=(unit delivery)
    ?~  target  ~
    `[[%& %& at.u.target inbox.u.target] generation serial]
  ;<  s=state  bind:m  (get-state-as:io ,state)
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
          ;<  now=@da  bind:m
            ?:  measure-home  get-time:io
            (pure:(fiber:fiber:nexus ,@da) ~2000.1.1)
          (save s(home [host.u.msg `cmd.u.msg result.home.s %.n], waiting `request.u.msg, started now))
        (poke:io [%| 0 %& /requests request.u.msg] [[/ %noun] allow])
      %unwait
        ?^  src  (pure:m ~)
        ?.  &(=(0 p.from) =(waiting.s `request.u.msg))  (pure:m ~)
        (save s(waiting ~))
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
        ;<  now=@da  bind:m
          ?:  measure-home  get-time:io
          (pure:(fiber:fiber:nexus ,@da) ~2000.1.1)
        =/  timing=json  timing.u.msg
        :: A malformed authoritative envelope is not a completed outcome.
        :: Keep the durable pending command available for retry/reconciliation.
        ?.  ?=(%o -.timing)  (pure:m ~)
        :: Application noun size, not Gall/Ames framing or packet count.
        =.  p.timing  (~(put by p.timing) 'resultNounBytes' (numb:enjs:format (met 3 (jam u.msg))))
        =.  p.timing  (~(put by p.timing) 'homeOutcomeMs' (home-elapsed started.s now))
        =/  next=state  s(home home.s(pending ~, result `res.u.msg), waiting ~, metrics timing)
        ;<  ~  bind:m  (save next)
        ?~  waiting.s  (pure:m ~)
        :: The applied state is saved before notifying the transient HTTP waiter.
        :: A reload may have removed that waiter; REST reconciliation still works.
        ;<  *  bind:m  (poke-soft:io [%| 0 %& /requests u.waiting.s] [[/ %noun] next])
        (pure:m ~)
      %command
        ?~  src  (pure:m ~)
        (receive-command u.src cmd.u.msg cadence outgoing)
      %configure
        ?^  src  (pure:m ~)
        ?.  =(0 p.from)  (pure:m ~)
        ?.  (~(has in (sy ~[0 8 16 33 50 250 500 1.000 2.000])) ms.u.msg)  (pure:m ~)
        ;<  q=turns  bind:m  (read-turns 0)
        ?.  =(~ q)  (pure:m ~)
        (over:io [%| 0 %& / %'cadence.json'] [[/ %json] (numb:enjs:format ms.u.msg)])
      %route-failed
        ?^  src  (pure:m ~)
        ?.  ?&(=(0 p.from) ?=([[%replies ~] @] q.from) =(generation token.u.msg))
          (pure:m ~)
        ;<  cache=(unit (map @p endpoint))  bind:m
          (peek-as:io [%| 0 %& / %'peer-roots'] ,(map @p endpoint))
        (over:io [%| 0 %& / %'peer-roots'] [[/ %noun] (~(del by (fall cache ~)) who.u.msg)])
      %tick
        ?^  src  (pure:m ~)
        ?.  &(=(0 p.from) =([/ %'clock.sig'] q.from))  (pure:m ~)
        (flush now.u.msg)
    ==
  ;<  updated=@ud  bind:m
    ?.  =(%configure -.u.msg)  (pure:(fiber:fiber:nexus ,@ud) cadence)
    read-cadence
  =/  next-routes=(map @p endpoint)
    ?~  src  routes
    ?~  target  routes
    =/  held=(map @p endpoint)  ?:(=(8 ~(wyt by routes)) ~ routes)
    (~(put by held) u.src u.target)
  =?  next-routes
    ?&  ?=(^ src)
        ?=(%command -.u.msg)
        |(=('admit' op.cmd.u.msg) =('sync' op.cmd.u.msg))
    ==
    (~(del by next-routes) u.src)
  =?  next-routes
    ?&  ?=(%route-failed -.u.msg)
        ?=(~ src)
        =(0 p.from)
        ?=([[%replies ~] @] q.from)
        =(generation token.u.msg)
    ==
    (~(del by next-routes) who.u.msg)
  $(cadence updated, serial +(serial), routes next-routes)
++  cached-reply-route
  |=  [who=@p cmd=command:rules held=(map @p endpoint)]
  =/  m  (fiber:fiber:nexus ,(unit endpoint))
  :: The authoritative writer never waits on remote discovery. A cold route
  :: takes the saved reply worker's ordinary path, which validates and caches
  :: discovery independently. Admission/sync deliberately renew in that worker.
  ?:  |(=('admit' op.cmd) =('sync' op.cmd))  (pure:m ~)
  =/  old=(unit endpoint)  (~(get by held) who)
  ?^  old  (pure:m old)
  ;<  cache=(unit (map @p endpoint))  bind:m
    (peek-as:io [%| 0 %& / %'peer-roots'] ,(map @p endpoint))
  (pure:m (~(get by (fall cache ~)) who))
++  reply-route
  |=  [who=@p cmd=command:rules held=(map @p endpoint)]
  =/  m  (fiber:fiber:nexus ,(unit endpoint))
  =/  old=(unit endpoint)  (~(get by held) who)
  ?:  ?&(?=(^ old) !|(=('admit' op.cmd) =('sync' op.cmd)))  (pure:m old)
  ;<  root=(unit lane:tarball)  bind:m  (resolve-link-on:io who 'dungeons')
  ?.  ?=([~ %| *] root)  (pure:m ~)
  ;<  inbox=@ta  bind:m  (peer-inbox p.u.root)
  (pure:m `[p.u.root inbox])
++  reply-idle
  =/  m  (fiber:fiber:nexus ,~)
  |-
  ;<  retired=intake:fiber:nexus  bind:m
    |=  input:fiber:nexus
    :+  ~  q.state
    ?+  in  [%skip ~]
        ~  [%wait ~]
        [~ %pack * *]  [%done u.in]
        [~ %made * *]  [%done u.in]
    ==
  :: Matching delivery already completed. Late helper completions do not imply
  :: another accepted outcome and must not accumulate in the reused reply grub.
  ~&  [%dungeons-retired-outcome -.retired]
  $
++  delivery-wire
  |=  [who=@p route=delivery]
  ^-  wire
  /game-outcome/[(scot %uv token.route)]/[(scot %ud serial.route)]/[(scot %p who)]
++  read-turns
  |=  up=@ud
  =/  m  (fiber:fiber:nexus ,turns)
  ;<  v=view:nexus  bind:m  (peek:io [%| up %& / %turns] ~)
  ?>  ?=(%file -.v)
  (pure:m ;;(turns (sang-noun:tarball sang.v)))
++  millis
  |=  duration=@dr
  (div (mul duration 1.000) ~s1)
++  home-elapsed
  |=  [start=@da end=@da]
  ^-  json
  :: A saved pending command may originate in a build with timing enabled.
  :: Turning this observer off must not subtract its old real time from a
  :: sentinel. Invalid/backward spans are absent measurements, never zero RTT.
  ?:  |(!measure-home =(~2000.1.1 start) (lth end start))  ~
  (numb:enjs:format (millis (sub end start)))
++  observer-tests
  |=  ~
  ^-  @ud
  ?>  =(~ (home-elapsed ~2000.1.1 ~2026.11.14))
  ?>  =(~ (home-elapsed ~2026.11.14 ~2000.1.1))
  ?>  =(?:(measure-home n+'1000' ~) (home-elapsed ~2026.11.14 (add ~2026.11.14 ~s1)))
  3
++  next-boundary
  |=  [now=@da ms=@ud]
  ^-  @da
  ?>  (gth ms 0)
  =/  at=@ud  (mul ms +((div (millis (sub now ~1970.1.1)) ms)))
  :: Anchor to the epoch, not the input's fractional millisecond. Round UP by
  :: at most one @da tick so converting the deadline to milliseconds is stable.
  (add ~1970.1.1 (div (add (mul at ~s1) 999) 1.000))
++  cadence-tests
  |=  ~
  ^-  @ud
  =/  cases=(list [ms=@ud us=@ud want=@ud])
    :~  [8 1.600.520 1.608]
        [8 1.599.999 1.600]
        [8 1.600.000 1.608]
        [16 1.600.520 1.616]
        [33 1.649.999 1.650]
        [33 1.650.000 1.683]
        [50 1.600.001 1.650]
        [250 1.999.500 2.000]
        [500 1.999.500 2.000]
        [1.000 1.999.500 2.000]
        [2.000 1.999.500 2.000]
        [2.000 2.000.000 4.000]
    ==
  =/  checks=@ud  0
  |-
  ?~  cases  checks
  =/  now=@da  (add ~1970.1.1 (div (add (mul us.i.cases ~s1) 999.999) 1.000.000))
  =/  due=@da  (next-boundary now ms.i.cases)
  ?>  (gth due now)
  ?>  =(want.i.cases (millis (sub due ~1970.1.1)))
  ?>  =(0 (mod (millis (sub due ~1970.1.1)) ms.i.cases))
  ?>  =(due (add ~1970.1.1 (div (add (mul want.i.cases ~s1) 999) 1.000)))
  $(cases t.cases, checks (add checks 4))
++  read-cadence
  =/  m  (fiber:fiber:nexus ,@ud)
  ;<  cj=(unit json)  bind:m  (peek-as:io [%| 0 %& / %'cadence.json'] ,json)
  (pure:m ?:(?=([~ %n *] cj) (fall (rush p.u.cj dem) 0) 0))
++  receive-command
  |=  [who=@p cmd=command:rules ms=@ud route=(unit delivery)]
  =/  m  (fiber:fiber:nexus ,~)
  :: Immediate rules need no clock or cadence-file read. The sole writer loads
  :: cadence on startup and after configuration, so reload remains authoritative.
  ?:  |(=(0 ms) =('sync' op.cmd))
    (resolve-command who [cmd ~2000.1.1 ~2000.1.1 0 1] route)
  ;<  now=@da  bind:m  get-time:io
  ;<  q=turns  bind:m  (read-turns 0)
  ?:  (~(has by q) who)  (pure:m ~)
  ?:  (gte ~(wyt by q) 8)  (pure:m ~)
  =/  due=@da  (next-boundary now ms)
  (over:io [%| 0 %& / %turns] [[/ %noun] (~(put by q) who [cmd now due ms +(~(wyt by q))])])
++  resolve-command
  |=  [who=@p t=scheduled route=(unit delivery)]
  =/  m  (fiber:fiber:nexus ,~)
  ;<  start=@da  bind:m
    ?:  =(0 ms.t)  (pure:(fiber:fiber:nexus ,@da) arrived.t)
    get-time:io
  ;<  s=state  bind:m  (get-state-as:io ,state)
  =/  pair  (resolve:rules world.s who cmd.t)
  ;<  ~  bind:m  (save s(world next.pair))
  =/  timing=json
    ?:  &(!measure-wire =(0 ms.t))  [%o ~]
    %-  pairs:enjs:format
    :~  ['windowMs' (numb:enjs:format ms.t)]
        ['windowVersion' n+'2']
        ['turn' (numb:enjs:format ?:(=(0 ms.t) 0 (div (millis (sub due.t ~1970.1.1)) ms.t)))]
        ['waitMs' (numb:enjs:format (millis (sub start arrived.t)))]
        ['lateMs' (numb:enjs:format (millis (sub (max start due.t) due.t)))]
        ['serviceMs' ~]
        ['queueDepth' (numb:enjs:format depth.t)]
    ==
  :: Force-create/replace is one operation; put first peeks for existence.
  ?~  route
    (over:io [%| 0 %& /replies (scot %p who)] [[/ %noun] [who cmd.t res.pair timing ~]])
  (over:fastio (delivery-wire who u.route) [%| 0 %& /replies (scot %p who)] [[/ %noun] [who cmd.t res.pair timing route]])
++  flush
  |=  now=@da
  =/  m  (fiber:fiber:nexus ,~)
  ;<  q=turns  bind:m  (read-turns 0)
  =/  todo=(list [who=@p t=scheduled])
    (sort ~(tap by q) |=([a=[@p scheduled] b=[@p scheduled]] (lth -.a -.b)))
  |-
  ?~  todo  (over:io [%| 0 %& / %turns] [[/ %noun] q])
  ?:  (gth due.t.i.todo now)  $(todo t.todo)
  ;<  ~  bind:m  (resolve-command who.i.todo t.i.todo ~)
  $(q (~(del by q) who.i.todo), todo t.todo)
++  clock
  =/  m  (fiber:fiber:nexus ,~)
  ;<  *  bind:m  (keep:io /turns [%| 0 %& / %turns] ~)
  |-
  ;<  q=turns  bind:m  (read-turns 0)
  =/  ordered=(list scheduled)  (sort ~(val by q) |=([a=scheduled b=scheduled] (lth due.a due.b)))
  ?~  ordered
    ;<  ~  bind:m  clock-news
    $
  =/  due=@da  due.i.ordered
  ;<  now=@da  bind:m  get-time:io
  ;<  ~  bind:m  ?:((gte now due) (pure:m ~) (wait:io due))
  ;<  now=@da  bind:m  get-time:io
  ;<  ~  bind:m  (poke:io [%| 0 %& / %'state.noun'] [[/ %noun] `message`[%tick now]])
  ;<  ~  bind:m  clock-news
  $
++  clock-news
  =/  m  (fiber:fiber:nexus ,~)
  ;<  *  bind:m  (quiet-news /turns)
  (pure:m ~)
++  quiet-news
  |=  wire=wire
  =/  m  (fiber:fiber:nexus ,wave:nexus)
  |-
  ;<  ev=intake:fiber:nexus  bind:m
    |=  input:fiber:nexus
    :+  ~  q.state
    ?+  in  [%skip ~]
        ~  [%wait ~]
        [~ %news * *]
      ?.  =(wire wire.u.in)  [%skip ~]
      [%done u.in]
        [~ %pack * *]  [%done u.in]
        [~ %peek * *]  [%done u.in]
        [~ %poke * *]
      ?.  |(=([/ %timer-wake] p.sage.u.in) =([/ %sig] p.sage.u.in) =([/ %time] p.sage.u.in) =([/ %entropy] p.sage.u.in) =([/ %ship] p.sage.u.in))  [%skip ~]
      [%done u.in]
    ==
  ?:  ?=(%news -.ev)  (pure:m wave.ev)
  :: ONLY used while idle: all calls completed or were explicitly timed out.
  :: A late completion from an abandoned call cannot complete a new command.
  :: Retired traffic is logged without payloads, not counted as game acceptance.
  ~&  [%dungeons-retired-intake -.ev]
  $
++  relay
  =/  m  (fiber:fiber:nexus ,~)
  ;<  generation=@uvJ  bind:m  get-entropy:io
  ;<  *  bind:m  (keep:io /state [%| 0 %& / %'state.noun'] ~)
  =/  serial=@ud  0
  =/  routes=(map @p endpoint)  ~
  |-
  ;<  s=state  bind:m  (read-state 0)
  ?~  pending.home.s
    ;<  *  bind:m  (quiet-news /state)
    $
  =/  cmd=command:rules  u.pending.home.s
  :: Session-scoped local route cache; reload resolves again and creates a new
  :: nonce. Admission/sync and any rejected delivery renew the validated route.
  ;<  target=(unit endpoint)  bind:m  (reply-route host.home.s cmd routes)
  ?~  target
    ;<  ~  bind:m  (sleep:io ~s1)
    $(routes (~(del by routes) host.home.s))
  =/  outgoing=delivery  [[%& %& at.u.target inbox.u.target] generation serial]
  :: Keep exactly one reliable send outstanding. An application timeout never
  :: manufactures another send while Ames is still retrying the first one.
  ;<  err=(unit tang)  bind:m
    (poke:fastio (delivery-wire host.home.s outgoing) dest.outgoing [[/ %noun] `message`[%command %1 cmd]])
  ?~  err
    ;<  ~  bind:m  (poke:io [%| 0 %& / %'state.noun'] [[/ %noun] `message`[%ack cmd]])
    ;<  *  bind:m  ((with-timeout:io ,~) /retry ~s5 await-home)
    =/  held=(map @p endpoint)  ?:(=(8 ~(wyt by routes)) ~ routes)
    $(serial +(serial), routes (~(put by held) host.home.s u.target))
  ;<  ~  bind:m  (sleep:io ~s1)
  $(serial +(serial), routes (~(del by routes) host.home.s))
++  await-home
  =/  m  (fiber:fiber:nexus ,~)
  |-
  ;<  s=state  bind:m  (read-state 0)
  ?~  pending.home.s  (pure:m ~)
  ;<  *  bind:m  (quiet-news /state)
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
:: Application HTTP dispatcher using the pinned framework's ordinary request
:: and cancellation messages. Cache stable identity once, and retain the same
:: kernel-only origin check before constructing private request fibers.
++  dispatch
  =/  m  (fiber:fiber:nexus ,~)
  ;<  our=@p  bind:m  get-our:io
  ;<  generation=@uvJ  bind:m  get-entropy:io
  =/  serial=@ud  0
  |-
  ;<  [from=from:fiber:nexus sage=sage:tarball]  bind:m  take-poke-from:io
  ?+  name.p.sage  $
      %handle-http-request
    ?.  =(*from:fiber:nexus from)  $
    =/  [eyre-id=@ta src=@p req=inbound-request:eyre]
      !<([@ta @p inbound-request:eyre] q.sage)
    =/  wire=wire  /game-http/[(scot %uv generation)]/[(scot %ud serial)]
    ;<  ~  bind:m
      (over:fastio wire [%| 0 %& /requests eyre-id] [[/ %noun] [our src req]])
    $(serial +(serial))
      %handle-http-cancel
    ?.  =(*from:fiber:nexus from)  $
    =/  eyre-id=@ta  !<(@ta q.sage)
    ;<  ~  bind:m  (cull:io [%| 0 %& /requests eyre-id])
    $
      %eyre-action
    ?.  =(0 p.from)  $
    ;<  ~  bind:m  (send-dart:io %node / server-road:io %poke [p.sage q.q.sage])
    $
  ==
++  serve
  |=  id=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ;<  [our=@p src=@p req=inbound-request:eyre]  bind:m
    (get-state-as:io ,[@p @p inbound-request:eyre])
  ?.  authenticated.req  (reply:web:nw id 401 'Log into your home ship first')
  ?.  =(src our)  (reply:web:nw id 403 'Owner only')
  =/  [site=path args=quay:eyre]  (parse-url:http-utils url.request.req)
  =/  suffix=path  (slag 2 site)
  ?:  |(=(/network suffix) =(~[%'network.html'] suffix))
    (serve-static:web:nw id ~[%'network.html'])
  ?:  =(/play suffix)
    (serve-static:web:nw id ~[%'play.html'])
  ?:  ?=([%hybrid *] suffix)
    (serve:hybrid id our req t.suffix)
  ?:  =(/hybrid-control-test suffix)
    (send-json:web:nw id (numb:enjs:format tests:hybrid))
  ?:  =(/hybrid-state-test suffix)
    (send-json:web:nw id (numb:enjs:format (migration-tests:hybrid ~)))
  ?:  =(/hybrid-test suffix)
    (send-json:web:nw id (numb:enjs:format (tests:live-rules ~)))
  ?:  =(/test suffix)
    (send-json:web:nw id (numb:enjs:format (run:tests ~)))
  ?:  =(/test-observer suffix)
    (send-json:web:nw id (numb:enjs:format (observer-tests ~)))
  ?:  =(/test-cadence suffix)
    (send-json:web:nw id (numb:enjs:format (cadence-tests ~)))
  ?:  =(/test-state suffix)
    (send-json:web:nw id (numb:enjs:format (migration-tests ~)))
  ?:  =(/cadence suffix)
    ;<  *  bind:m  (keep:io /cadence [%| 1 %& / %'cadence.json'] ~)
    ;<  ~  bind:m
      ?.  =(%'POST' method.request.req)  (pure:m ~)
      =/  j=(unit json)  (post-json:nw req)
      ?~  j  (pure:m ~)
      =/  ms=@ud  (jnum:nw u.j 'windowMs' 99)
      ;<  ~  bind:m  (poke:io [%| 1 %& / %'state.noun'] [[/ %noun] `message`[%configure ms]])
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
    ;<  private=(unit view:nexus)  bind:m  (peek-soft:io [%& %& p.u.root %'state.noun'] ~)
    ;<  write=(unit tang)  bind:m  (poke-soft:io [%& %& p.u.root %turns] [[/ %noun] 42])
    (send-json:web:nw id (pairs:enjs:format ~[['publicReadable' b+?=([~ %file *] public)] ['privateReadable' b+?=([~ %file *] private)] ['privateWritable' b+?=(~ write)]]))
  ?:  ?=([%peer-inbox-negative @ ~] suffix)
    =/  who=(unit @p)  (slaw %p i.t.suffix)
    ?~  who  (reply:web:nw id 400 'Invalid peer')
    ;<  root=(unit lane:tarball)  bind:m  (resolve-link-on:io u.who 'dungeons')
    ?.  ?=([~ %| *] root)  (reply:web:nw id 404 'No peer alias')
    ;<  malformed=(unit tang)  bind:m  (poke-soft:io [%& %& p.u.root %'state.noun'] [[/ %noun] 42])
    ;<  configure=(unit tang)  bind:m  (poke-soft:io [%& %& p.u.root %'state.noun'] [[/ %noun] `message`[%configure 2.000]])
    ;<  forged=(unit tang)  bind:m  (poke-soft:io [%& %& p.u.root %'state.noun'] [[/ %noun] [[0 [/ %'main.sig']] `message`[%configure 2.000]]])
    ;<  submit=(unit tang)  bind:m  (poke-soft:io [%& %& p.u.root %'state.noun'] [[/ %noun] `message`[%submit our [1 1 0 'admit' ''] %forged]])
    (send-json:web:nw id (pairs:enjs:format ~[['malformedTransportAck' b+?=(~ malformed)] ['configureTransportAck' b+?=(~ configure)] ['forgedEnvelopeTransportAck' b+?=(~ forged)] ['submitTransportAck' b+?=(~ submit)]]))
  ?:  =(/publish suffix)
    ?.  =(%'POST' method.request.req)  (reply:web:nw id 405 'POST required')
    ;<  ~  bind:m  (poke:io [%| 1 %& / %'publisher.sig'] [[/ %noun] ~])
    (reply:web:nw id 200 'Publication requested; verify with a second ship')
  ?:  ?=([%peer-assets @ ~] suffix)
    =/  who=(unit @p)  (slaw %p i.t.suffix)
    ?~  who  (reply:web:nw id 400 'Invalid peer')
    ;<  root=(unit lane:tarball)  bind:m  (resolve-link-on:io u.who 'dungeons')
    ?.  ?=([~ %| *] root)  (reply:web:nw id 404 'No peer alias')
    :: Negative capability probe only; file bodies must remain inaccessible.
    ;<  source=(unit view:nexus)  bind:m  (peek-soft:io [%& %& (snoc p.u.root %sources) %'tiny.png'] ~)
    ;<  cached=(unit view:nexus)  bind:m  (peek-soft:io [%& %& (snoc p.u.root %cache) (key:art our 'tiny')] ~)
    (send-json:web:nw id (pairs:enjs:format ~[['sourceReadable' b+?=([~ %file *] source)] ['cacheReadable' b+?=([~ %file *] cached)]]))
  ?:  =(/assets suffix)
    ;<  v=view:nexus  bind:m  (peek:io [%| 1 %& / %'assets.noun'] ~)
    ?>  ?=(%file -.v)
    (send-json:web:nw id (metrics:art ;;(control:art (sang-noun:tarball sang.v))))
  ?:  ?=([%asset @ @ *] suffix)
    ?.  |(?=(~ t.t.t.suffix) ?=([@ ~] t.t.t.suffix))
      (reply:web:nw id 400 'Invalid asset path')
    =/  who=(unit @p)  (slaw %p i.t.suffix)
    ?~  who  (reply:web:nw id 400 'Invalid publisher')
    ?:  =(u.who our)  (reply:web:nw id 400 'Use another ship')
    =/  expected  (spec:art i.t.t.suffix)
    ?~  expected  (reply:web:nw id 400 'Unknown pack')
    ?.  ?~(t.t.t.suffix %.y =(i.t.t.t.suffix (rear path.u.expected)))
      (reply:web:nw id 400 'Asset revision does not match the manifest')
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
      ?.  |(=('admit' op.u.cmd) =('sync' op.u.cmd))
        (pure:(fiber:fiber:nexus ,(unit ?)) `%.y)
      ((with-timeout:io ,?) /protocol ~s5 (verify-admission u.who op.u.cmd))
    ?.  =(`%.y compatible)  (reply:web:nw id 409 'Peer protocol unavailable or incompatible; no intent submitted')
    ;<  ~  bind:m  (poke:io [%| 1 %& / %'state.noun'] [[/ %noun] `message`[%submit u.who u.cmd id]])
    ;<  receipt=sage:tarball  bind:m  take-poke:io
    ?.  =([[/ %noun] %.y] [p.receipt q.q.receipt])  (reply:web:nw id 409 'Writer declined: another command or world is active')
    ;<  done=(unit state)  bind:m
      ((with-timeout:io ,state) /response ~s20 await-result)
    ?~  done
      ;<  ~  bind:m  (poke:io [%| 1 %& / %'state.noun'] [[/ %noun] `message`[%unwait id]])
      (reply:web:nw id 202 'Pending; reconnect using /state')
    (send-state id u.done 0)
  (serve-static:web:nw id suffix)
++  send-state
  |=  [id=@ta s=state reads=@ud]
  =/  m  (fiber:fiber:nexus ,~)
  =/  j=json  (state-json s)
  ?>  ?=(%o -.j)
  =.  p.j  (~(put by p.j) 'timing' metrics.s)
  =.  p.j  (~(put by p.j) 'homeStateReads' (numb:enjs:format reads))
  (send-json:web:nw id j)
++  await-result
  =/  m  (fiber:fiber:nexus ,state)
  ;<  receipt=sage:tarball  bind:m  take-poke:io
  ?>  =([/ %noun] p.receipt)
  (pure:m ;;(state q.q.receipt))
++  await-cadence
  |=  ms=@ud
  =/  m  (fiber:fiber:nexus ,~)
  |-
  ;<  j=(unit json)  bind:m  (peek-as:io [%| 1 %& / %'cadence.json'] ,json)
  ?:  =(`(numb:enjs:format ms) j)  (pure:m ~)
  ;<  *  bind:m  (take-news:io /cadence)
  $
--
