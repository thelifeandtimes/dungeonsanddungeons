/<  packs  /lib/dungeons-packs.hoon
/<  web  /lib/dungeons-web.hoon
/<  http-cache  /lib/dungeons-http-cache.hoon
:: All foreign sprite payloads enter through keen below. No remote peek or Iris.
|%
+$  control
  [active=(set @ta) cached=(list @ta) reads=@ud hits=@ud failures=@ud cancels=@ud high=@ud trace=(list json)]
+$  action
  $%  [%fetch who=@p pack=@t request=@ta]
      [%reading key=@ta]
      [%done key=@ta status=@t trace=json url=@t]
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
  ;<  ~  bind:m  clear:http-cache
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
      %reading
        ?.  (~(has in active.c) key.u.a)  (pure:m ~)
        (replace:io c(reads +(reads.c)))
      %cancel
        ?.  (~(has in active.c) key.u.a)  (pure:m ~)
        ;<  ~  bind:m  (replace:io c(cancels +(cancels.c)))
        (poke:io [%| 0 %& /fetch key.u.a] [[/ %noun] %cancel])
      %done
        =/  log=(list json)  [trace.u.a trace.c]
        =/  ok=?  =('ready' status.u.a)
        ;<  body=(unit mime)  bind:m
          ?.  ok  (pure:(fiber:fiber:nexus ,(unit mime)) ~)
          (peek-as:io [%| 0 %& /cache key.u.a] ,mime)
        =.  ok  ?~(body %.n (valid-cache u.body url.u.a))
        =/  cache=(list @ta)  ?:(ok [key.u.a (skim cached.c |=(k=@ta !=(k key.u.a)))] cached.c)
        ;<  ~  bind:m
          ?:  (lte (lent cache) 4)  (pure:m ~)
          ;<  ~  bind:m  (remove:http-cache (rear cache))
          ;<  ~  bind:m  (cull:io [%| 0 %& /cache (rear cache)])
          (status (rear cache) 'evicted')
        ;<  ~  bind:m
          (replace:io c(active (~(del in active.c) key.u.a), cached (scag 4 cache), failures (add failures.c ?:(ok 0 1)), trace (scag 32 log)))
        ;<  ~  bind:m
          ?.  ok  (pure:m ~)
          (install:http-cache key.u.a url.u.a (need body))
        (status key.u.a ?:(&(=('ready' status.u.a) !ok) 'cache-validation-failed' status.u.a))
    ==
  $
++  enqueue
  |=  [who=@p pack=@t c=control]
  =/  m  (fiber:fiber:nexus ,~)
  ?~  (spec pack)  (pure:m ~)
  =/  k=@ta  (key who pack)
  ;<  cached=(unit mime)  bind:m  (peek-as:io [%| 0 %& /cache k] ,mime)
  =/  valid=?  ?~(cached %.n (valid-cache u.cached (url who pack)))
  ?:  valid
    ;<  ~  bind:m  (replace:io c(hits +(hits.c), cached [k (skim cached.c |=(old=@ta !=(old k)))]))
    ;<  ~  bind:m  (install:http-cache k (url who pack) (need cached))
    (status k 'ready')
  ;<  ~  bind:m
    ?~  cached  (pure:m ~)
    ;<  ~  bind:m  (remove:http-cache k)
    (cull:io [%| 0 %& /cache k])
  ?:  (~(has in active.c) k)  (pure:m ~)
  ?:  (gte ~(wyt in active.c) 2)  (status k 'busy')
  ;<  ~  bind:m  (status k 'loading')
  ;<  ~  bind:m
    (replace:io c(active (~(put in active.c) k), high (max high.c +(~(wyt in active.c)))))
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
  ;<  owner=(unit control)  bind:m  (peek-as:io [%| 1 %& / %'assets.noun'] ,control)
  ?~  owner  (pure:m ~)
  :: Completed worker files must not refetch just because application code reloads.
  ?.  (~(has in active.u.owner) k)  (pure:m ~)
  ;<  ~  bind:m  (yawn:io who path.expected)
  ;<  ~  bind:m  (poke:io [%| 1 %& / %'assets.noun'] [[/ %noun] `action`[%reading k]])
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
  :: Hash a bounded body once, then use that result for validation and trace.
  =/  digest=(unit @ux)
    ?~  body  ~
    ?:  |((gth p.q.u.body 1.048.576) (gth (met 3 q.q.u.body) p.q.u.body))  ~
    `(shay p.q.u.body q.q.u.body)
  =/  valid=?
    ?~  body  %.n
    ?&  =(/image/png p.u.body)
        =(size.expected p.q.u.body)
        (lte p.q.u.body 1.048.576)
        (lte (met 3 q.q.u.body) p.q.u.body)
        =(`digest.expected digest)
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
        ['digest' s+?~(digest '' (scot %ux u.digest))]
        ['elapsedMs' (numb:enjs:format (div (mul (sub end start) 1.000) ~s1))]
    ==
  (poke:io [%| 1 %& / %'assets.noun'] [[/ %noun] `action`[%done k outcome trace (url who pack)]])
++  url
  |=  [who=@p pack=@t]
  ^-  @t
  =/  expected=spec:packs  (need (spec pack))
  (crip "/apps/dungeons/asset/{(scow %p who)}/{(trip pack)}/{(trip (rear path.expected))}")
++  valid-cache
  |=  [data=mime at=@t]
  ^-  ?
  =/  [site=path args=quay:eyre]  (parse-url:http-utils at)
  ?.  ?=([%apps %dungeons %asset @ @ @ ~] site)  %.n
  =/  expected=(unit spec:packs)  (spec (snag 4 ^-(path site)))
  ?~  expected  %.n
  ?&  =((rear path.u.expected) (snag 5 ^-(path site)))
      =(/image/png p.data)
      =(size.u.expected p.q.data)
      (lte p.q.data 1.048.576)
      (lte (met 3 q.q.data) p.q.data)
      =(digest.u.expected (shay p.q.data q.q.data))
  ==
++  publish
  =/  m  (fiber:fiber:nexus ,~)
  ;<  saved=(unit (map @t @ux))  bind:m  (peek-as:io [%| 0 %& / %'published.noun'] ,(map @t @ux))
  =/  published=(map @t @ux)  (fall saved ~)
  =/  todo=(list @t)  ~['tiny' '64k' '256k' '1m' 'hearth']
  |-
  ?~  todo  (pure:m ~)
  =/  expected=spec:packs  (need (lookup:packs i.todo))
  ?:  =(`digest.expected (~(get by published) i.todo))  $(todo t.todo)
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
  =.  published  (~(put by published) i.todo digest.expected)
  ;<  ~  bind:m  (over:io [%| 0 %& / %'published.noun'] [[/ %noun] published])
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
