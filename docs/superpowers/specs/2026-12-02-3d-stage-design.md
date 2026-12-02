# Stage 1c: the 3D stage, the three camera modes and cutscenes

Lane 2 for the build (`packages/core/`, `packages/shell/`, root `pnpm-lock.yaml`, two new packages); this spec is a
doc (lane 1) and merges on green after its plan audit. Staged: the stack's camera library (Klipp) had not been checked
to exist, and the build is one large pull request (owner, 2026-12-02 00:07 UTC). Spec and plan: the 1c thread (Opus
5.5, medium). Plan audit: Opus 5.5, medium, a fresh thread. Build and fixes: Opus 5.5, medium. The one review: Fable
5.2, medium. The owner's 17:21 UTC rule covers the merge.

Sources: roadmap doc "Revised roadmap", Stage 1 part 1c ("the 3D stage with glTF models, the three camera modes, the
cutscene player. Done when a blockout level plays on your phone by touch in all three camera modes, and a skipped
cutscene returns to the same playable state"), its "3D stage on PixiJS" and "Cutscenes" entries, owner rules (touch
first; design patterns; anime.js in place of GSAP, 2026-12-02 00:23 UTC), queue rows "Stage 1c spec" and "Stage 1c
build". `main` ae83485.

## What was checked (a throwaway probe, not committed)

Run 2026-12-02 in this cloud container: Node 24, Playwright's Chromium, a 3D page bundled with esbuild.

| Check | Result |
|---|---|
| Klipp exists | Yes: `@pmndrs/klipp` 0.19.0 (MIT), pmndrs, published by GitHub Actions with trusted publishing, first release 2026-10-16, last 2026-12-01 (a 0.20.0 canary). Six minor releases in seven weeks. The README says "Early-stage, experimental - the API may change" |
| Klipp works without three.js | Yes: its root entry is renderer-free; three.js, React and Vue are optional peers we do not install. Its one dependency is `math` pinned at `0.0.0-canary-20261026-7c55d752` (pmndrs/math, MIT, one maintainer shared with Klipp) |
| Klipp has the pieces the modes need | Virtual cameras with priority and blends, `OrbitFollowBody` (sphere or three rings), `SplineDollyBody`, `HardLookAtAim`, `PanTiltAim`, `FollowZoomExtension`, `ConfinerExtension`, impulse and noise, and `addExtension` for our own pieces. It has no collision or see-through piece: the spring arm and the cut-away are ours, on Rapier |
| Klipp drives a camera in PixiJS 8 | Yes: an `OrbitFollowBody` and a `HardLookAtAim` on a target settled to radius 8 behind it, and its `shot` (position, rotation, fov) became the view of the picture below |
| PixiJS 8.23.0 draws depth-tested 3D | Yes on WebGL: a `Mesh` with our own `Geometry` (3 floats a corner), our own shader (GLSL and WGSL) and `State.depthTest`, with `depth: true` at `init`: a floor, a wall and a box in front of it drew in the right order. On WebGPU the renderer started and took the same shader, but this container's software WebGPU loses its device even for a plain 2D rectangle, and headless Chromium shows nothing from a WebGPU canvas (as `2d/tests/features/run/webgpu.spec.ts` already notes), so the WebGPU picture is not checked here |
| Rapier exists, deterministic build | Yes: `@dimforge/rapier3d-deterministic-compat` 0.21.0 (Apache-2.0), last published 2026-09-25 |
| Rapier is the same everywhere | Yes: a box dropped spinning onto a floor beside a wall, 240 steps: the snapshot hash `fae5ba52` was the same twice in Chromium on WebGL, twice in Chromium on WebGPU, and in plain Node |
| Rapier saves and resumes | Yes: snapshot at step 120, `World.restoreSnapshot`, 120 more steps: hash `fae5ba52` again. A 4,871-byte snapshot took 0.014 ms |
| Rapier ray against the level | Yes: a ray from the player toward the camera hit the wall at 2.8 units |
| Size | The whole probe page (PixiJS, Klipp, Rapier with its wasm inside the JavaScript) is 4,987,528 bytes minified, 1,840,633 gzipped; nearly all of it is Rapier's inline wasm. A 2D game must not pay for it |
| glTF | No PixiJS 8 glTF loader exists (`pixi3d` stopped at 2.5.0 for PixiJS 7, 2023-12). `@gltf-transform/core` 4.5.1 (MIT) round-tripped a `.glb`, but it is not in the stack; see "glTF" |

Klipp holds up, so it stays the camera library and no stack choice goes to the owner.

## Outcome

A game can be 3D: it draws boxes, planes and glTF models with plain calls from `draw`, as the 2D package does; it
gets deterministic Rapier physics in `update` that saves, hashes and replays; it picks one of three camera modes per
area; and it plays cutscenes that can always be skipped and land in the same playable state.

## Acceptance criteria (the build's stop condition)

Each is a test or a measured number, and each journey gets its row in `docs/superpowers/features.md`.

1. **Plays by touch in all three modes.** A journey on the phone, tablet and computer profiles: the blockout fixture
   starts in the over-the-shoulder area, the player walks by the on-screen stick into the orbit area and then the
   semi-fixed area, the camera cuts at each border, and in each area a touch drag on the right half turns the camera
   (orbit and over-the-shoulder) or does nothing (semi-fixed). The test reads `__automata.stats().camera` for the mode
   and the player's position from `__automata.state()`, and saves a picture per area.
2. **Also by pad, by keys and mouse, and by Mac trackpad.** The same walk by a gamepad (right stick turns the camera),
   by keys with a mouse drag turning the camera and the wheel zooming, and by trackpad: a two-finger drag turns the
   camera and a pinch zooms where the mode zooms (orbit, over-the-shoulder). The trackpad test sends the browser's own
   `wheel` events (`deltaX`/`deltaY`, and `ctrlKey` for a pinch, as Safari and Chromium on a Mac send them); a walk on
   the owner's Mac trackpad is run or written "assumed to pass, not tested".
3. **Over-the-shoulder spring arm.** Backing into the wall pulls the camera in through three tiers (far, middle, near);
   at near the player is drawn see-through. A test puts the player at set distances from the wall and reads the tier.
4. **Orbit keeps the player in sight.** Behind a wall or under a roof the blocking pieces cut away (dither), and in the
   tight corridor the zoom steps in. A test places the camera so a wall blocks it and checks that the player's pixels
   show in the picture.
5. **Semi-fixed cuts.** Each semi-fixed area has its rail; the camera runs on the rail and looks at the player, and
   crossing a border is a cut, not a blend.
6. **Movement follows the camera, and replays.** Up on the stick walks away from the camera in every mode, and a
   recorded play of the whole walk replays in Node to the same hash (the camera's turn is part of the state).
7. **A skipped cutscene returns to the same playable state.** For the fixture's cutscene, skipping at every tick from
   the first to the last gives, right after the skip and with no step between, the same full `hashState` (tick
   included) as watching it to the end. The fixture has a body falling and a game timer running when the cutscene
   starts, so a game at rest cannot pass by accident; `state.cutscene` is null in both, the player can then move,
   and the objective line shows. This is the hardest test to fool and is written first.
8. **Cutscenes can always be skipped.** A big "Skip" button on screen, the `skip` action on pad and keys, captions on by
   default, and a described-audio line for each sound cue; the button and captions are a journey on all three profiles.
9. **glTF.** A `.glb` prop in the fixture loads and draws, and a `.glb` that is broken names the file and what is wrong
   in plain words, as content mistakes do today.
10. **Physics saves.** A save made mid-fall loads and the fall ends where it would have.
11. **Frame cap.** The stage takes a cap of 30 or 60 a second; a test counts frames over one second of the fake clock.
12. **Renderer.** WebGPU first, WebGL fallback, `stats().renderer` names it; the WebGPU path runs on the owner's Mac
    (Chromium and Safari) through Remote Control, or is written "assumed to pass, not tested".
13. **Size and speed, measured.** A 2D game's bundle does not grow (Rapier and the 3D stage load only for a 3D game);
    the 3D fixture's gzipped size is reported in the pull request; `automata smooth` on the computer profile holds 60 a
    second, with a software renderer reported "not measured", never a pass. The iPad walk is run or written "assumed to
    pass, not tested" (owner, 19:31 UTC).
14. **Two games on one page.** Two 3D games on one page each have their own physics world and camera (the context
    rule from 1a, A3).
15. The checks pass: `pnpm lint`, `pnpm typecheck`, `pnpm test`, the reached browser tests, the line budgets.

## Design

Patterns named from Game Programming Patterns where one fits.

### Packages

- **`@automataframework/3d`** (new, MIT): the stage, drawing, glTF, the camera modes. Depends on core, `pixi.js`
  8.23.0 (the same pin as 2d) and `@pmndrs/klipp` 0.19.0 exactly. It does not depend on physics: the camera asks a
  `SceneQuery` (`castRay`, `castShape`, each returning the nearest hit's distance and the level piece's id, or null)
  that the game passes to `camera3d`; physics exports one built on its world (`physics.sceneQuery(state)`). With no
  query the spring arm stays at far, nothing cuts away and the zoom never steps in.
- **`@automataframework/physics`** (new, MIT): Rapier for `update`. Depends on core and
  `@dimforge/rapier3d-deterministic-compat` 0.21.0 exactly. Its own package so a 2D game never downloads Rapier, and so
  `update` keeps running in plain Node for `play`, `replay` and CI.
- **core**: the cutscene player (it changes state, so it must run in Node), the `camera` part of the state, the
  `level` and `cutscene` content kinds.
- **shell**: takes any stage (below), shows the Skip button, captions and the objective line.

### The shell takes any stage (Strategy)

Today `shell/src/features/start/start.ts` `begin` and `2d/src/features/run/run.ts` `start` both call 2d's
`openStage` (Graphify: its only two callers). The stage becomes an interface in core: `canvas`, `fit`, `draw`,
`pointAt`, `timeUpdate`, `stats`, and `connect(touch)`, which hands the stage the same `touch(action, value)` the
on-screen controls call, so a stage can feed its own gestures. 2d's `openStage` already has this shape (its `connect`
does nothing). `startGame(game, { stage })` and 3d's own `run` take an opener; the shell's default stays 2d's, so
every 2D game and test is unchanged. `__automata.stats()` (shell `start/api.ts` `createApi`, 2d `run`) spreads
`stage.stats()`, which is how the 3D stage adds `camera` without either file knowing about 3D.

### Drawing (Raylib-style, Object Pool, Dirty Flag)

`drawBox`, `drawPlane`, `drawModel`, `drawPlayer` (a capsule stand-in) and `camera3d` are called from `draw` like 2d's
calls. Meshes are made once and pooled (as 2d's sprites, K1); a call this frame shows it, one not called hides it.
Each pooled mesh keeps the position, turn and size it was last drawn with; its model matrix is rebuilt only when a
call passes different ones (the dirty flag), and the view-projection only when the shot changes.
One shader pair (GLSL and WGSL) with lighting from one sun and an ambient term, a see-through amount and a dither
amount for the cut-away; Beautify (1g) replaces the look later, so this one stays plain. `depth: true` at `init`.

### Physics (Memento, Component)

`physics.world(state)` gives the live Rapier world, kept off the state's JSON like Koota's `world` (`withWorld`).
`state.physics` (already named for this, null since 1a) holds the snapshot bytes whenever `serialize` runs, so the
hash, saves, `play` and `replay` see physics exactly. A body is linked to a Koota entity by a trait holding its
handle. Nothing in `update` reads the clock or `Math.random`, as today.

Core cannot import physics, so core gains one small registry, `core/src/features/game/parts.ts` (Service Locator,
per context like the rest since 1a A3): a part has `step(state)`, `save(state)` and `load(state)`. `step` in
`tick.ts` calls each part's `step` after `game.update`; `serialize` calls each `save`; `rebuild` in
`saves/saves.ts`, the one caller of `restore` (Graphify), calls each `load` after it restores the world. Physics
registers itself when a game calls `physics.start(state)`. A game with no parts runs exactly as today.

### The camera's turn is state; the shot is not

Movement follows the camera, and `update` must replay in Node, so `state.camera` holds `{ mode, yaw, pitch, zoom,
area }`, changed in `update` from the `camera` stick and the level's areas. Klipp runs in `draw` only: it reads
`state.camera` and the player, and its shot goes to the view. Blends and damping are view only and never hashed.

### The three modes (Type Object)

Each mode is a type object: its numbers come from the level's area data, and one builder per mode turns them into a
Klipp virtual camera. Our pieces are Klipp extensions (`addExtension`, slot `body`) that ask the `SceneQuery`.

| Mode | Klipp pieces | Ours |
|---|---|---|
| Over-the-shoulder | `OrbitFollowBody` (sphere, shoulder `targetOffset`), `RotationComposerAim` | Spring arm: a shape cast from the player to the camera pulls it in; three tiers (far, middle, near) by distance, with a little hysteresis; at near the player is drawn see-through |
| Semi-fixed | `SplineDollyBody` on the area's rail, `HardLookAtAim` on the player | One virtual camera per area; the area the player is in gets the top priority; a cut, not a blend, at the border |
| Orbit | `OrbitFollowBody` at a high three-quarter view (default pitch 50 degrees), turned by the stick | Cut-away: a ray from the camera to the player marks the level pieces it crosses; they draw dithered. In the level's tight areas, or when more than two pieces block, the zoom steps in until the player shows |

Input: Klipp's `KlippControls` reads the DOM itself, which would skip remapping, the pad and accessibility, so it is
not used. The camera is driven by two actions, `camera` (a stick: turn) and `zoom` (a stick: in and out), and the
cutscene by `skip`. The 3D package exports `controls3d`, the controls entries for `move`, `camera`, `zoom` and
`skip` with default keys and pad bindings (the right stick turns, the shoulders zoom, Enter, Space and
the pad's A button skip; never Escape or Start, which pause in the shell, and Escape cannot be remapped), which a
3D game's controls file includes; keys and pad then remap like any action, through 1b A's screens.
`run` names a missing one in plain words, as other content mistakes are named.

Gestures on the canvas, which the controls schema has no source for, are read by the 3D stage itself in
`packages/3d/src/features/camera/gestures.ts` and fed in through `stage.connect(touch)`: a one-finger drag on the
right half of the screen and a mouse drag turn (`camera`); the wheel and a pinch zoom (`zoom`); a Mac trackpad's
two-finger drag (a `wheel` with no `ctrlKey`) turns and its pinch (a `wheel` with `ctrlKey`) zooms, with the page's
own zoom and scroll stopped on the canvas. So nothing changes in core's `input/` or the shell's `touch-controls/`
(1b A's folders), and the gestures work with or without the shell.

### Cutscenes (Command, State)

A cutscene file (TOML, Zod-checked, kind `cutscene`) is a list of steps on ticks: `shot` (a fixed or rail camera for
the view), `say` (a caption from the game's words), `describe` (a described-audio line), `sound`, `set` (a change to
the game: move a thing, open a door, set the objective), `wait`. Each `set` is a command with a pure `apply(state)`.
While one plays, `state.cutscene` is `{ id, tick, endsAt }`: `step` still adds 1 to `state.tick`, but it calls
neither `game.update` nor any part's `step` (so physics and the game's own timers stand still), and only `skip` is
read. **Skip sets `state.tick` to `endsAt` at once (the ticks the cutscene would have taken pass with no `update`
and no part `step`, exactly as watching does), applies every `set` not yet applied, in order, and clears
`state.cutscene`.** Watching to the end and skipping at any tick reach the same state, tick included, by
construction; criterion 7 proves it. Escape or Start during a cutscene pauses as usual, and the pause menu then shows
a "Skip" button too. The shell shows the Skip button, the captions and the
objective line from core's events on the bus. Timed moves are tick-driven in core, so cutscenes use neither GSAP nor
anime.js.

### Levels and the blockout fixture

A `level` file (TOML): boxes, ramps, `.glb` props, areas (each with a mode, its numbers and for semi-fixed a rail),
tight areas, `cutaway` tags, the start, the objective and a cutscene trigger. The fixture
`packages/3d/tests/fixtures/blockout/` has three areas, one per mode, a corridor, a roof, one `.glb` prop and a short
cutscene at the second border. Making levels by hand stays simple; the World format is Stage 2.

### glTF

Static meshes only: positions, normals, indices, vertex colors, base color, node transforms, from `.glb`. Skinned and
animated characters come with Stage 2's characters. Rather than adding `@gltf-transform/core` (a new dependency the
stack does not list, which would need the owner's yes), the build reads `.glb` itself: the 12-byte header, the JSON
chunk and the binary chunk, Zod-checked, about 150 lines. Its tests read committed fixture `.glb` files (a good prop
and broken ones), so no tool joins the dependencies.

## The build as units (one pull request)

| # | Unit | Waits on | Owns | Output | Check |
|---|---|---|---|---|---|
| U1 | Criterion 7's test, then the cutscene player and kinds | nothing | `core/src/features/cutscenes/**`, `core/src/features/content/kinds.ts` (two kinds), `core/src/features/game/tick.ts` (the cutscene gate) | skip equals watch | the property test over every tick |
| U2 | The stage interface; shell and 2d `run` take an opener | nothing | `core/src/features/stage/**`, `shell/src/features/start/{start,api}.ts`, `2d/src/features/run/run.ts`, `2d/src/features/stage/stage.ts` | 2D unchanged | every existing journey and golden passes untouched |
| U3 | Parts registry and the physics package | U1 (shares `tick.ts`), U2 | `core/src/features/game/{parts,game,serialize}.ts`, `tick.ts` (one line: parts step), the one `load` line in `core/src/features/saves/saves.ts` `rebuild`, `packages/physics/**` | deterministic, saved | criteria 6 and 10, Node and browser hash equal, a game with no parts hashes as before |
| U4 | 3D stage, drawing, glTF, frame cap | U2 | `packages/3d/src/features/{stage,renderer,draw,gltf}/**` | pictures | criteria 9, 11, 12, pictures per profile |
| U5 | Camera modes, `SceneQuery`, gestures, `controls3d`, `state.camera` | U3, U4 | `packages/3d/src/features/camera/**`, `core/src/features/camera/**` | three modes | criteria 1 to 5, criterion 2's gestures |
| U6 | Shell: Skip (on screen and in the pause menu while a cutscene plays), captions, objective | U1 | `shell/src/features/cutscene/**`, one line in `screens/Shell.svelte` for each | the screens | criterion 8, `visual-check` |
| U7 | Fixture, journeys, feature-map rows, sizes, `verify` walk | U1 to U6 | `packages/3d/tests/**`, `docs/superpowers/features.md` | the walk | criteria 1, 2, 13, 14, 15 |

## Boundaries

- No character controller (an extension built when the first game needs it), no animation of skinned models, no
  Beautify effects, no editor, no online. The graphics setting that will pick the frame cap is 1b part B's.
- Only the files above; 1b part A owns `input/`, `remap/`, `touch-controls/`, `settings/`, `access/`, and the build
  changes none of them. 1e (PR #67) owns `episodes/` and `saves/`: the build adds only the one `load` line in
  `saves.ts` `rebuild`. Shared single lines in `core/src/index.ts`, `screens/Shell.svelte` and `saves.ts`: the second
  to merge takes `main` in.
- No new dependency beyond Klipp, `math` (Klipp's own) and Rapier, which the roadmap's stack names (roadmap doc,
  "The stack": "Camera: Klipp (pmndrs)", "Deterministic physics: Rapier"). Versions pinned exactly. The build adds
  Klipp to the Stack line of the `this-repo` skill, which lists Rapier but not Klipp.
- The two new packages publish nothing until the owner's first publish and trusted publisher for each
  (`publish-preview.ts` skips a package npm has never seen); until then `create-automata` cannot make a 3D game
  from npm. The build's report lists this as an owner step.
- Klipp's impulse, noise and blends will follow the access settings' reduced motion once 1b A lands it; not in this
  build.

## Risks

- **Klipp is 0.x and experimental.** All Klipp calls sit behind `packages/3d/src/features/camera/` (an Adapter), so a
  breaking release, or replacing it, touches one folder. It is pinned exactly with its canary `math`; renovations are a
  separate pull request.
- **WebGPU is not proven here.** Criterion 12 runs it on a real machine or says it was not tested.
- **Size.** Rapier's compat build carries its wasm inside the JavaScript (about 1.8 MB gzipped with the page). It loads
  only for 3D games; the fixture's size is reported, and Ruken's limits are checked in 1f.
- **Two slices touch the shell at once** (1b A, 1b B, 1e). Each owns its folders; the build merges `main` in before
  review.

## Estimate

One builder session of about a day and a half of work, then the one review and its fixes. Overrun at three days.
