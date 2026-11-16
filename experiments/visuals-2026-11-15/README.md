# Shared-client visual alignment, 0.7.4

Compared the live source and portable HTML in the original `feature/client-ux`
worktree with the shared renderer. The original worktree's uncommitted files
were left untouched. The degraded appearance came from a simplified untextured
grid courtyard, forced whole-map framing and a one-pixel-per-CSS-pixel canvas.
The underlying character atlas and environment models were already present.

The shared scene now reuses the original blended terrain material and mountain
palette, selected KayKit scenery and interior furnishings. Solid scenery was
checked against all walkable cell centers using the model vertex bounds. The
finite scene does not start the local prototype's large-world chunk stream.
Close framing, a map/overview toggle and destination buttons restore navigation
at a useful character scale on portrait phones.

Presentation-only movement buffers adjacent received steps along a polyline;
early turns retain their corner without jumping or crossing obstacles. Camera
translation and zoom ease independently. Sequence gaps, changed epochs, room
changes and re-admission reset the actor's displayed position. Name labels update
in the render pass. No rendering state feeds the simulator, checkpoint or replica.

Validation:

- `npm test`: all 16 test files pass, including the existing transport, replay,
  simulator, home-replica and recovery coverage. Eight focused presentation and
  rendering tests cover collision agreement, route/door validity, projection
  isolation, pixel bounds, animation, camera easing and scenery clearance.
- Python unittest discovery: 15 tests pass. `git diff --check` passes.
- Native browser preview inspected the original portable client and the revised
  outdoor, keep and dungeon scenes at desktop, 844×390 and 390×844 sizes.
- The portrait drawing buffer was 780×1688; landscape was 1688×780. Antialiasing
  was enabled. Twelve room switches settled at 22–23 geometries and eight textures,
  with no renderer errors or accumulating scene resources.
- In the actual shared HUD loaded on loopback with explicit synthetic state,
  accepted steps produced intermediate positions while authoritative state stayed
  byte-for-byte unchanged. All three labels followed the rendered actors within
  0.001 CSS pixels. Overview/follow, portrait drawer, 44 px close control, room
  transition and reduced-motion positioning passed.
- This browser uses SwiftShader software rendering. These checks establish
  rendering correctness, not a frame-rate guarantee on the user's phone. The
  existing live world was not driven through a scripted gameplay battery.

Reproduce isolated artwork inspection with `python3 dev/visual-server.py`, then
open the printed rendering-fixture URL. `/original` serves the original portable
HTML read-only. The fixture uses local, hash-verified copies of the same selected
character atlas and cannot contact a ship or change a saved game.

Deployment and storage results are recorded in `deployment.json`. The three
existing disposable ships receive the same generated 0.7.4 play client. The
dedicated ~bud simulator uses the unchanged diagnostic bundle and can keep its
lease throughout this presentation-only update. Framework source mounts remain
absent and the private storage watchdog remains enabled.
