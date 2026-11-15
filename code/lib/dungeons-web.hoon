:: Small owner HTTP adapter. Peer game transport does not use HTTP.
|%
++  jget
  |=  [j=json key=@t]
  ^-  @t
  ?.  ?=([%o *] j)  ''
  =/  val  (~(get by p.j) key)
  ?~  val  ''
  ?.  ?=(%s -.u.val)  ''
  p.u.val
++  jnum
  |=  [j=json key=@t default=@ud]
  ^-  @ud
  ?.  ?=([%o *] j)  default
  =/  val  (~(get by p.j) key)
  ?.  ?=([~ %n *] val)  default
  (fall (rush p.u.val dem) default)
++  post-json
  |=  req=inbound-request:eyre
  ^-  (unit json)
  ?.  =(%'POST' method.request.req)  ~
  ?~  body.request.req  ~
  ?:  (gth p.u.body.request.req 2.048)  ~
  (de:json:html q.u.body.request.req)
++  web
  |%
  ++  reply
    |=  [id=@ta status=@ud text=@t]
    (send-simple:http-res:io id [[status ~] `(as-octs:mimes:html text)])
  ++  send-json
    |=  [id=@ta j=json]
    =/  bytes=octs  (as-octs:mimes:html (en:json:html j))
    (send-simple:http-res:io id [[200 ~[['content-type' 'application/json'] ['cache-control' 'no-store']]] `bytes])
  ++  serve-static
    |=  [id=@ta suffix=path]
    =/  m  (fiber:fiber:nexus ,~)
    =/  name=@ta  ?~(suffix %'index.html' ?:(=('' i.suffix) %'index.html' i.suffix))
    ?.  |(=(%'index.html' name) =(%'app.js' name) =(%'core.mjs' name) =(%'network.html' name) =(%'play.html' name) =(%'play-sw.js' name) =(%'play.webmanifest' name))  (reply id 404 'Not found')
    ;<  v=view:nexus  bind:m  (peek:io [%| 1 %& / name] ~)
    ?.  ?=(%file -.v)  (reply id 404 'Not found')
    (send-simple:http-res:io id (mime-response:http-utils !<(mime (need-vase:tarball sang.v))))
  --
--
