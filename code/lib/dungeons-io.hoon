:: Application-owned wire scope. These are existing Grubbery fiber primitives;
:: the framework and its ordinary convenience operations are unchanged.
:: Caller MUST use a fresh run nonce and never reuse a sequence on that run.
|%
++  poke
  |=  [wire=wire dest=road:tarball body=bask:tarball]
  =/  m  (fiber:fiber:nexus ,(unit tang))
  ;<  ~  bind:m  (send-dart:io %node wire dest %poke body)
  |=  input:fiber:nexus
  :+  ~  q.state
  ?+  in  [%skip ~]
      ~  [%wait ~]
      [~ %veto *]
    [%done `(veto-error:io dart.u.in)]
      [~ %pack * *]
    ?.  =(wire wire.u.in)  [%skip ~]
    [%done err.u.in]
  ==
:: Caller scope has the same freshness requirement as +poke. The sole writer
:: never abandons this make before its matching completion; reload uses a new
:: writer generation. Framework namespace/permission checks are unchanged.
++  over
  |=  [wire=wire dest=road:tarball body=bask:tarball]
  =/  m  (fiber:fiber:nexus ,~)
  ;<  ~  bind:m  (send-dart:io %node wire dest %make %.y %.n |+[body ~])
  (take-made:io wire)
--
