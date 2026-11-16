# Client UX refinement: audit and plan

Started 2026-11-14 on `feature/client-ux` from `43d6c3e`. Primary target:
**landscape phone** (844 × 390 reference), then desktop keyboard/pointer, then
portrait. Gameplay rules, saves, ownership/provenance, durable intents, chunk
streaming and the explicit multiplayer stubs are out of scope for change.

## Audit of the baseline (highest friction first)

1. **The game is a scrolling document, not a game screen.** At 844 × 390 the
   world starts below a masthead and nav; vitals and the action bar are a full
   screen below it and the open panel two screens below (page height 2218 px).
   Opening any panel scrolls the world away. Unplayable in landscape.
2. **No interaction modes.** One click handler does everything: a ground click
   always walks (silently cancelling a prepared attack), selecting anything
   replaces the open panel, monsters and landmarks share one flow, and the
   only mode cue is a small "BUILDER" caption. Escape only stops walking.
3. **Weak world feedback.** Hover changes only the cursor. The selection ring
   is the same for a monster, a door and a tree. There is no destination marker,
   no reach/range indication, no "what will happen if I act" label, and drags on
   touch register as clicks.
4. **Builder places blind.** In place mode a ground click immediately commits a
   piece. No ghost, rotation preview, snapping cue, validity, cost, or keyboard
   shortcuts. Moving an object means typing X/Z. Validation runs only on demand.
5. **Combat state is hard to read.** Action buttons never show cost shortfalls,
   range, missing gear or cooldown progress; the target's windup is buried in a
   side panel; rejection reasons are transient toasts; pending / acknowledged /
   accepted / rejected / corrected outcomes are not distinguished on screen.
6. **Creation and inventory are long forms.** Creation is one tall form with
   dropdowns. Equipping shows no comparison; quantities are a bare number field.
7. **Accessibility.** 8–9 px text, 28–36 px touch targets, four tap-only arrow
   buttons, no focus management for panels, no Escape cascade, simulation
   controls mixed with everyday menus, `prefers-reduced-motion` ignored by the
   sprite animation setting.

## Plan (implementation order)

1. **Game shell.** Full-viewport world. HUD overlays: vitals/target frames top
   left, mode chip top centre, minimap/menu top right, analog stick bottom left,
   action bar + context action bottom right. Panels open as a docked drawer
   (right side in landscape/desktop, bottom sheet in portrait); the world
   resizes and stays live. Icon menu rail replaces the masthead/nav.
2. **Modes.** Explore, Inspect (target selected), Combat (hostile selected or
   recently fighting), Build (editor open: world clicks only edit, movement and
   actions hidden). A mode chip names the mode, target and how to cancel.
   Unified rule: *tap to select, tap the same target again (or E / context
   button) to act*. Escape cascade: dialog → ghost → selection → panel → walking.
   A ground tap during your own windup asks for a second tap before moving.
3. **World feedback.** Hover ring + label, kind-coloured selection ring, path
   destination marker, ability range preview, "in reach / N m away" context
   text, drag-vs-tap discrimination, keyboard target cycling (T).
4. **Builder.** Piece palette with costs and owned counts, ghost preview with
   snapped position, rotation (R), live validity colour and reason, tap-to-
   preview / tap-again-to-place on touch, explicit Move/Rotate/Remove for the
   selected piece, Ctrl+Z / Ctrl+Y, a draft status bar (changes, cost vs
   carried materials, validation) and a persistent "draft open" chip so drafts
   survive panel switches. Exact X/Z entry remains for keyboard users.
5. **Character and inventory.** One-screen creation with discipline cards and
   live preview; ratings and appearance behind disclosure. Equipment comparison
   deltas, quantity stepper (1 / half / all), clearer slot grid.
6. **Combat and consequence.** Target frame with HP and telegraphed windup bar,
   action bar cooldown/cost/range/gear states with reasons, outcome feed that
   distinguishes sending / acknowledged / pending / accepted / rejected /
   corrected, full-loot risk badge abroad, travel confirmation listing the
   cargo at risk, clearer death and recovery overlay.
7. **Accessibility.** ≥ 44 px touch targets, ≥ 11 px text, drawer focus
   management, OS reduced-motion respected, simulation controls moved under
   Settings → Simulation workbench.

Presentation-only state (drawer, hints, ghost, hover) never enters the saved
game; the engine remains the only authority for placement, combat and transfers.
The builder's validity preview mirrors the published-draft checks for feedback
only — `editor-publish` still validates.

## Outcome (implemented)

| Area | Decision |
|---|---|
| Layout | Full-viewport world. Left HUD column: mode chip (only when there is a mode to leave) → vitals → target frame → outcome feed. Secondary controls collapse into side tabs (see second pass). Bottom: analog stick (touch) and the action hub. Panels dock (landscape/desktop) or form a bottom sheet (portrait) and resize the world instead of covering it. |
| One interaction rule | Tap/click selects; the same target again, the context button, E or Space acts. Ground taps walk; drags and long presses never do. The player sprite is not a target. |
| Modes | `explore`, `inspect`, `combat` (hostile selected, recent combat, or own windup), `build`, `puzzle`, `down`. A coloured world frame and the mode chip show the mode; the chip's ✕ / Esc leaves it. Build mode hides actions and the stick and makes movement/action keys inert. |
| Cancellation | Escape: stop walking → drop ghost/move → clear selection → close panel. Closing a panel returns focus to its menu button. A ground tap during your own windup asks for a second tap, because walking cancels the action. |
| Feedback | Kind-coloured selection and hover rings (hostile red, friendly blue, resource green, object gold) drawn through occluders, a destination ring, a hovered ability's range ring, hover labels, reach text ("Within reach" / "12 m away · will walk there"). |
| Builder | Palette with costs/owned counts; snapped ghost tinted by validity with a reason; R rotates; mouse click places, touch taps preview then commit; Move/Rotate/Remove/Configure for the selected piece; Ctrl+Z / Ctrl+Y; live draft status with publish cost against carried materials; exact X/Z entry for keyboard users; blueprints behind a disclosure. |
| Character & items | Creation fits one screen: name, discipline cards, biome chips; appearance and ratings optional. Gear comparison deltas, displaced items and unmet requirements; quantity stepper (− / + / half / all); provenance summary line with full details on demand; drops confirmed. |
| Consequences | Outcome feed states: sending, acknowledged, pending (host unreachable), accepted, already applied, rejected (reason), corrected. Travel confirmation lists carried lots and worn items; abroad, a persistent full-loot badge. Death card explains the cache and that the vault is safe. |
| Accessibility | ≥ 44 px touch targets on the HUD and rail, ≥ 11 px text, focus management, OS reduced motion honored, simulation controls moved to Settings → Developer. |

## Second pass: fewer things on screen, a thumb wheel, installable

Requested after playing on a phone: too many HUD elements at once, a right-thumb
control that mirrors the stick, and full-screen home-screen play.

| Area | Decision |
|---|---|
| Collapsible trays | The menu rail collapses behind a ☰ tab on the right edge and slides out with labels; opening a panel docks the rail beside it, closing the panel collapses it (focus returns to the tab). Map, place name and zoom collapse behind a ◎ handle (open by default on desktop, closed on phones; remembered per device). Desktop keyboard help sits behind ?. The mode chip only appears when there is a mode to leave (combat, building, escape, defeated); selection is shown by the target frame. Phones show only two feed lines. |
| Action hub | One round button opposite the stick replaces the context button and the 4 × 2 action grid. Quick tap = the primary verb (open, enter, trade, gather, or the last attack used on a selected foe); with nothing to use, a tap opens the wheel. Its ring shows the hero's windup/recovery. |
| Action wheel | Hold (220 ms) or drag out from the hub. First ring: Items · Gather · Attack · Interact · Support, arranged in the quarter-circle the right thumb reaches. Reaching an intent locks it and fans its actions just beyond it (rotated to stay on screen and off neighbouring intents), so a straight drag from intent to action never crosses another intent; only landing on another intent or returning toward the hub changes intent. Release on an action to act, in the middle to cancel; a release on an intent or a still long-press pins the wheel for tapping. The top chip reads out the highlighted action, its cost/readiness and its target; ability leaves preview their range in the world. Attacks aim at the selected foe or the nearest visible one. The intent tree is derived in `presentation.mjs` (`intentTree`) and unit tested; every leaf is an ordinary intent the engine accepts or rejects. |
| PWA | `manifest.webmanifest` (landscape, full-screen/standalone, icons), Apple home-screen meta tags, `viewport-fit=cover` with safe-area insets on all HUD edges, a cache-only service worker (network-first page, cache-first pinned Three.js) registered only over HTTPS, saves flushed when the app is hidden, and no teardown when iOS suspends rather than unloads the page. |

Intentional test changes: menu buttons are reached through the ☰ tab; focus returns to
that tab after closing a panel; the ability-bar steps in `browser-check.mjs`,
`browser-extra.mjs` and `browser-ux.mjs` now open the wheel and choose Attack/Support →
the action; touch-target checks include the tray handles and wheel chips.

## Remaining rough edges

- Physical phones were not tested; touch is verified with Chromium emulation only.
  iOS Safari safe areas, the on-screen keyboard and real multi-touch (stick plus an
  action at once) need device passes.
- The builder camera is fixed per map (zoom only). Large exteriors would benefit
  from pan and pinch-zoom, and from drag-to-paint terrain.
- The hero can still be hidden behind tall meshes (the keep); only rings and lintels
  account for occlusion.
- The placement preview duplicates draft validation rules in `presentation.mjs`.
  It is unit tested against the engine, but a shared rule export would remove the
  duplication when the backend pass ports validation.
- On the narrowest landscape phones with a panel open, the world is ~430 px wide;
  the HUD hides the place card and zoom to fit, and long target names truncate.
- The wheel always lists all four attacks and four support actions (unusable ones are
  dimmed with the reason); a per-character loadout would trim them. The wheel's
  Interact and Gather branches show at most four nearby targets.
- The action wheel and PWA were exercised in Chromium only; WebKit could not run on
  the build machine. On iOS, `display: fullscreen` is not supported, so the installed
  app runs `standalone` with a translucent status bar (hidden in landscape).
