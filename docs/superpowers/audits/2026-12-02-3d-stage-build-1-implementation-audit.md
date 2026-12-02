# Stage 1c build (pull request #72): implementation audit 1

- Current task: the one review of pull request #72 (Stage 1c: the 3D stage, cameras, physics, cutscenes). Done.
- Last commit examined: `39358b0` (branch `claude/project-thread-ezzm7j`), 2026-12-02 01:46 UTC.
- Next step: the builder fixes I1 to I6 and messages this reviewer, who rechecks only the fix diff.
- Open decisions: none for the owner.

Reviewer: Fable 5.2, medium. Verdict: **39358b0 FAIL: 6 important**.

## What was examined, and how

- Read from `main` (d67b5e1): `REVIEW.md`, `docs/superpowers/features.md`, `owner-rules.md`. Then the spec
  `docs/superpowers/specs/2026-12-02-3d-stage-design.md`, the pull request body and the whole diff.
- The code was read and walked at `3510bdb`. The head then moved to `39358b0` (a merge of `main` and a change to
  `scripts/preview.ts` and its test only). `git diff 3510bdb 39358b0 -- packages` is empty, so every finding below
  holds at `39358b0`.
- Graphify (index at ec73798): callers of `step`, `serialize`, `newState`, `openStage`, `createApi`, `startGame`,
  2d `run` and `buildTestGame`.
- Rerun here at `39358b0`: `pnpm test` 402 pass, 0 fail; `pnpm typecheck` clean; `pnpm lint` clean. At `3510bdb`:
  `pnpm test` 394 pass; `pnpm knip` clean; line budgets pass (3d 1,313 of 1,800; physics 176 of 400).
- Browser tests here at `3510bdb`, small-phone and computer: 107 pass, 5 skipped, 28 did not start. The 28 are all
  `packages/2d/tests/**` specs that launch their own browser, which this container does not have
  (`chromium_headless_shell-1255` is missing). They do not count as checked here. Every 3D and shell journey passed.
- CI at `39358b0`: lint, typecheck, test, build, budgets, rules, preview and browser pieces 1 to 6 (the tablet
  profile, WebKit, is in them) are green. `browser-all` and `gate` were still running when this was written.
- A real browser walk (Playwright's Chromium, the blockout built from the head and served; 1280 by 720, 360 by 640
  touch, 640 by 360 touch, 1000 by 900), with real mouse, keys, a stand-in pad and real touch events through the
  browser's own touch input. Pictures: `/mnt/project-files/audits/pr72-screens/`.
- The preview link `https://pr-72-automata-framework-preview.ruken-beta.workers.dev/3d/` (built from `39358b0`)
  answered 200, drew its first frame on WebGL and walked to the orbit area by the W key.

## What works (walked, not only tested)

- The 3D scene draws: floor, walls, ramp, roof, the `.glb` crate, the player (pictures `computer-1`, `computer-3`).
- All three cameras: over the shoulder at the start, orbit in the yard, fixed on its rail past the gate. A real mouse
  drag turned the camera (yaw 0 to 0.6), the arrow keys turned it, the real mouse wheel zoomed (1 to 1.06), and a
  real touch drag on the right half turned it (yaw 0 to 0.14). The on-screen stick walked the player by touch.
- Skip equals watch, in the browser: for the watched run and for skips by the Skip button, Enter, Space, the pad's
  A and the pause menu's Skip, the state right after was the state at the cutscene's start with only `tick` set to
  `endsAt`, `cutscene` null, `gateOpen` true and the objective "Find the flag". The game timer did not move during
  the cutscene in any run, and the player walked after each. (Runs caught one tick late differed by exactly one
  tick and one timer count.) The Node test covers every tick 0 to 149 with the full hash, physics included.
- **WebGPU could not be drawn here**: this container has no WebGPU adapter (`navigator.gpu.requestAdapter()` gave
  none), so the stage fell back to WebGL, as `stats().renderer` said. WebGPU on the owner's Mac stays "assumed to
  pass, not tested".

## Findings

### I1. Physics is never saved in the browser

- UNIT: `packages/shell/src/features/play/session.ts` `save`, `packages/shell/src/features/start/api.ts` `state`
  and `hash`, `start.ts` `loaded`, `packages/2d/src/features/run/run.ts` `api.state`.
- TAG: Important.
- REQUIREMENT: criterion 10 (physics saves), the spec's "the hash, saves, `play` and `replay` see physics exactly",
  and the context rule from 1a (A3).
- REASON: `serialize` asks the provided context for its parts, but these callers run outside `provide(own, …)`, so
  they find no parts and the physics world is never written into the state.
- EVIDENCE: in the shell, `__automata.state().physics` is `null` after 30 ticks; after pausing (which autosaves),
  `localStorage` `automata:blockout:save:1` and `save:auto` both hold `physics: null`; with `run3d` (`bare.html`)
  `state().physics` is `null` too. The passing test (`physics/tests/features/world/world.test.ts`) runs in the
  default context, where it works.
- EXPECTED: a shell save of a 3D game holds the physics snapshot, loads it back, and `state()` and `hash()` include
  it.
- FIX: run those `serialize`, `saves.write` and `hashState` calls inside `provide(own, …)`, and add a browser test
  that saves mid-fall in the shell and reads the snapshot back. Files: the five named above and one journey.

### I2. Resuming from pause with Enter skips the cutscene

- UNIT: `packages/core/src/features/cutscenes/cutscenes.ts` `skipping`.
- TAG: Important.
- REQUIREMENT: the spec's "Escape or Start during a cutscene pauses as usual", and keyboard-only use (`REVIEW.md`).
- REASON: skip reads keys that are held (`down`), not newly pressed. Enter is both the pause menu's main button
  (Resume) and a skip key, so the same press resumes and then skips.
- EVIDENCE: cutscene at tick 10, Escape, then Enter on Resume held 30, 80 and 150 ms: each time the page went back
  to play with `cutscene: null`. The pad's A reads the same list (not walked).
- EXPECTED: Resume goes back to the cutscene still playing; only a fresh press of skip, made while it plays, skips.
- FIX: skip on a new press, and do not count a press that began on a menu. Files: `cutscenes.ts`, the shell's
  `cutscene/` folder if needed, and a journey that pauses and resumes by Enter and by pad A.

### I3. The Skip button covers the Pause button, and captions cover the touch controls

- UNIT: `packages/shell/src/features/cutscene/Cutscene.svelte`.
- TAG: Important.
- REQUIREMENT: `REVIEW.md` "No two controls overlap, on any screen, at any size in the device matrix".
- EVIDENCE (measured): at 1280 by 720 Skip (1041,16, 223 by 74) overlaps the pause button (1217,15, 48 by 48) by
  47 by 48, hiding it (picture `computer-5-cutscene`). At 360 by 640 the overlap is 44 by 44, and the caption
  overlaps the stick (28 by 31) and the action button (13 by 32) (picture `phone-2-cutscene`). At 640 by 360 Skip
  overlaps pause by 44 by 44.
- EXPECTED: Skip, Pause, the stick and the buttons never overlap, and a caption is never under or over a control.
- FIX: place Skip clear of the pause button and the captions clear of the touch controls (or hide the touch
  controls while a cutscene plays), and assert no overlap in `cutscene.spec.ts`. Files: `Cutscene.svelte`,
  `cutscene.spec.ts`.

### I4. A mouse let go off the canvas leaves the camera turning with no button held

- UNIT: `packages/3d/src/features/camera/gestures.ts`.
- TAG: Important.
- REQUIREMENT: criterion 2 (a mouse drag turns the camera).
- REASON: `pointerup` is heard only on the canvas and the pointer is not captured, so a release anywhere else is
  missed and the drag never ends.
- EVIDENCE: at 1000 by 900 (the canvas is 1000 by 562), press on the canvas, release on the bar below it, then move
  over the canvas with no button held: yaw went from 0 to 0.4.
- EXPECTED: the camera turns only while the button is held.
- FIX: capture the pointer on `pointerdown` (or hear `pointerup` and `pointercancel` on the window), with a test.
  Files: `gestures.ts`, `gestures.test.ts` or `walk.spec.ts`.

### I5. Captions, described sounds and the objective cannot be in Spanish

- UNIT: `packages/shell/src/features/cutscene/Cutscene.svelte`, `packages/core/src/features/cutscenes/`.
- TAG: Important.
- REQUIREMENT: the spec's "`say` (a caption from the game's words)"; `REVIEW.md` "English and Spanish".
- EVIDENCE: `Cutscene.svelte` prints `$scene.caption`, `$scene.described` and `$scene.objective` as they are; the
  fixture's `gate.toml` holds the English sentences themselves; nothing looks them up in the game's words.
- EXPECTED: each line is a word name looked up in the chosen language (the plain text when no word has that name).
- FIX: pass the three through the shell's `t`, and show one of them in Spanish in `cutscene.spec.ts`. Files:
  `Cutscene.svelte`, the fixture's words, `cutscene.spec.ts`.

### I6. `## Reaches` leaves out callers, and the changed tests are not named

- UNIT: the pull request body.
- TAG: Important (the body only).
- REQUIREMENT: `REVIEW.md` Order 2 ("a caller left out is Important"); `review` ("a changed test is named in the
  body with why").
- EVIDENCE: Graphify lists, and the body does not: for `serialize` (it now runs each part's `save`): `hashState`
  (`plays/hash.ts`), `createApi` (`shell start/api.ts`), 2d `run`, tools `play.ts`; for `newState` (it now clears
  parts): `createSession` (`shell play/session.ts`), `recordPlay` and `replayPlay` (`plays/plays.ts`), 2d `run.ts`
  `start`, tools `play.ts`; for 2d `run`: `2d/tests/features/run/page.ts`; for `startGame`: the test game's
  `main.ts`; for `buildTestGame`: `shell/tests/lib/fixture.ts`. The changed checks
  `core/tests/architecture.test.ts`, `shell/tests/architecture.test.ts` and `shell/tests/lib/test-game.ts` are not
  named with why. The two unlisted `serialize` callers in the shell are where I1 lives.
- FIX: add them to the body. No code.

### Nits

- N1 `gestures.ts`: a wheel with `deltaX` 0 and a whole `deltaY` of 50 or more is taken for a mouse wheel and zooms.
  Sent here as (0, 60) with no Ctrl it zoomed (1.06 to 1.08) and did not tilt; (0, 12) tilted. A fast two-finger
  swipe on a Mac trackpad may send just that. Not provable without a trackpad: check it on the owner's Mac walk.
- N2 `cutscenes/kinds.ts` takes a shot's `rail`, but `rig.ts` uses only `from` and `to`: the rail does nothing.
- N3 `shell start.ts` `drawn` calls `scene.read` outside the game's context; `playCutscene` with a file that is not
  in the manifest would then throw in the shell. The I1 fix can cover it.
- N4 `Cutscene.svelte` holds skip for 120 ms on a timer; a tick that takes longer misses it.
- N5 The body's line counts are stale: it says 3d 1,223 and physics 166; measured 1,313 and 176 (both in budget).
- N6 `physics/world.ts`: the map from collider to level piece is not in the snapshot, so a piece added after `init`
  is unknown to the camera after a load.
- N7 `controls3d`: the zoom stick's left and right keys (`[` and `]`) do nothing; only `=` and `-` zoom.
- N8 Criterion 2 says "the same walk" by pad; the pad journey stops at the orbit area.
- N9 The player's stand-in draws as a keyhole shape, not a capsule, and "Skip" sits left of centre in its button.
- N10 `readGestures` never removes its listeners or stops its frame loop.
- N11 The feature map has no row for "a `.glb` prop loads and draws" or for the semi-fixed cut (both tested).

### Pre-existing

- None found.

## Design patterns

Named uses that hold up: Strategy (`OpenStage`, the shell and `run` no longer know which stage), Adapter (Klipp is
imported only in `camera/rig.ts`, checked by text search; Rapier only in `physics`), Object Pool and Dirty Flag
(the mesh pool and `made`), Type Object (one virtual camera per area from its numbers), Update Method (parts step
after `update`), Observer (the cutscene store). Memento (the physics snapshot) is right in design but is the part I1
breaks in the browser. Service Locator (`parts.ts`, per context) is a fair use, and its known cost showed up here:
callers outside the provided context silently find nothing (I1, N3). I2's fix is the Double Buffer the context
already keeps (`before` and `now`). The `interlude` hook is a module-wide variable rather than per context; it is set
once by core itself, so it is harmless.
