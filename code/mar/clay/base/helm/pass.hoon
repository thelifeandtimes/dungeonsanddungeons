:: Only the existing local Hood -> Eyre cache operation is exposed to this app.
|_  act=[%e %set-response url=@t entry=(unit cache-entry:eyre)]
++  grab
  |%
  ++  noun
    |=  raw=*
    =/  a  ;;([%e %set-response url=@t entry=(unit cache-entry:eyre)] raw)
    ?>  =('/apps/dungeons/asset/' (crip (scag 21 (trip url.a))))
    ?>  ?~(entry.a %.y auth.u.entry.a)
    a
  --
++  grow
  |%
  ++  noun  act
  --
--
