:: Map-2 metre-scale movement and multi-cell door thresholds.
/<  grid  /lib/dungeons-grid.hoon
|%
+$  command  [epoch=@ud seq=@ud expected=@ud op=@t dir=@t]
+$  position  [zone=@t x=@ud y=@ud]
+$  result
  [epoch=@ud seq=@ud accepted=? reason=@t revision=@ud world=@ud pos=position active=?]
+$  session
  [epoch=@ud seq=@ud revision=@ud pos=position active=? last=(unit [cmd=command res=result])]
+$  world  [revision=@ud sessions=(map @p session)]
++  initial  `session`[0 0 0 ['outdoor' 4 4] %.n ~]
++  blocked
  |=  p=position
  ^-  ?
  (blocked:grid p)
++  threshold
  |=  [p=position x=@ud y=@ud]
  ^-  ?
  ?&  !(blocked p)
      (gte x.p (dec x))
      (lte x.p +(x))
      (gte y.p y)
      (lte y.p +(y))
  ==
++  transition
  |=  [s=session cmd=command]
  ^-  [reason=@t next=session]
  ?:  =('admit' op.cmd)
    ?:  active.s  ['already-active' s]
    ['accepted' s(epoch epoch.cmd, active %.y, pos ['outdoor' 4 4])]
  ?.  active.s  ['not-admitted' s]
  ?:  =('return' op.cmd)
    ['accepted' s(active %.n, pos ['outdoor' 4 4])]
  ?:  =('enter' op.cmd)
    ?:  &(=('outdoor' zone.pos.s) (threshold pos.s 25 10))
      ['accepted' s(pos ['dungeon' 4 4])]
    ?:  &(=('outdoor' zone.pos.s) (threshold pos.s 16 10))
      ['accepted' s(pos ['keep' 4 4])]
    ['no-entrance' s]
  ?:  =('exit' op.cmd)
    ?.  &(!=('outdoor' zone.pos.s) (threshold pos.s 4 4))
      ['no-exit' s]
    ['accepted' s(pos ['outdoor' ?:(=('keep' zone.pos.s) 16 25) 10])]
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
--
