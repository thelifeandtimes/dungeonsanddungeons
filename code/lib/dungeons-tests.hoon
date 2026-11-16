/<  rules  /lib/dungeons-rules.hoon
|%
++  run
  |=  ~
  ^-  @ud
  =/  w=world:rules  *world:rules
  =/  a  (resolve:rules w ~zod [1 1 0 'admit' ''])
  ?>  accepted.res.a
  ?>  =(['outdoor' 1 1] pos.res.a)
  =/  duplicate  (resolve:rules next.a ~zod [1 1 0 'admit' ''])
  ?>  =(a duplicate)
  =/  wall  (resolve:rules next.a ~zod [1 2 1 'move' 'north'])
  ?>  =('collision' reason.res.wall)
  ?>  =(1 revision.next.wall)
  =/  retry  (resolve:rules next.wall ~zod [1 2 1 'move' 'north'])
  ?>  =(wall retry)
  =/  conflict  (resolve:rules next.wall ~zod [1 2 1 'move' 'east'])
  ?>  =('id-conflict' reason.res.conflict)
  ?>  =(next.wall next.conflict)
  =/  move  (resolve:rules next.wall ~zod [1 3 1 'move' 'east'])
  ?>  accepted.res.move
  ?>  =(['outdoor' 2 1] pos.res.move)
  =/  expired  (resolve:rules next.move ~zod [1 1 0 'admit' ''])
  ?>  !accepted.res.expired
  ?>  =(next.move next.expired)
  =/  stale  (resolve:rules next.move ~zod [1 4 1 'move' 'east'])
  ?>  =('stale-revision' reason.res.stale)
  ?>  =(pos.res.move pos.res.stale)
  =/  epoch  (resolve:rules next.stale ~zod [0 5 2 'move' 'east'])
  ?>  =('stale-epoch' reason.res.epoch)
  =/  unauth  (resolve:rules next.stale ~nec [0 1 0 'move' 'east'])
  ?>  =('not-admitted' reason.res.unauth)
  =/  s=session:rules  (need (~(get by sessions.next.move) ~zod))
  =/  dungeon  (transition:rules s(pos ['outdoor' 8 3]) [1 4 2 'enter' ''])
  ?>  =(['dungeon' 1 1] pos.next.dungeon)
  =/  keep  (transition:rules s(pos ['outdoor' 5 3]) [1 4 2 'enter' ''])
  ?>  =(['keep' 1 1] pos.next.keep)
  =/  back  (transition:rules next.dungeon [1 5 3 'exit' ''])
  ?>  =(['outdoor' 8 3] pos.next.back)
  =/  grounds  (transition:rules s(pos ['outdoor' 2 3]) [1 4 2 'move' 'east'])
  ?>  =(['outdoor' 3 3] pos.next.grounds)
  =/  no-door  (transition:rules s [1 4 2 'enter' ''])
  ?>  =('no-entrance' reason.no-door)
  =/  bad-dir  (transition:rules s [1 4 2 'move' 'diagonal'])
  ?>  =('invalid-direction' reason.bad-dir)
  =/  home  (resolve:rules next.stale ~zod [1 5 2 'return' ''])
  ?>  !active.res.home
  ?>  accepted.res.home
  ?>  =(home (resolve:rules next.home ~zod [1 5 2 'return' '']))
  18
--
