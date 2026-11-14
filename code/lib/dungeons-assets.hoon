/<  packs  /lib/dungeons-packs.hoon
/<  web  /lib/dungeons-web.hoon
:: All foreign sprite payloads enter through keen below. No remote peek or Iris.
|%
+$  control
  [active=(set @ta) cached=(list @ta) reads=@ud hits=@ud failures=@ud cancels=@ud high=@ud trace=(list json)]
+$  action
  $%  [%fetch who=@p pack=@t request=@ta]
      [%done key=@ta status=@t trace=json]
      [%cancel key=@ta]
  ==
++  key
  |=  [who=@p pack=@t]
  ^-  @ta
  (crip "{(scow %p who)}-{(trip pack)}")
++  spec
  |=  pack=@t
  ^-  (unit spec:packs)
  =/  normal  (lookup:packs pack)
  ?^  normal  normal
  ?.  (~(has in (sy ~['missing' 'wrong-mark' 'wrong-digest' 'malformed' 'oversized' 'extra-bytes'])) pack)  ~
  =/  tiny  (need (lookup:packs 'tiny'))
  `tiny(path /g/x/1/grubbery//1/dungeons/test/[pack])
++  status
  |=  [k=@ta value=@t]
  (put:io [%| 0 %& /asset-status k] [[/ %json] `json`s+value])
++  manager
  =/  m  (fiber:fiber:nexus ,~)
  |-
  ;<  c=control  bind:m  (get-state-as:io ,control)
  ;<  [from=from:fiber:nexus sage=sage:tarball]  bind:m  take-poke-from:io
  ?.  =(0 p.from)  $
  ?.  =([/ %noun] p.sage)  $
  =/  a=(unit action)  (mole |.(;;(action q.q.sage)))
  ?~  a  $
  ;<  ~  bind:m
    ?-  -.u.a
      %fetch
        ;<  ~  bind:m  (enqueue who.u.a pack.u.a c)
        (poke:io [%| 0 %& /requests request.u.a] [[/ %noun] %started])
      %cancel
        ?.  (~(has in active.c) key.u.a)  (pure:m ~)
        ;<  ~  bind:m  (replace:io c(cancels +(cancels.c)))
        (poke:io [%| 0 %& /fetch key.u.a] [[/ %noun] %cancel])
      %done
        =/  log=(list json)  [trace.u.a trace.c]
        =/  ok=?  =('ready' status.u.a)
        =/  cache=(list @ta)  ?:(ok [key.u.a (skim cached.c |=(k=@ta !=(k key.u.a)))] cached.c)
        ;<  ~  bind:m
          ?:  (lte (lent cache) 4)  (pure:m ~)
          ;<  ~  bind:m  (cull:io [%| 0 %& /cache (rear cache)])
          (status (rear cache) 'evicted')
        ;<  ~  bind:m
          (replace:io c(active (~(del in active.c) key.u.a), cached (scag 4 cache), failures (add failures.c ?:(ok 0 1)), trace (scag 32 log)))
        (status key.u.a status.u.a)
    ==
  $
++  enqueue
  |=  [who=@p pack=@t c=control]
  =/  m  (fiber:fiber:nexus ,~)
  ?~  (spec pack)  (pure:m ~)
  =/  k=@ta  (key who pack)
  ;<  exists=?  bind:m  (peek-exists:io [%| 0 %& /cache k])
  ?:  exists
    ;<  ~  bind:m  (replace:io c(hits +(hits.c)))
    (status k 'ready')
  ?:  (~(has in active.c) k)  (pure:m ~)
  ?:  (gte ~(wyt in active.c) 2)  (status k 'busy')
  ;<  ~  bind:m  (status k 'loading')
  ;<  ~  bind:m
    (replace:io c(active (~(put in active.c) k), reads +(reads.c), high (max high.c +(~(wyt in active.c)))))
  (make:io [%| 0 %& /fetch k] |+[[[/ %noun] [who pack]] ~])
++  cancelable
  |*  a=mold
  =/  m  (fiber:fiber:nexus ,(unit a))
  |=  task=form:m
  ^-  form:m
  |=  input:fiber:nexus
  ?:  ?&(?=([~ %poke * *] in) =([/ %noun] p.sage.u.in) =(%cancel q.q.sage.u.in))
    [~ q.state %done ~]
  =/  out=output:m  (task +<)
  ?:  ?=(%cont -.next.out)
    [darts.out state.out %cont ..$(task self.next.out)]
  out
++  fetch
  |=  k=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ;<  [who=@p pack=@t]  bind:m  (get-state-as:io ,[@p @t])
  =/  expected=spec:packs  (need (spec pack))
  ;<  start=@da  bind:m  get-time:io
  ;<  answer=(unit (unit page))  bind:m
    ((cancelable ,(unit page)) ((with-timeout:io ,(unit page)) /asset ~s30 (keen:io who path.expected)))
  ;<  ~  bind:m  (yawn:io who path.expected)
  ;<  end=@da  bind:m  get-time:io
  =/  body=(unit mime)
    ?~  answer  ~
    ?~  u.answer  ~
    ?.  =(%mime p.u.u.answer)  ~
    (mole |.(;;(mime q.u.u.answer)))
  =/  valid=?
    ?~  body  %.n
    ?&  =(/image/png p.u.body)
        =(size.expected p.q.u.body)
        (lte p.q.u.body 1.048.576)
        (lte (met 3 q.q.u.body) p.q.u.body)
        =(digest.expected (shay p.q.u.body q.q.u.body))
    ==
  =/  outcome=@t  ?:(valid 'ready' ?~(answer 'canceled-or-timeout' 'invalid-payload'))
  ;<  ~  bind:m
    ?.  valid  (pure:m ~)
    (put:io [%| 1 %& /cache k] [[/ %mime] (need body)])
  =/  trace=json
    %-  pairs:enjs:format
    :~  ['transport' s+'remote-scry']
        ['ship' s+(scot %p who)]
        ['path' s+(spat path.expected)]
        ['key' s+k]
        ['status' s+outcome]
        ['bytes' (numb:enjs:format ?~(body 0 p.q.u.body))]
        ['digest' s+?~(body '' ?:((gth p.q.u.body 1.048.576) '' (scot %ux (shay p.q.u.body q.q.u.body))))]
        ['elapsedMs' (numb:enjs:format (div (mul (sub end start) 1.000) ~s1))]
    ==
  (poke:io [%| 1 %& / %'assets.noun'] [[/ %noun] `action`[%done k outcome trace]])
++  publish
  =/  m  (fiber:fiber:nexus ,~)
  =/  todo=(list @t)  ~['tiny' '64k' '256k' '1m']
  |-
  ?~  todo  (pure:m ~)
  =/  expected=spec:packs  (need (lookup:packs i.todo))
  ;<  v=view:nexus  bind:m  (peek:io [%| 0 %& /sources (cat 3 i.todo '.png')] ~)
  ?.  ?=(%file -.v)  $(todo t.todo)
  =/  data=mime  !<(mime (need-vase:tarball sang.v))
  ?>  =(size.expected p.q.data)
  ?>  =(digest.expected (shay p.q.data q.q.data))
  ;<  ~  bind:m  (grow:io (slag 6 path.expected) [%mime data])
  ;<  ~  bind:m
    ?.  =('tiny' i.todo)  (pure:m ~)
    ;<  ~  bind:m  (grow:io /dungeons/test/wrong-mark [%noun data])
    ;<  ~  bind:m  (grow:io /dungeons/test/malformed [%mime 42])
    ;<  ~  bind:m  (grow:io /dungeons/test/wrong-digest [%mime [/image/png p.q.data 123]])
    ;<  ~  bind:m  (grow:io /dungeons/test/extra-bytes [%mime [/image/png p.q.data (add q.q.data (bex (mul 8 p.q.data)))]])
    (grow:io /dungeons/test/oversized [%mime [/image/png 1.048.577 0]])
  $(todo t.todo)
++  metrics
  |=  c=control
  ^-  json
  %-  pairs:enjs:format
  :~  ['remoteReads' (numb:enjs:format reads.c)]
      ['cacheHits' (numb:enjs:format hits.c)]
      ['failures' (numb:enjs:format failures.c)]
      ['cancellations' (numb:enjs:format cancels.c)]
      ['active' (numb:enjs:format ~(wyt in active.c))]
      ['maxActive' (numb:enjs:format high.c)]
      ['cached' (numb:enjs:format (lent cached.c))]
      ['payloadTransport' s+'remote-scry-only']
      ['trace' a+trace.c]
  ==
++  serve
  |=  [id=@ta who=@p pack=@t]
  =/  m  (fiber:fiber:nexus ,~)
  ?~  (spec pack)  (reply:web:web id 400 'Unknown pack')
  =/  k=@ta  (key who pack)
  ;<  *  bind:m  (keep:io /asset [%| 1 %& /asset-status k] ~)
  ;<  ~  bind:m  (poke:io [%| 1 %& / %'assets.noun'] [[/ %noun] `action`[%fetch who pack id]])
  ;<  *  bind:m  take-poke:io
  ;<  outcome=(unit @t)  bind:m
    ((with-timeout:io ,@t) /http-asset ~s35 (await-status k))
  ?.  =(`'ready' outcome)  (reply:web:web id 503 (fall outcome 'asset deadline'))
  ;<  v=view:nexus  bind:m  (peek:io [%| 1 %& /cache k] ~)
  ?.  ?=(%file -.v)  (reply:web:web id 503 'evicted; retry')
  =/  data=mime  !<(mime (need-vase:tarball sang.v))
  (send-simple:http-res:io id (mime-response:http-utils data))
++  await-status
  |=  k=@ta
  =/  m  (fiber:fiber:nexus ,@t)
  |-
  ;<  v=(unit json)  bind:m  (peek-as:io [%| 1 %& /asset-status k] ,json)
  ?:  ?&(?=([~ %s *] v) !=('loading' p.u.v))  (pure:m p.u.v)
  ;<  *  bind:m  (take-news:io /asset)
  $
--
