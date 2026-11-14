:: Eyre is a LOCAL delivery cache only. This library performs no acquisition.
|%
+$  entries  (map @ta @t)
++  read
  =/  m  (fiber:fiber:nexus ,entries)
  ;<  v=(unit entries)  bind:m  (peek-as:io [%| 0 %& / %'http-cache.noun'] ,entries)
  (pure:m (fall v ~))
++  write
  |=  value=entries
  (over:io [%| 0 %& / %'http-cache.noun'] [[/ %noun] value])
++  remove
  |=  k=@ta
  =/  m  (fiber:fiber:nexus ,~)
  ;<  all=entries  bind:m  read
  =/  old  (~(get by all) k)
  ?~  old  (pure:m ~)
  ;<  ~  bind:m  (gall-poke-our:io %hood [%helm-pass [%e %set-response u.old ~]])
  (write (~(del by all) k))
++  clear
  =/  m  (fiber:fiber:nexus ,~)
  ;<  all=entries  bind:m  read
  =/  todo=(list @ta)  ~(tap in ~(key by all))
  |-
  ?~  todo  (pure:m ~)
  ;<  ~  bind:m  (remove i.todo)
  $(todo t.todo)
++  install
  |=  [k=@ta url=@t data=mime]
  =/  m  (fiber:fiber:nexus ,~)
  ;<  all=entries  bind:m  read
  ?:  =(`url (~(get by all) k))  (pure:m ~)
  ?>  |((~(has by all) k) (lth ~(wyt by all) 4))
  ;<  ~  bind:m  (remove k)
  ;<  all=entries  bind:m  read
  :: Save invalidation intent first: reload clears entries even after a lost ack.
  ;<  ~  bind:m  (write (~(put by all) k url))
  =/  response=simple-payload:http
    :_  `q.data
    [200 ~[['content-type' 'image/png'] ['cache-control' 'private, max-age=31536000, immutable'] ['x-dungeons-delivery' 'eyre-response-cache']]]
  (gall-poke-our:io %hood [%helm-pass [%e %set-response url `[%.y %payload response]]])
--
