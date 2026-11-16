:: Pure exploration rules. No transport, clock, image, or runtime dependencies.
|%
+$  command  [epoch=@ud seq=@ud expected=@ud op=@t dir=@t]
+$  position  [zone=@t x=@ud y=@ud]
+$  result
  [epoch=@ud seq=@ud accepted=? reason=@t revision=@ud world=@ud pos=position active=?]
+$  session
  [epoch=@ud seq=@ud revision=@ud pos=position active=? last=(unit [cmd=command res=result])]
+$  world  [revision=@ud sessions=(map @p session)]
++  initial  `session`[0 0 0 ['outdoor' 1 1] %.n ~]
++  blocked
  |=  p=position
  ^-  ?
  ?:  =('outdoor' zone.p)
    ?|  =(0 x.p)
        =(0 y.p)
        (gte x.p 11)
        (gte y.p 9)
        &((gte x.p 5) (lte x.p 7) =(4 y.p))
        &((gte x.p 4) (lte x.p 6) =(2 y.p))
    ==
  ?|  =(0 x.p)
      =(0 y.p)
      (gte x.p 7)
      (gte y.p 7)
      &((gte x.p 3) (lte x.p 4) =(3 y.p))
  ==
++  transition
  |=  [s=session cmd=command]
  ^-  [reason=@t next=session]
  ?:  =('admit' op.cmd)
    ?:  active.s  ['already-active' s]
    ['accepted' s(epoch epoch.cmd, active %.y, pos ['outdoor' 1 1])]
  ?.  active.s  ['not-admitted' s]
  ?:  =('return' op.cmd)
    ['accepted' s(active %.n, pos ['outdoor' 1 1])]
  ?:  =('enter' op.cmd)
    ?:  =(['outdoor' 8 3] pos.s)
      ['accepted' s(pos ['dungeon' 1 1])]
    ?:  =(['outdoor' 5 3] pos.s)
      ['accepted' s(pos ['keep' 1 1])]
    ['no-entrance' s]
  ?:  =('exit' op.cmd)
    ?.  &(!=('outdoor' zone.pos.s) =(1 x.pos.s) =(1 y.pos.s))
      ['no-exit' s]
    ['accepted' s(pos ['outdoor' ?:(=('keep' zone.pos.s) 5 8) 3])]
  ?.  =('move' op.cmd)  ['unknown-intent' s]
  =/  p=position  pos.s
  =/  candidate=(unit position)
    ?+  dir.cmd  ~
      %north  ?:(=(0 y.p) ~ `p(y (dec y.p)))
      %south  `p(y +(y.p))
      %east   `p(x +(x.p))
      %west   ?:(=(0 x.p) ~ `p(x (dec x.p)))
    ==
  ?~  candidate  ['invalid-direction' s]
  ?:  (blocked u.candidate)  ['collision' s]
  ['accepted' s(pos u.candidate)]
++  resolve
  |=  [w=world who=@p cmd=command]
  ^-  [next=world res=result]
  =/  s=session  (~(gut by sessions.w) who initial)
  =/  no
    |=  reason=@t
    ^-  [world result]
    [w [epoch.s seq.s %.n reason revision.s revision.w pos.s active.s]]
  ?:  |((gte epoch.cmd 4.294.967.295) (gte seq.cmd 4.294.967.295) (gte expected.cmd 4.294.967.295) (gth (met 3 op.cmd) 16) (gth (met 3 dir.cmd) 16))
    (no 'invalid-envelope')
  ?:  ?&(!=(op.cmd 'admit') !=(op.cmd 'sync') !(~(has by sessions.w) who))
    (no 'not-admitted')
  ?:  ?&(=('admit' op.cmd) !(~(has by sessions.w) who) (gte ~(wyt by sessions.w) 8))
    (no 'world-full')
  ?:  =('sync' op.cmd)
    [w [epoch.s seq.s %.y 'snapshot' revision.s revision.w pos.s active.s]]
  ?:  ?&(?=(^ last.s) =(cmd cmd.u.last.s))
    [w res.u.last.s]
  ?:  &(=(epoch.cmd epoch.s) =(seq.cmd seq.s))  (no 'id-conflict')
  =/  admitting=?  =('admit' op.cmd)
  ?:  &(admitting !&(=(epoch.cmd +(epoch.s)) =(seq.cmd 1) !active.s))
    (no 'admission-epoch')
  ?:  &(!admitting !=(epoch.cmd epoch.s))  (no 'stale-epoch')
  ?:  &(!admitting !=(seq.cmd +(seq.s)))  (no 'sequence-gap-or-expired')
  =/  answer=[reason=@t next=session]
    ?:  !=(expected.cmd revision.s)  ['stale-revision' s]
    (transition s cmd)
  =/  ok=?  =('accepted' reason.answer)
  =/  next=session  next.answer(epoch epoch.cmd, seq seq.cmd, revision (add revision.s ?:(ok 1 0)))
  =/  rev=@ud  (add revision.w ?:(ok 1 0))
  =/  res=result  [epoch.next seq.next ok reason.answer revision.next rev pos.next active.next]
  =.  next  next(last `[cmd res])
  [[rev (~(put by sessions.w) who next)] res]
--
