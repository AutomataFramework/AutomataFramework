# Step 17, M4: cameras, aim help, the compass, 3D sound and photo mode

This spec covers the fourth 3D milestone, **M4**: roadmap rows `17`, `17-t`, `17-q`, `17-compass`, `18`, `18-t`,
`18a`, `19` and `19-t` ([roadmap, 3D](../roadmap-details.md#3d)), and the 3D half of `14-sounddir` that M1 left
open, called `17-audio` here. It is ready for an independent spec audit. Cutscenes (`20`) and Beautify are out of
scope and are named only where M4 leaves them a hook.

Base: `main` at `a88ae5ae139a8abc1fe4552a59b9b765016f18c5`. It holds the audited
[M1 spec](2026-12-20-step-15-3d-stage-surfaces-look-scene-design.md),
[M2 spec](2026-12-20-step-15a-m2-figures-and-bake-design.md) and
[M3 spec](2026-12-20-step-16-m3-physics-capsule-pose-worlds-design.md), and the first two built pieces: M0's stage
seams (#352) and M1-1's 3D stage (#355). Reference: the saved implementation of #72 at
`8218c93f3fddd8d3fdbbc646a47f296210af27b7`, read with `git show`, never checked out. M4 ports only what each row
needs.

The owner's standing rule is that design questions are asked before a spec is written. This spec was written under
the overnight approval, so its questions are answered here and listed for the owner in
[Decisions taken under overnight auto-approval](#decisions-taken-under-overnight-auto-approval). Three mockups gate
three UI units and nothing else: the aim help slider (M4-6), the compass bar (M4-9) and photo mode (M4-15). Six
decisions are for the owner to confirm: F3, F7, F9, F12, F16 and F19. None of them stops a headless unit.

## Outcome

A 3D game has cameras. An over-the-shoulder camera follows the floating capsule on a three-tier spring arm, turns by
stick, mouse and touch drag, and re-centers behind the player. Aim help slows and leans the look on a pad and on
touch, and never for a mouse. An orbit camera circles the player, and a wall between it and the player fades out
whole. A camera on a rail watches a room, and cameras blend into each other or cut. A compass bar shows where the
camera faces, with goals and pins on it. A sound at a place in the world is heard from its side of the camera, and
its mark says ahead, behind, above or below. Photo mode opens from Pause: a free camera, depth of field, exposure and
filters, and a picture to save or share. Every camera number that moves play is the same bits in every browser and in
Node, so saves and replays stay exact. A 2D game downloads none of it.

## What was checked

Checked on 2026-12-20 against the repository at the base commit, the three merged specs and the saved #72 commit.
Nothing was installed.

### This repository

| Fact | Where |
|---|---|
| `Shell.svelte` is 349 of 350 lines. About 160 of them are the key, pad, back and scroll handlers | `shell/src/features/root/Shell.svelte` |
| The HUD, the touch controls and the action hints are drawn only while the view is `play`. On the Pause screen none of them is on the page | the same file |
| The pause holders are `menu`, `select`, `screen`, `wheel`, `debug` and `turn`. `menu` is held whenever the view is not `play`. The 3-2-1 count starts only when every holder lets go after one other than `debug` held with `menu` free | `shell/src/features/pause-holders/holders.ts`, 44 of 60 lines; `navigation-options/options.ts` |
| A pause screen's buttons are rows a game lists in its own screen file, each with a `does` | `create-automata/template/public/screens/pause.json` |
| `ShellExtension.hudItems` maps a HUD item type to `{ component, show }`, and a HUD item's `where` may be `top` | `shell/src/features/host/extensions.ts`, `formats/formats.ts` |
| `hudEvent(name)` is core's call for a HUD event; `goal.changed` and `discover` use it | `core/src/features/hints/hints.ts`, `extensions/src/features/{goals,maps}/` |
| The goal marks read `host.parts.markers` and keep the ones whose `kind` is `goal` | `shell/src/features/goal-marks/GoalMarks.svelte` |
| A sound's options already carry `lift: 'above' \| 'below'`, and `Heard` carries it to the marks with `facing` | `core/src/features/audio/{queue,position}.ts` |
| The marks' angle is worked out in one place, from `position2D` and `facing` | `shell/src/features/heard-sounds/heard.ts`, 47 of 100 lines |
| A sound plays through a stereo panner from `{ pan, gain }`, and the saved video's mix uses the same numbers | `core/src/features/audio/audio.ts`, `shell/src/features/sound/mixdown.ts` |
| The reader's mouse listener is the last 87 lines of `read.ts`. A stick may be bound to one mouse input, `scroll` | `core/src/features/input/read.ts`, `controls.ts` |
| `reader.touch(action, vector)` feeds a stick with no clamp and marks touch as the device in use | `core/src/features/input/read.ts` |
| A pad stick under 0.2 is dropped by the reader | the same file |
| The shell sends a game a command with `host.game.command(name, params, player)`; in play it is queued with the inputs and recorded | `shell/src/features/game-port/game.ts` |
| The finger on the picture is watched by `watchPointer`, called from `play-input/input.ts` | `shell/src/features/pointer/pointer.ts`, 65 of 100 lines |
| No call hands the Less motion setting to a game | a search of `packages/{core,shell}/src` |
| `tsconfig.build.json` is a file of each package. The root has `tsconfig.json` only | the repository's root |
| M0 is built. `Stage` and `OpenStage` are core's `stage` feature, a part of its own at 188 of 220 lines | `core/src/features/stage/stage.ts`, `scripts/check-line-budgets.ts` |
| M1-1 is built. The 3D package has 25 parts; its browser tests are `tests/features/*.spec.ts`, each named in the root Playwright config; its architecture test counts the first nine parts, up to `grid`, as the Node-safe ones | `packages/3d/tests/`, `playwright.config.ts` |
| `readTargets()` packs the depth into the spare target and returns the colour target's own bytes | `3d/src/features/backend-webgl2/` |
| M3's `sine`, `cosine`, `arcCosine` and `angleOf` take and return radians | the M3 spec, PHY-14 |

Line budgets today, from `bun scripts/check-line-budgets.ts` at the base commit, for every existing part M4 touches:

| Part | Lines | Part | Lines |
|---|---|---|---|
| `core/audio` | 493 of 550 | `shell/root` | 349 of 350 |
| `core/input` | 745 of 750 | `shell/pause-holders` | 44 of 60 |
| `core/stage` | 188 of 220 | `shell/sound` | 199 of 200 |
| `core/rest` | 1,829 of 2,100 | `shell/sound-marks` | 111 of 120 |
| `extensions/rest` | 247 of 250 | `shell/heard-sounds` | 47 of 100 |
| `tools` | 2,558 of 3,000 | `shell/pointer` | 65 of 100 |
| `shell/settings` | 354 of 400 | `shell/play-input` | 75 of 80 |
| `shell/setting-names` | 30 of 50 | `shell/play` | 338 of 350 |
| `shell/formats` | 438 of 450 | `shell/host` | 435 of 450 |
| `shell/shows` | 97 of 100 | `shell/facade` | 244 of 250 |
| `shell/screens` | 585 of 600 | `shell/strip` | 98 of 100 |
| `shell/startup` | 239 of 250 | `shell/hud`, `shell/play-overlays` | 168 of 200, 80 of 80 |
| `3d/backend` | 100 of 150 | `3d/draw` | 80 of 200 |
| `3d/backend-webgpu` | 213 of 300 | `3d/stage` | 146 of 300 |
| `3d/backend-webgl2` | 196 of 300 | `3d/camera`, `3d/rest` | 66 of 200, 21 of 100 |

### The saved implementation (#72)

Its cameras were eight files: `core/features/camera/{camera,level}.ts` and
`3d/features/camera/{arm,rig,controls,cutaway,gestures,camera}.ts`. M4 keeps three ideas (a three-tier arm with give,
the camera's turn kept in the state, gestures turned into the same sticks a pad pushes) and drops every rule it broke:

| In #72 | In M4 | Rule |
|---|---|---|
| `@pmndrs/klipp` `0.19.0` as a runtime dependency of the 3D package, in one adapter file, run in `draw` | no camera dependency. The arm, the orbit, the rail and the blend are a few hundred lines of plain sums in `@automataframework/3d/scene` | prefer zero dependencies; Klipp pulled a canary chain and ran outside the state |
| `camera3d`, `controls3d`, `defaultControls3d`, kind `level3d` | `shoulderShot3D` and its kin, `controls3D`, kind `cameras3D` | uppercase `3D` |
| `updateCamera`, `moveFromCamera`, `forwardOf`, `railPoint`, `createArm`, `createCutaway`, `readGestures` | `updateShoulderCamera3D`, `moveDirection3D`, `forward3D`, `railPoint3D`, `springArm3D`, `wallFade3D`, the shell's `look-drag` | a name with a 2D and a 3D form says which |
| `Point = readonly [number, number, number]`, `at`, `yaw` in radians from `+x` | `Vector3D`, `position3D`, `yaw` in degrees from north | full words, `3D` |
| locals `dx`, `dy`, `dz`, `t`, `p`, `i`, `n`, `l`, `a`, `b` | `offset`, `share`, `point`, `index`, `count`, `renderer`, `from`, `to` | full words |
| `let tier`, `let cut`, `let stepped` kept in closures outside the state; a rig kept in `context().parts` | every camera is plain JSON in the game's own state. No file M4 adds has a module-level `let` or `var`, or a module-level collection that is written to | per-context state, exact saves |
| `SceneQuery` with `castRay` and `castShape` | M3's `WorldQuery3D` with `sight` and `sweep` | M3 renamed the port |
| `Math.hypot`, `Math.PI` sums and `turnSpeed` a tick | core's `sine`, `cosine`, `arcCosine` and `angleOf`, `Math.sqrt`, and settings in degrees a second | the same bits in every engine |
| one `camera` folder, no budget | one feature a job, each with its own budget | feature-level budgets |
| a blocking wall drawn dithered, a hole in it | the whole wall fades (owner, 2026-12-02 18:07 UTC) | the owner's card |
| crossing into another area is always a cut | a blend, or a cut when far apart (`19-t`) | the roadmap |

## What M4 builds on

M4 changes the meaning of no seam below. If one lands under another name, the first M4 unit that uses it takes that
name and nothing else in this spec changes.

| From | Seam | Unit | Used by |
|---|---|---|---|
| M0 | `Stage`, `OpenStage`, the one `toPage`, the parts registry | M0 | photo mode's port, the compass |
| M1 | `Vector3D` in core; `Matrix4`, `Quaternion3D` in `maths` | M1-1 | everything |
| M1 | `camera3D({ position3D, target3D, up3D, fieldOfView, near, far })`, called from `draw`; `fieldOfView` in degrees, top to bottom of the part always seen | M1-1 | every camera ends in this call |
| M1 | `GraphicsBackend3D`, the three targets, `drawSurfaces`, `drawLook`, `readTargets`, `writeTargets`, `readFrame`, the reference backend | M1-1 | the fade pass, the photo pass |
| M1 | `Look3D`, `automataLook3D`, `plainLook3D`, a look's `grid` | M1-4 | the photo pass runs before the look |
| M1 | a place is `Vector2D` or `Vector3D` for hints, markers and sounds; a sound at a `position3D` plays centred | M1-5 | 3D sound, the compass |
| M1 | `sceneKind3D({ components })`, `resolveScene3D`, an object's `region` and `tags`, `drawScene3D` | M1-6 | camera areas, rails, aim targets, the fade |
| M1 | the 3D starter, `template-3d` | M1-7 | the starter's camera and its Photo button |
| M2 | a figure drawn by `drawFigure3D` | M2-4 | the fixtures' player, when it is there |
| M3 | core's `angles`: `sine`, `cosine`, `arcCosine`, `angleOf(y, x)`, in radians, from `+`, `-`, `*`, `/` and `Math.sqrt` only | M3-1 | every angle that moves play |
| M3 | core's `WorldQuery3D`: `ground`, `sweep(from3D, to3D, radius, ask)`, `sight(from3D, to3D, ask)`, `areasAt(position3D)`; `WorldAsk3D` with `mask` and `skip`; `WorldHit3D` with `distance`, `position3D`, `normal3D`, `body` | M3-1, with its adapter `worldQuery3D()` in M3-3 | the arm, the orbit, the fade, aim help, photo mode, camera areas |
| M3 | a scene object's body and its region's sensor both have the object's path as their id | M3-2 | "the whole wall" is the scene object a hit names |
| M3 | core's `springToward(spring, target, { speed, bounce }, seconds)` and `Spring` | M3-4 | every smooth follow |
| M3 | `FloatingCapsule3D`, `capsuleFeet3D`, `bodyVelocity3D`, `capsule.grounded`, `capsule.landed`, and `direction3D`, the push "already turned by the camera" | M3-5 | the camera's target and `moveDirection3D` |

The 3D package still never imports physics. A camera takes a `WorldQuery3D | null` as a parameter, and with `null`
nothing collides and nothing fades.

## Design

Patterns, of all three kinds the owner's rule asks for:

| Kind | Pattern | Where |
|---|---|---|
| Software design | Strategy, Adapter, Memento, Command | the three camera modes behind one director; `PhotoPort` onto the 3D stage; every camera as plain JSON in the state; the aim help strength as a recorded command |
| Software architecture | Ports and Adapters, Layered, Plugin | `WorldQuery3D`, `PhotoPort` and `Facing` in core with their adapters elsewhere; the parts tables; the compass as an extension |
| Game programming | Update Method, State, Type Object, Dirty Flag | a camera's `update` each tick; the arm's tier and the director's blend; a camera area's settings; the fade list |

### Packages and what a game pays

No package is new. No dependency of either kind joins.

| Package | Gains | `dependencies` | `devDependencies` |
|---|---|---|---|
| `@automataframework/core` | the mouse `move` stick, `listenFrom3D`, `faceFrom`, `setMotion`, the `PhotoPort` type | unchanged | unchanged |
| `@automataframework/3d` | the cameras, aim help and the photo camera in `./scene`; the fade pass, the photo pass and the photo port in `.` | unchanged: `@automataframework/core` and `zod` | unchanged |
| `@automataframework/extensions` | `compass` and `compassUi`, from the entries `./goals` and `./ui/goals` | unchanged | unchanged |
| `@automataframework/shell` | eight parts: the split of `Shell.svelte`, the look drag, the two small ports, and photo mode | unchanged | unchanged |
| `@automataframework/tools` | the camera kinds and components in the 3D check | unchanged | unchanged |

`@pmndrs/klipp` is not used (F1). Held by tests: `packages/3d/package.json` still lists only core and `zod`
(CAM-2), and the 2D test game's build holds no camera module (CAM-24).

### Angles, and what is in the state

- **Degrees, from north.** A camera's `yaw` is in degrees, 0 looking along `-z`, growing to the right, kept between
  -180 and 180. `pitch` is in degrees, positive looking up. `forward3D(yaw, pitch)` is
  `(sine(yaw) * cosine(pitch), sine(pitch), -cosine(yaw) * cosine(pitch))`. A compass bearing is the yaw.
- **Radians only at one door.** M3's `angles` take and return radians. `camera-angles` holds the two conversions,
  `degrees * 0.017453292519943295` and `radians * 57.29577951308232`, each one multiply and so the same bits
  everywhere. Its `forward3D`, its yaw and pitch of a direction and its angle between two directions convert on the
  way in and on the way out, and no other camera part calls core's `angles`. Every setting and every number in a
  camera's state is in degrees, except the orbit's `turnSpeed`, which is converted once when the settings are read.
- **No `Math` trigonometry in play.** No file in the camera parts of `@automataframework/3d/scene` calls
  `Math.sin`, `Math.cos`, `Math.tan`, `Math.atan2`, `Math.acos`, `Math.asin`, `Math.exp`, `Math.pow` or
  `Math.hypot`. The test is M3's PHY-28 with the camera folders added (CAM-3). `Math.sqrt` is allowed: it gives
  the same bits everywhere. M1's lens keeps its `tan`, which runs in `draw` and never reaches the state.
- **A camera is plain JSON in the game's own state.** Core saves, hashes and replays it with no new part. `update`
  moves it once a tick, and `draw` turns it into M1's shot with a pure function and calls `camera3D`.
- **What Less motion and photo mode change is never in the state.** They are applied in `draw`. A replay recorded
  with Less motion on and played with it off gives the same hash.

### Look input (`17-t`, parts 10 and 13)

A camera is turned through three channels, because they mean different things and one must never get aim help:

```ts
export type LookInput3D = {
  /** A pad stick or keys: a push from -1 to 1, a turning speed. */
  stick: Vector2D
  /** A finger dragged on the picture: hundreds of CSS pixels moved this tick. */
  drag: Vector2D
  /** A mouse or a trackpad: hundreds of CSS pixels moved this tick. Never helped. */
  mouse: Vector2D
}
readLook3D(names?: { stick?: string; drag?: string; mouse?: string }, player?: number): LookInput3D
```

`readLook3D` reads three stick actions with core's `stick()`: `look`, `look-drag` and `look-mouse` unless the game
names others. All three are ordinary recorded inputs, so a replay sees what the player did, device and all.

**The pad and keys** use the reader as it is: `"pad": ["stick:right"]`.

**The mouse** needs one new input, in core. `mouseSticks` gains `move`: the pointer's `movementX` and `movementY`
on the game's picture, in CSS pixels divided by 100, not clamped, counted only while the pointer is locked to the
picture. Each movement is added to a pending amount for the action. The read of a tick takes the whole amount and
leaves 0, so no pixel is lost or counted twice whatever the screen's refresh rate. The lock follows four rules:

- **Only a mouse asks.** The lock is asked for from a `pointerdown` on the picture whose `pointerType` is `mouse`,
  in play, while a seat binds `move`. A finger or a pen never asks, and neither does the `mousedown` a browser makes
  up after a tap.
- **Asked safely.** The call is `canvas.requestPointerLock?.()`, so a browser without it does nothing. Where the
  call returns a promise, a refusal is caught and dropped: browsers refuse a new lock for about a second after
  Escape, and the next press asks again.
- **Let go with play.** The reader lets the lock go when play stops (`inPlay(false)`). The shell calls that when Pause
  opens, and also when a game screen such as a shop or the Select menu opens or talk starts, while the view is still
  `play`. The reader notes that the release is its own before it makes it.
- **Escape still pauses.** Chrome and Firefox take Escape to end a lock and send the page no `keydown`. So the pause
  comes from the lock ending, not from the key. `mouse-input` listens for `pointerlockchange`, and when the lock has
  ended and the release was not its own, it calls `lockLost`, a call the reader is given. Only the browser ends a lock
  that way: Escape, or the window losing focus. The shell's `play-input` hands the reader a `lockLost` that makes the
  pause the Pause key makes, while the view is `play` (M4-4). So a shop, the Select menu or talk lets the lock go and
  opens no Pause.

A trackpad's two-finger scroll is the existing `scroll` input bound to the same action, so a trackpad is first class
with no lock. `core/input` has 5 lines left, so the mouse listener moves out first: `listenToMouse`, the pending
amounts and the types they need become the feature `mouse-input`, a part of its own right below `input`, and
`read.ts` imports it. The `input` budget stays 750 and holds about 660 lines after the move.

**Touch** is a drag on the free part of the picture and a double tap. The controls file names them:

```json
{ "touchLook": { "drag": "look-drag", "doubleTap": "recenter" } }
```

`drag` must name a stick action and `doubleTap` a button action; the controls schema refuses anything else with the
line. A new shell part, `look-drag`, called from `watchPointer`, follows one finger that no touch control took
(`pointerType` is `touch` and the event is not `defaultPrevented`). On every move of that finger it adds the pixels
moved, divided by 100, with one new reader call, `reader.nudge(drag, vector)`. That call adds to the same pending
amount the mouse's `move` uses and marks touch as the device in use, and the tick's read drains it. Nothing is fed a
frame, so the same drag turns the camera the same amount on a 30 Hz screen and a 120 Hz one. Two taps on the picture
within 0.3 s, each shorter than 0.2 s and within 24 px of the other, press `doubleTap` for one read. The timing is
wall time, measured before the input is recorded, so the recording holds only the press. Nothing here walks: the
owner's 2026-12-19 rule against wiring the pointer to movement is kept.

**The ready-made actions.** `controls3D` returns for step 17, as M1 said it would: a list of five actions a game's
controls file copies or the 3D starter ships, and `missingControls3D(controls)` says in one sentence which are
missing.

| Action | Kind | Keys | Pad | Mouse | Touch |
|---|---|---|---|---|---|
| `move` | stick | W A S D | `stick:left` | | the on-screen stick |
| `look` | stick | arrows | `stick:right` | | none (`"touch": false`) |
| `look-drag` | stick | | | | the drag |
| `look-mouse` | stick | | | `move`, `scroll` | none |
| `recenter` | button | C | `button:11` | | the double tap |

**The settings** are fields of the `look` block of the camera settings (below), not rows on a screen (F4):

| Setting | Default | Meaning |
|---|---|---|
| `stickSpeed` | 180, 120 | degrees a second across and up at a full push |
| `dragSpeed` | 40 | degrees a hundred pixels of finger |
| `mouseSpeed` | 25 | degrees a hundred pixels of mouse |
| `flipVertical` | false | push up to look down, on every channel |
| `deadZone` | 0.25 | a stick push shorter than this is nothing, and the rest is stretched to 0 to 1. Under 0.2 it changes nothing, because the reader has already dropped the push |
| `speedUp`, `slowDown` | 900, 1,200 | degrees a second squared: how fast the stick's turn reaches its speed and how fast it eases to a stop |

A stick push sets a wanted turning speed, and the camera's own speed moves toward it by `speedUp` or `slowDown`, so
letting go eases to a stop (part 59). A drag and a mouse turn at once: the finger is on the picture. With
`flipVertical` false, pushing or dragging up looks up.

### The camera settings, in code and in JSON

One config kind, `cameras3D`, in `public/config/`, or the same object through `cameras3D(data)` in code, as M1's
`scene3D(data)` and M3's `physics3D(data)`. Every block and every field is optional and takes its default.

```json
{
  "format": 1,
  "id": "cameras",
  "kind": "cameras3D",
  "look": { "stickSpeed": { "x": 180, "y": 120 }, "flipVertical": false },
  "shoulder": { "fieldOfView": 60, "tiers": { "far": 6, "middle": 3.5, "near": 1.5 } },
  "orbit": { "distance": 5, "pitch": -20, "yaw": 0, "playerTurns": true, "turnSpeed": 2, "fieldOfView": 75 },
  "blend": { "seconds": 0.6, "cutDistance": 12 },
  "aimHelp": { "range": 40, "slow": 0.6, "leanSpeed": 30 },
  "photo": { "radius": 6, "speed": 3 }
}
```

**Bad numbers are refused, never clamped in silence** (row `18`). The schema refuses, each in one plain sentence with
the field and the fix: a number that is not finite; a distance, a radius, a speed or a time that is 0 or less; a
`fieldOfView` outside 10 to 120; a `pitch` outside -89 to 89; a `yaw` outside -180 to 180; a `turnSpeed` over 20; a
`deadZone` of 1 or more; tiers that are not `near < middle < far`; an unknown field. `automata check` prints them
with the file and the line, and `cameras3D(data)` throws the same sentence in code.

### The over-the-shoulder camera (`17`, `17-t`)

```ts
createShoulderCamera3D(settings?: CameraSettings3D): ShoulderCamera3D
updateShoulderCamera3D(
  camera: ShoulderCamera3D,
  input: { look: LookInput3D; recenter: boolean; target: CameraTarget3D; widen?: number; aimTargets?: AimTarget3D[] },
  query: WorldQuery3D | null,
  tick: number,
  settings?: CameraSettings3D,
): void
shoulderShot3D(camera: ShoulderCamera3D, settings?: CameraSettings3D, motion?: 0 | 1 | 2): Shot3D
moveDirection3D(push: Vector2D, yaw: number, into?: Vector3D): Vector3D
export type CameraTarget3D = {
  /** The id of the target's own body, which every camera sweep and sight skips. */
  body: string
  position3D: Vector3D
  facing3D: Vector3D
  velocity3D: Vector3D
  grounded: boolean
  /** The speed of a landing on this tick, from M3's `capsule.landed`, else 0. */
  landed: number
}
```

`Shot3D` is the object M1's `camera3D` takes. `CameraTarget3D` is a type of `camera-settings`, the lowest camera
part, so every camera part may name it. `moveDirection3D` is what makes M3's `direction3D`: up on the stick
walks away from the camera and right walks to its right, on the flat.

**The rule, each tick, in this order:**

1. **Look.** The stick is put through the dead zone, the three channels are added as the settings say, aim help (below)
   changes the stick and drag parts, and `yaw` and `pitch` move. `pitch` stays between `pitchLow`, -60, and
   `pitchHigh`, 70.
2. **Re-center (parts 13 and 59).** When `recenter` is pressed, `yaw` goes to the yaw of `facing3D` and `pitch` to
   `restPitch`, 10 degrees down, the shorter way round, over `recenterSeconds`, 0.3 s, which is 18 ticks, on a
   smooth step. Any look input stops it. On the last tick it lands exactly on the target.
3. **The middle box (part 60).** The camera keeps a follow point. While the target's flat place is inside a box of
   `boxAcross`, 0.8 m, by `boxAlong`, 0.8 m, centred on the follow point and turned with the yaw, the follow point
   does not move. When the target leaves the box, the follow point moves by exactly how far it left.
4. **The ground (part 60).** The follow point's height follows the target's through `springToward` (`speed` 2,
   `bounce` 0) while `grounded`. In the air it holds, unless the target is more than `airBand`, 1.2 m, above or
   below it, so a jump does not bob the picture and a long fall is still followed.
5. **Looking ahead (part 59).** The pivot is the follow point, raised by `headHeight`, 1.5 m, moved `shoulder`,
   0.6 m, to the camera's right, plus a lead: the flat velocity times `leadSeconds`, 0.2, at most `leadMost`,
   1.2 m, each axis followed through `springToward` (`speed` 1.5, `bounce` 0).
6. **The spring arm (row `17`).** Below.
7. **The view (part 61).** Below.
8. **The compass.** `compassTurned3D(camera, yaw)`, in `camera-angles`, calls core's `hudEvent('compass.turned')`
   when the yaw is more than 20 degrees from `camera.compassYaw`, where it was at the last one, and writes the new
   yaw there. The orbit camera calls it with its yaw and the rail camera with the yaw of its direction, so the
   compass shows under all three.

**The three-tier spring arm.** A ball of `armRadius`, 0.3 m, is swept with `query.sweep` from the pivot toward the
place `tiers.far` behind it along the camera's backward direction, asking `armMask` (`["world"]`) and skipping
`target.body`. `clear` is the hit's distance, or `tiers.far` with no hit. The tier is the farthest of far (6 m),
middle (3.5 m) and near (1.5 m) that `clear` allows. Stepping in happens on the same tick, so the camera is never
behind a wall. Stepping out needs `give`, 0.4 m, more room than the line, unless nothing at all is hit, so a camera
on a line between two tiers does not jump back and forth. The arm's length is
`min(the tier's length, max(armLeast, clear - armRadius))` with `armLeast` 0.3 m, followed through `springToward`
(`speed` 3, `bounce` 0) when it grows and taken at once when it shrinks. With `query` null it stays at far.
`camera.tier` is in the state; at `near` a game may fade its player with the `fade` option of M4-11.

**The view widens (part 61).** `camera.widen` and `camera.dip` are two `Spring`s in the state, moved every tick
whatever the setting:

- `widen` follows `min(widenMost, speedShare * widenMost + input.widen)` through `springToward` (`speed` 1.2,
  `bounce` 0), with `widenMost` 15 degrees and `speedShare` the flat speed's share between `widenFrom`, 5 m/s, and
  `widenFull`, 7.5 m/s, which are M3's walk and sprint speeds. `input.widen` is the largest `widen` of the camera
  areas the target is in (below), 0 outside them.
- `dip` is kicked to `-dipMost * clamp((landed - dipFrom) / dipFrom, 0, 1)`, with `dipMost` 0.25 m and `dipFrom`
  6 m/s, on a tick with a landing, and springs back to 0 (`speed` 3, `bounce` 0.3).

`shoulderShot3D` adds `widen` to `fieldOfView` and `dip` to the camera's height when `motion` is 0, and adds neither
at Less motion 1 or 2. That is the only thing the setting changes, and it changes it in `draw`.

**Less motion reaches a game through one new seam.** Core gains `setMotion(level, own?)` and `motionLevel()`, kept
per context with `partOf` and never in the state. A new shell part, `motion-port`, calls `setMotion` when the game
starts and whenever the setting changes. A game passes `motionLevel()` to the shot functions. Core's default is 0.

### Aim help (`17-q`)

Aim help is in `update`, so it is in the state and in replays. It reads only the `stick` and `drag` channels. The
`mouse` channel is added to the yaw and the pitch after aim help has run and is never read by it, so the same mouse
movement gives the same bits with a target in the way and with empty ground (CAM-33). That holds by construction,
not by a device check that a replay could not make.

```ts
export type AimTarget3D = { id: string; position3D: Vector3D; radius: number; body?: string }
aimTargets3D(resolved: ResolvedScene3D): AimTarget3D[] // objects with the component `aimTarget3D`
cameraCommand3D(camera: { aimStrength: number }, command: Command): boolean
```

Each tick, with `strength` from 0 to 1:

1. **The target.** Among targets within `range`, 40 m, in front of the camera and with `query.sight` clear from the
   camera to the target, the one whose direction is nearest the camera's forward wins; a tie goes to the lower
   `id`. The sight skips two bodies: the player's, `input.target.body`, and the aim target's own, its `body`, which
   `aimTargets3D` fills with the object's path when the object has a body. Every target counts as clear with
   `query` null. `angle` is the angle between the two directions, in degrees from `camera-angles`, and `size` is
   `radius / distance` as an angle, plus `margin`, 2 degrees.
2. **Slowing.** While `angle <= size`, the stick's turning speed and the drag's turn are multiplied by
   `1 - slow * strength`, with `slow` 0.6. The look crosses a target more slowly than empty ground.
3. **Leaning.** While `angle <= 2 * size`, and only on a tick where the stick or the drag is not at rest, the yaw
   and the pitch move toward the target by at most `leanSpeed * strength * (1 - angle / (2 * size))` degrees a
   second, with `leanSpeed` 30. It never passes the target and never moves a camera nobody is turning.
4. **Off.** With `strength` 0, or no targets, steps 1 to 3 do not run and the camera's sums are the ones without
   aim help, bit for bit.

**The strength is a recorded command.** `camera.aimStrength` is in the state and starts at 0.5. The shell sends the
command `camera.aim-help` with `{ strength: 0 to 100 }` through `host.game.command` when play starts or comes back
and the player's setting differs from what this round was last sent. In play that call queues the command with the
inputs, so it is recorded and a replay applies it on the same tick. The game's `command` handler passes it to
`cameraCommand3D`, which sets `aimStrength` and returns true. A replay never reads the viewer's own setting.

**The slider** is one row under Controls: a slider from Off to 100 in steps of 10, the shell setting `aimHelp`,
default 50. It shows only where the game has things to aim at: the controls file says so with `"aimHelp": true`,
and the row's `when` is `has-aim`. It is a new control, so it waits for its mockup (mockup A, F16). The headless
half (M4-5) is complete without it: until M4-6 lands a game has aim help at 0.5 and no row.

### The orbit camera (`18`)

`orbitCamera3D` is the old template's orbit mode as plain sums: it circles the player at a set distance and pitch.

```ts
orbitCamera3D(data: OrbitSettings3D): OrbitSettings3D // checks it, as cameras3D(data) does
createOrbitCamera3D(settings?: CameraSettings3D): OrbitCamera3D
updateOrbitCamera3D(
  camera: OrbitCamera3D,
  input: {
    look: LookInput3D
    recenter: boolean
    target: CameraTarget3D
    aimTargets?: AimTarget3D[]
    /** The bodies that may fade, from `fadeable3D`. With none, nothing fades. */
    fadeable?: readonly string[]
  },
  query: WorldQuery3D | null,
  tick: number,
  settings?: CameraSettings3D,
): void
orbitShot3D(camera: OrbitCamera3D, settings?: CameraSettings3D, motion?: 0 | 1 | 2): Shot3D
```

| Setting | Default | Meaning |
|---|---|---|
| `distance` | 5 | metres from the pivot |
| `pitch` | -20 | degrees: the camera sits above and looks down |
| `yaw` | 0 | degrees, where it starts |
| `playerTurns` | true | false: the look input is ignored and the camera keeps its yaw and pitch |
| `lockYaw`, `lockPitch` | false, false | an axis that is locked ignores the look input |
| `turnSpeed` | 2 | radians a second at a full push, the template's unit (F9); 114.6 degrees a second |
| `fieldOfView` | 75 | degrees |
| `pitchLow`, `pitchHigh` | -80, -5 | where an unlocked pitch stops |

The pivot is the target raised by `headHeight`, followed through `springToward` (`speed` 4, `bounce` 0) on each
axis. The stick turns at `turnSpeed` with the same ease to a stop as the shoulder camera; the drag and the mouse use
the `look` block's speeds. `recenter` and aim help work as above. The six numbers the row fixes are in the table;
the follow speed and the pitch stops are this spec's starting values, set against the template when the owner shares
it (F9).

**Collision.** The camera's wanted place is `distance` from the pivot along its backward direction. A ball of
`armRadius` is swept there with `query.sweep`, skipping `target.body`. A hit on a body named in `input.fadeable`
(next) is added to `ask.skip` and the sweep is made again, at most 4 times. Any other hit pulls the camera in to
`max(armLeast, the hit's distance - armRadius)` at once, and it eases back out through `springToward` when the way
is clear. `cameraSweep3D` is that sum, in its own part, and photo mode uses it too.

### A wall fades out whole (`18-t`, part 62)

**Which walls.** `fadeable3D(resolved)`, in `camera-scene`, lists the paths of the scene's objects whose `body3D` is
`fixed` and that do not carry the tag `keep`, sorted. The game hands that list to the orbit camera as
`input.fadeable`. So `wall-fade` and the orbit camera read no scene and import nothing above them. A body's id is
its scene object's path (M3-2), so the whole object fades, never a part of it. The skipped hits of the orbit's sweep
are the blockers. A blocker that is not in the list, because it is dynamic or tagged `keep`, does not fade and pulls
the camera in instead. A crafted piece of M3 is one object and one model, so it fades as one thing.

**The state.** `camera.fades` is `Record<string, number>`: a weight a blocker, 1 solid to 0 gone. A blocker's
weight falls to 0 in `fadeSeconds`, 0.2 s, 12 ticks, in equal steps. When it has not blocked for `fadeHold`, 6
ticks, it rises back the same way, and is removed at 1. The record's keys are kept sorted, so it serialises the
same way every time. `wallFade3D(camera.fades, blockers, settings)` is that rule, and it is pure.

**Drawing it without breaking M1's solid pass.** M1's surface pass stays what it is: one pass, depth test `less`,
depth write on, no blending, every pixel one owner. A faded thing does not go in it. `drawModel3D`'s placement and
`drawScene3D`'s options take `fade`, a weight or a record of weights by object path, and the frame then runs:

1. **The solid pass,** M1's, with every draw whose weight is 1 or not given.
2. **The fade pass,** new: every object whose weight is between 0 and 1, far to near by the distance of its
   placement from the camera, ties by owner number. Each object is drawn in two steps, with the same shader pair as
   the solid pass, for meshes and for splats:
   1. **Its own depth.** A scratch depth texture, the size of the targets, is cleared to far. The object is drawn
      into it with depth test `less`, depth write on and no colour or owner write. A fragment that is not nearer
      than the scene's depth is dropped: the shader reads M1's depth target as a texture, the way M1's pack pass
      already does on both backends.
   2. **Its colour, once a pixel.** The object is drawn again with the scratch depth attached, tested `equal` and
      not written. The colour target blends by a constant, `source * weight + destination * (1 - weight)`, on all
      four channels, so the lit value in the alpha blends with the colour. The owner target is not written, and M1's
      depth target is never attached, so it is not written either.
3. **The look,** M1's, unchanged.

Step 2.2 colours only the object's nearest surface, so each of its pixels is blended exactly once. Blending the
object directly would not do: the front and back faces of a closed mesh, or two overlapping solid splats, would give
`1 - (1 - weight)²` where they overlap and `weight` where they do not. Both steps use the same vertex program with
its position marked invariant (`invariant gl_Position`, `@invariant`), so `equal` holds.

A draw with weight 0 is in neither pass. So a faded wall has no depth and no owner in M1's targets: the look draws
no outline for it and the player behind it keeps its own outline, and a wall at weight 1 gives exactly the targets
M1 gives.

| | WebGPU | WebGL2 |
|---|---|---|
| The scratch depth | a second depth texture, made when a frame first fades something | a second depth texture on a framebuffer of its own, made the same way |
| The scene's depth, read | `textureLoad` on a `texture_depth_2d`, as the pack pass does | `texelFetch` on the depth texture, as the pack pass does |
| Depth only | a pipeline with no colour targets | `colorMask(false, false, false, false)` and `drawBuffers([NONE, NONE])` |
| Once a pixel | `depthCompare: 'equal'`, `depthWriteEnabled: false` | `depthFunc(EQUAL)`, `depthMask(false)` |
| The constant | blend factors `constant` and `one-minus-constant`, set with `setBlendConstant` | `blendFunc(CONSTANT_ALPHA, ONE_MINUS_CONSTANT_ALPHA)` with `blendColor` |
| No owner write | the owner target's `writeMask` is 0 | `drawBuffers([COLOR_ATTACHMENT0, NONE])` |

Neither needs an extension. `GraphicsBackend3D` gains one method, `drawFaded(frame)`, whose frame groups the draws
by object with each object's weight, and the reference backend gets the same sum. A frame that fades nothing makes
no scratch texture and runs no extra pass. Under Less motion a weight under 1 is drawn as 0, so a wall is there or
gone with no fade.

### The rail camera (`19`)

A rail is a scene object with the component `rail3D`, and a camera that rides it names it:

```json
{
  "id": "hall-rail",
  "components": {
    "rail3D": { "points3D": [{ "x": 0, "y": 3, "z": 0 }, { "x": 8, "y": 3, "z": 0 }, { "x": 12, "y": 3, "z": 6 }] }
  }
}
```

- **The curve.** `points3D`, 2 to 64 of them, local to the object. The camera rides the Catmull-Rom curve through
  them, with the first and last point repeated as the outer controls. `railPoint3D(rail, along)` is the place at
  `along`, from 0 to the number of spans, from `+`, `-` and `*` only.
- **Where it stands.** Each span is cut into 16 straight pieces. `nearestOnRail3D(rail, position3D)` is the place
  on those pieces nearest the target on the flat; a tie goes to the lower `along`. `camera.along` follows it
  through `springToward` (`speed` 1.5, `bounce` 0), so the camera slides and never jumps when the nearest place
  does.
- **Where it looks.** At the target raised by `headHeight`, with its yaw and pitch from `camera-angles`. That is the
  "semi-fixed" of the row: fixed to its rail, free to turn. `"aim": "fixed"` keeps the rail object's own rotation.
- `createRailCamera3D`, `updateRailCamera3D(camera, { target }, rail, tick, settings?)` and `railShot3D` are its
  three calls. The look input does not turn it.

### Camera areas, blends and cuts (`19-t`)

**Which camera.** A camera is a scene object with the component `camera3D`:

```json
{
  "id": "hall-camera",
  "region": { "shape": "box", "size3D": { "x": 14, "y": 4, "z": 8 } },
  "components": { "camera3D": { "mode": "rail", "rail": "hall-rail", "priority": 1, "widen": 0 } }
}
```

`mode` is `shoulder`, `orbit` or `rail`. `settings` may override that mode's block for this camera (Type Object).
One camera has `"default": true`. The active camera is, among the cameras whose region holds the target
(`query.areasAt`, which gives object paths), the one with the highest `priority`, then the lower id; with none, or
with `query` null, the default. A region with `camera3D` and no `mode` is only a marked area: its `widen` is added
to the view (part 61). The four components, `camera3D`, `rail3D`, `aimTarget3D` and their schemas, are handed to
M1's `sceneKind3D` as `cameraComponents3D`, the door M1's D11 left. `camera-scene` hands core one `LinkCheck`
(`kind`, `locate`, `problems`) for a `rail` that names no object with `rail3D`, two defaults and no default.

**The director.**

```ts
createCameras3D(resolved: ResolvedScene3D, settings?: CameraSettings3D): Cameras3D
updateCameras3D(cameras, input: { look; recenter; target; move: Vector2D; aimTargets? }, query, tick, settings?): void
camerasShot3D(cameras: Cameras3D, settings?: CameraSettings3D, motion?: 0 | 1 | 2): Shot3D
camerasMoveYaw3D(cameras: Cameras3D): number
```

`Cameras3D` is plain JSON: each camera's own state by id, `active`, `previous`, `blend` and `moveYaw`. Every tick
the active camera is updated; while a blend runs, so is the previous one.

**A blend or a cut (part 60).** When the active camera changes, the distance between the two cameras' places is
measured:

- **At most `cutDistance`, 12 m: a blend** over `seconds`, 0.6 s, 36 ticks. The shot is the two shots mixed by a
  smooth step: the place and the field of view straight, the direction as the two forward vectors mixed and
  brought back to length 1 (M2's E4 rule: no spherical blend, so no `sin` or `acos`), and `up3D` likewise.
- **Farther: a cut.** The new camera's shot is used on the next tick.

**Keeping the angle.** Two rules, both in the state (F12):

1. A shoulder or orbit camera that becomes active starts with the old camera's yaw, and its pitch brought inside
   its own stops, so the view does not swing on the change. A rail camera's angle is its own.
2. `moveYaw` is the yaw `moveDirection3D` should use. It stays the old camera's while `input.move` is longer than
   0.1 and becomes the new camera's once the stick is at rest. So a player holding "up" through a cut keeps walking
   the same way in the world, and never turns round on the spot.

### The compass bar (`17-compass`)

**The facing seam.** Core gains a small Node-safe feature, `facing`: `faceFrom(facing, own?)` and `takeFacing(own?)`
with `Facing = { position2D: Vector2D; degrees: number }`, kept per context with `partOf`, never in the state. The 3D
stage's `frame-hooks` calls it once a frame from the last shot: `position2D` is the camera's `x` and `z`, and
`degrees` the yaw of its forward, from `camera-angles`. A 2D game with a turning view may call it too. The shell's
host reads it as `host.facing()`.

**The bearing sums, headless.** A new extensions feature, `compass`, with no Svelte:

```ts
export type CompassMark = { id: string; kind: 'goal' | 'pin'; position2D: Vector2D }
export type CompassPlace = {
  id: string
  kind: 'goal' | 'pin' | 'north' | 'east' | 'south' | 'west'
  share: number
  side: 'on' | 'left' | 'right'
  distance: number
  more: number
}
compassPlaces(facing: Facing, marks: readonly CompassMark[], options?: { span?: number; gap?: number }): CompassPlace[]
```

- A mark's bearing is `angleOf(east, north)`, which is radians from north, clockwise, times `57.29577951308232` to
  make degrees. `relative` is the bearing less `facing.degrees`, brought between -180 and 180. `share` is `relative /
  (span / 2)`, with `span` 180 degrees across the bar. A mark with `share` between -1 and 1 is `on` the bar. Any other
  is pinned to the `left` or the `right` end, by the sign of `relative`, so a goal behind the camera points the
  shorter way round.
- The four letters are places too. Marks whose shares are nearer than `gap`, 0.08, become one place, the nearest
  one's, with `more` counting the rest. The order is by `share`, then `id`, the same every time.
- `flatPlace(place: Vector2D | Vector3D)` gives `x` and `z` for a 3D place and the place itself for a 2D one. A
  pin's place on a map becomes a world place with the item's `plane`, the same `origin3D` and `scale` as M3's
  `environment3D` map: `x = origin3D.x + map.x / scale`, `z = origin3D.z + map.y / scale`.

**The extension.** `compass` is an `Extension` in `@automataframework/extensions`: it needs `goals`, declares the
HUD item `{ "type": "compass", "where": "top", "map": "town", "plane": { ... } }` and the event `compass.turned`,
and hands core one `LinkCheck` for a `map` that names no map file. A game opts in by listing `"compass"` under
`"extensions"`. Pins show when the game lists `maps` too and the item names a `map`.

**It fits `extensions/rest` exactly, counted.** `rest` is 247 of 250. The unit adds three lines there: one in
`entries/goals.ts` (`export { compass } from '../features/compass/entry.ts'`), one in `entries/catalog.ts` (the
list item; the name joins the existing `./goals.ts` import), and, in M4-9, one in `entries/ui/goals.ts`. That is
250 of 250 and no new entry file, so `package.json` does not change. If `rest` has grown by then, the unit first
moves `src/lib/`'s three files (45 lines) into a new lowest feature with a part of 60, and `rest` keeps 250.

**The bar** is a Svelte HUD piece, `compassUi`, plugged in through `ShellExtension.hudItems` with
`show: { on: ['compass.turned', 'goal.changed', 'discover', 'resume', 'hud.peek'], for: 3 }`, so it shows when it
helps and steps back (`14-select (c)`), and stays under the HUD mode Always on. Its marks are the markers the goal
marks already read (`host.parts.markers` of kind `goal`) and the map's pins. `Hud.svelte` and `PlayOverlays.svelte`
do not change by a line: the HUD already draws any item whose type an extension handed in. It is new UI, so it
waits for its mockup (mockup B, F16).

### 3D sound: the listener on the camera (`17-audio`)

M1-5 left a sound at a `position3D` playing centred. M4 gives it a side, a distance and a mark that says where.

```ts
export type Listener3D = { position3D: Vector3D; forward3D: Vector3D; up3D: Vector3D }
listenFrom3D(position3D: Vector3D, forward3D: Vector3D, up3D: Vector3D): void
takeListener3D(own?: Context): Listener3D | undefined
placeSound3D(position3D, listener, reach?): { pan: number; gain: number; bearing: number; lift?: 'above' | 'below' }
```

- **A feature of its own.** They live in a new core feature, `audio-3d`, in the file `position-3d.ts`, with its own
  part right below `audio`. `audio.ts` gains at most 15 lines: it takes the 3D listener beside the 2D one in
  `playQueued` and calls `placeSound3D` for a sound with a `position3D`. `core/audio` is 493 of 550 before M1-5's
  few lines, so it has the room. `position.ts` and the 2D sums do not change.
- **The sum.** With `offset` the sound less the listener and `distance` its length, `right` is
  `forward3D` cross `up3D` at length 1 and `above` is `right` cross `forward3D`. Then
  `pan = clamp(dot(offset, right) / distance, -0.8, 0.8)`, and 0 at the listener's own place. `gain` is 1 inside
  `near`, 0 past `far` and straight between, as in 2D, with `reach` defaulting to 2 m and 30 m. `bearing` is
  `angleOf(-dot(offset, forward3D), dot(offset, right))`, kept in radians from `-π` to `π` because `heard.ts` takes
  its cosine and sine: 0 to the right, `π / 2` behind, `π` or `-π` to the left and `-π / 2` ahead, the angle the
  marks already use with a `facing`. `lift` is `above` when `dot(offset, above) / distance` is over 0.5, `below`
  when it is under -0.5, and left out between. A `lift` the game gave itself wins.
- **Through the panner that is there** (F7). The pan and the gain go to the stereo panner and the gain node
  `audio.ts` already makes. So `shell/sound` (199 of 200) does not change by a line, and the saved video's mix,
  which reads the same pan and gain, is right with no change.
- **The listener is the camera unless the game says otherwise.** `audio-3d` has one more call, `hasListener3D(own?)`,
  which is true from a `listenFrom3D` until the next `takeListener3D`. The 3D stage runs the game's `draw` first and
  `frame-hooks` after it, and `frame-hooks` calls `listenFrom3D` from the last shot only when `hasListener3D()` is
  false. The shell's sound takes the listener once a frame, after the draw, so a game's own call lasts that frame
  and the camera is back the next.
- **Into the marks.** `Heard` gains `bearing?: number` and gets `facing: 0`, so the words say "ahead" and "behind".
  `heard.ts` uses `bearing` when it is there, in 2 lines (47 of 100). `SoundMarks.svelte` (111 of 120) does not
  change by a line: `lift` and the angle already reach its badges.
- **Replays unchanged.** A sound is asked for from `update` and never read back. The listener is set in `draw` and
  is not in the state. A recorded play gives the same hash with a listener and with none (CAM-47).

### Photo mode (`18a`)

**The port.** The shell cannot import the 3D package, so photo mode goes through a type in core that a stage may
offer:

```ts
export type PhotoSettings = {
  roll: number // degrees, -90 to 90
  fieldOfView: number // degrees, 20 to 100
  focusDistance: number // metres, 0.5 to 50
  focusStrength: number // 0 (no blur) to 1
  exposure: number // stops, -2 to 2
  filter: string // one of the port's `filters`
}
export type PhotoPush = { move: Vector2D; rise: number; look: Vector2D }
export type PhotoPort = {
  filters: readonly string[]
  /** Starts from the game's camera. Until `close`, the stage draws through the photo camera. */
  open(): PhotoSettings
  close(): void
  /** One frame of flying: pushes from -1 to 1, and seconds of wall time. */
  fly(push: PhotoPush, seconds: number): void
  /** Sets what is given, brought inside its range, and returns all six. */
  set(settings: Partial<PhotoSettings>): PhotoSettings
  /** The picture as it is drawn now: RGBA, top row first. */
  capture(): Promise<{ width: number; height: number; pixels: Uint8Array; pixelArt: boolean }>
}
```

`Stage` gains one optional member, `photo?: PhotoPort`. The 3D stage has it. The 2D stage does not, and the shell then
shows no Photo button (`"when": "can-photo"`). The three types live in a new core feature, `photo-port`, a part of its
own right below `stage`. M0's `stage` part is at 188 of 220 lines, so it takes only the member and its import, 2
lines.

**The free camera, headless.** `photo-camera` in `@automataframework/3d/scene` is pure:
`createPhotoCamera3D(shot)`, `flyPhotoCamera3D(camera, push, seconds, anchor3D, query, settings?)` and
`photoShot3D(camera)`.

- It starts at the game's last shot. `move` flies it on its own flat forward and right, `rise` up and down, at
  `speed`, 3 m/s. `look` turns it at the `look` block's `stickSpeed`.
- **Bounded.** The anchor is the last game shot's `target3D`, which every camera above puts on the player. The
  wanted place is brought inside a ball of `radius`, 6 m, round it.
- **Never through walls.** The move from the old place to the wanted one goes through `cameraSweep3D`, the orbit
  camera's collision, with a ball of `armRadius`, and stops `armRadius` short of the first hit. Walls do not fade
  for it. A game gives the query once a frame from `draw` with `photoBounds3D({ query })`; with none nothing stops
  it but the ball.
- `roll` turns `up3D` round the forward, and `fieldOfView` goes to the shot.
- It is not in the game's state, it is moved by wall time, and it still uses core's `angles`.

**The photo pass.** Depth of field, exposure and the filter run before the look, not after it, so a picture keeps
the look: under `automataLook3D` a blurred background is still the 56 colours on the grid. The frame becomes: solid
pass, fade pass, **photo pass**, look. `GraphicsBackend3D` gains `filterColour(program, uniforms)`: one full-screen
triangle that reads the three targets and writes a `filtered` `RGBA8` target of its own, made the first time photo
mode opens, which the look then reads as its colour. M1's spare target stays `readTargets`' own, for the packed
depth. While a filter is current, `readTargets()` returns the `filtered` target's bytes as its `colour`, so a test
reads the pass's output the way it reads any frame. Depth and owner are untouched, so the outline is the same.

- **Depth of field.** A pixel's distance comes from the depth, with M1's sum. Its blur is
  `focusStrength * blurMost * |1 - focusDistance / distance|` pixels, with `blurMost` 6, and the colour and lit
  value are the mean of 12 taps on a disc of that size, each tap kept only when its own distance is not nearer
  than the pixel's by more than a tenth, so a sharp thing in front does not bleed.
- **Exposure.** Red, green, blue and lit are multiplied by `2 ^ exposure` and stopped at 1.
- **Filters.** `photo-filters` holds six as 3 by 4 number tables: `none`, `mono`, `sepia`, `warm`, `cool` and
  `vivid`. The pass applies one to the colour.
- Off photo mode the pass does not run and the frame is M1's, bit for bit (CAM-90).
- The pass is compared with a reference twin in TypeScript within 1 of 255 a channel; the look after it stays exact
  for what it was given.

**The picture.** `capture()` draws one frame and returns the canvas's own pixels from M1's `readFrame`, with
`pixelArt` true when the look has a grid. The shell saves it with the rule saved pictures already follow (owner,
2026-12-19): a pixel-art picture is grown by a whole number with the longer side at most 1,920, and any other is
saved at the screen's size. It is saved as "Game only": the panel is never in it and the HUD is not on the page
(F19). Share uses `navigator.share` with the file where the browser has it, and the Share button is not there
where it does not.

**In the shell.** Photo mode is opened from Pause and never leaves it:

- **A row a game lists.** `{ "type": "button", "id": "photo", "label": "photoMode", "does": "photo", "when":
  "can-photo" }` in the game's `pause.json`. The 3D starter lists it. A game turns photo mode off by not listing
  it: that is the screen-file switch the row asks for, the same as "Bring in a save".
- **The `photo` holder.** `pauseHolderNames` gains `photo`, one word in `holders.ts` (44 of 60). Opening photo mode
  sets it while `menu` is still held, because the view stays the Pause screen. The Pause screen is made `invisible`
  and `inert`, the way the full-screen card already hides a menu and keeps its place, and the panel is drawn.
  Leaving shows the Pause screen again and then lets `photo` go. `menu` never lets go in between, so
  `onGameResume` never sees an empty list and there is no 3-2-1: the count runs only when the player presses
  Resume, as today. `followSound` already holds the sound while any holder holds.
- **What is hidden.** The HUD, the touch controls and the action hints are not on the page on Pause, so photo mode
  hides them by not showing the Pause screen over them. It also hides the saving sign, the pop-ups and the controls
  strip. The panel has a Hide button; with the panel hidden the picture is clean, and one press of any key, pad
  button or finger brings the panel back. Leaving photo mode brings everything back as Pause had it.
- **Flying.** `photo-input` reads the keys and the first pad directly, as the shell's menus do, since the game's
  reader is at rest: W A S D and the left stick fly, the arrows and the right stick look, Q and E or the triggers
  go down and up, Enter or A takes the picture, H or Y hides, Escape or B goes back. On touch the panel has two
  sticks and the picture takes a drag to look. It calls `fly` once a frame with the seconds since the last.
- **The frame keeps drawing.** While `photo` is held the shell draws the game each frame with no tick, through the
  `stage.draw` call the session already makes for a paused game.
- **Theme and Less motion.** The panel is drawn with the theme's tokens and moves with the shell's `moves`, so Less
  motion shortens or drops them. Under Less motion 2 the photo camera's look has no ease.

**`Shell.svelte` is split first, with no behaviour change.** It is 349 of 350 lines, and photo mode must route keys
and the pad and mount a panel. M4-14 moves `keydown`, `padPress`, `goBack`, `padScroll`, `replayCommand`, the arrow
repeat and `noteFocus` into a new part, `root-input`, as one `createRootInput(host, view, root)` that reads the
stores with `.get()`. `Shell.svelte` keeps its three exported calls as one line each and falls to about 190 lines.
No budget is raised. Photo mode (M4-15) then adds about 12 lines to it. It is new UI, so M4-15 waits for its mockup
(mockup C, F16); the headless units M4-12 to M4-14 do not.

### Parts, budgets and layers

Every new line sits in a feature with its own budget in `scripts/check-line-budgets.ts`. **No budget that exists on
`main`, in M1, in M2 or in M3 is raised, and none is over 300.** Each table is in layer order, lowest first, and its
"Imports" column lists every feature of the same package a part may reach. Each one is above it in the order block
that follows the tables.

**`packages/3d`**, 22 new parts:

| Part and folder | Budget | Holds | Imports | Entry |
|---|---|---|---|---|
| `camera-settings` | 250 | `cameras3D`, its schema, kind and defaults, the bad-number sentences, the type `CameraTarget3D` | | scene |
| `controls` | 60 | `controls3D`, `missingControls3D` | | scene |
| `camera-angles` | 80 | the degree and radian conversions, `forward3D`, yaw and pitch of a direction, the shorter way round, `compassTurned3D` | `maths` | scene |
| `look-input` | 120 | `LookInput3D`, `readLook3D`, the dead zone, the three speeds, the ease to a stop | `camera-settings` | scene |
| `camera-collision` | 100 | `cameraSweep3D` | `maths` | scene |
| `spring-arm` | 120 | `springArm3D`, the three tiers and their give | `camera-settings`, `camera-collision` | scene |
| `aim-help` | 200 | `AimTarget3D`, slowing, leaning, `cameraCommand3D` | `maths`, `camera-settings`, `camera-angles` | scene |
| `camera-feel` | 120 | the widening view and the landing dip | `camera-settings` | scene |
| `shoulder-camera` | 300 | `ShoulderCamera3D`, its update and shot, `moveDirection3D` | `maths`, `camera`, `camera-settings`, `camera-angles`, `look-input`, `spring-arm`, `aim-help`, `camera-feel` | scene |
| `wall-fade` | 120 | `wallFade3D`, which blockers fade | `camera-settings` | scene |
| `orbit-camera` | 250 | `orbitCamera3D`, `OrbitCamera3D`, its update and shot | `maths`, `camera`, `camera-settings`, `camera-angles`, `look-input`, `camera-collision`, `aim-help`, `wall-fade` | scene |
| `rail` | 150 | `railPoint3D`, `nearestOnRail3D` | `maths` | scene |
| `rail-camera` | 150 | `RailCamera3D`, its update and shot | `maths`, `camera`, `camera-settings`, `camera-angles`, `rail` | scene |
| `camera-blend` | 150 | mixing two shots, blend or cut, keeping the angle | `maths`, `camera`, `camera-settings`, `camera-angles` | scene |
| `camera-scene` | 150 | `cameraComponents3D`, `aimTargets3D`, `fadeable3D`, the cameras of a resolved scene, the `LinkCheck` | `scene-schema`, `scene-resolve`, `camera-settings`, `aim-help`, `rail` | scene |
| `camera-director` | 200 | `Cameras3D`, `updateCameras3D`, `camerasShot3D`, `camerasMoveYaw3D` | `camera`, `camera-settings`, `look-input`, `aim-help`, `shoulder-camera`, `orbit-camera`, `rail-camera`, `camera-blend`, `camera-scene` | scene |
| `photo-filters` | 80 | the six filter tables, the exposure sum | | scene |
| `photo-camera` | 200 | the free camera, its ball, its roll | `maths`, `camera`, `camera-settings`, `camera-angles`, `camera-collision` | scene |
| `photo-pass` | 200 | the photo pass's shader pair and numbers | `backend`, `look`, `photo-filters` | main |
| `fade` | 120 | sorting the faded draws, `drawFaded`'s frame | `backend`, `surfaces`, `draw` | main |
| `photo-port` | 150 | the stage's `PhotoPort`, `photoBounds3D`, `capture` | `camera`, `grid`, `backend`, `photo-camera`, `photo-pass` | main |
| `frame-hooks` | 80 | what the frame runs round M1's passes: the fade pass, the photo pass, the listener, the facing | `camera`, `camera-angles`, `fade`, `photo-port` | main |

That is 3,350 lines: 2,800 over 18 parts in the Node-safe entry and 550 over 4 in the browser entry.

**`packages/core`**, 3 new parts:

| Part and folder | Budget | Holds | Imports | Entry |
|---|---|---|---|---|
| `photo-port` | 60 | the types `PhotoPort`, `PhotoSettings` and `PhotoPush` | `maths` | index |
| `mouse-input` | 150 | `listenToMouse`, moved out of `input`, with `move`, the pending amounts behind `move` and `reader.nudge`, the pointer lock and `lockLost` | | index |
| `audio-3d` | 100 | `listenFrom3D`, `takeListener3D`, `hasListener3D`, `placeSound3D` | `maths`, `angles`, `context` | index |

That is 310 lines. Two small folders join core's `rest` part, which is 1,829 of 2,100 today and gains M3's
`world-query`: `facing` (at most 40 lines) and `motion` (at most 30). M0's `stage` part, 188 of 220, gains 2 lines.
`core/input` loses 87 lines to `mouse-input` and gains at most 30 for `touchLook`, `aimHelp` and `move` in the
controls schema and for `reader.nudge`.

**`packages/extensions`**, 2 new parts:

| Part and folder | Budget | Holds | Imports | Entry |
|---|---|---|---|---|
| `compass` | 150 | `compassPlaces`, `flatPlace`, the `compass` extension, its item schema and `LinkCheck` | `maps` | goals |
| `ui-compass` | 200 | `Compass.svelte`, `compassUi` | `goals`, `maps`, `compass` | ui/goals |

That is 350 lines, and 3 lines in `rest`, counted above.

**`packages/shell`**, 8 new parts:

| Part and folder | Budget | Holds | Imports | Entry |
|---|---|---|---|---|
| `motion-port` | 40 | Less motion handed to core | `settings` | index |
| `aim-help` | 60 | the aim help strength sent as a command | `settings`, `host` | index |
| `photo-save` | 80 | saving and sharing a captured picture | `save-picture`, `host` | index |
| `photo-mode` | 120 | photo mode's state: on, hidden, the six settings, the holder's order | `pause-holders`, `strip`, `host` | index |
| `photo-input` | 150 | keys, pad and touch into a `PhotoPush` | `remap`, `photo-mode` | index |
| `photo-panel` | 300 | `PhotoPanel.svelte`: the sliders, the filters, the buttons, the two touch sticks | `slider`, `theme`, `host`, `photo-save`, `photo-mode`, `photo-input` | index |
| `root-input` | 250 | the key, pad, back and scroll handlers moved out of `Shell.svelte` | `remap`, `focus-moves`, `replay`, `host`, `photo-mode`, `photo-input` | index |
| `look-drag` | 100 | the finger that turns the camera, the double tap | | index |

That is 1,100 lines. `root` falls from 349 to about 200 and keeps its 350.

**The order, lowest first.** One line a package. A name from M1, M2 or M3 keeps the place its own spec gave it; M4's
names are the ones in the tables above.

```text
3d: maths, two-bone, scene-schema, scene-resolve, glb, gltf-meshes, gltf-splats, gltf-skins, gltf-clips, scene-check, bone-names, rig, clips, pose, pose-intent, pose-feet, pose-reach, pose-look, pose-solver, figure-schema, figure-read, figure-check, camera, grid, camera-settings, controls, camera-angles, look-input, camera-collision, spring-arm, aim-help, camera-feel, shoulder-camera, wall-fade, orbit-camera, rail, rail-camera, camera-blend, camera-scene, camera-director, photo-filters, photo-camera, png, bake-sample, bake-splats, glb-write, bake, backend, backend-webgpu, backend-webgl2, backend-open, skin-shaders, surfaces, mesh-surface, splat-surface, look, plain-look, automata-look, photo-pass, shapes, assets, draw, effects, figures, fade, photo-port, frame-hooks, stage, run
core: maths, angles, world-query, timers, state-machine, context, facing, motion, manifest, extensions, content, world, game, photo-port, stage, upgrade, mouse-input, input, episodes, saves, plays, audio-3d, audio, haptics, popups, hints, cues, reach, rule-parameters, rules, commands, rollback
extensions: goals, maps, compass, ui-compass
shell: pause-holders, settings, motion-port, theme, remap, host, aim-help, startup, strip, save-picture, replay, slider, focus-moves, photo-save, photo-mode, photo-input, photo-panel, root-input, root, look-drag, pointer, play-input, play
```

The `extensions` and `shell` lines list only the features M4 adds and the ones they import or are imported by, in the
order those packages' own layer lists have today; each unit puts its part at that place in
`packages/shell/tests/parts.ts`, `packages/shell/tests/architecture.test.ts` and
`packages/extensions/tests/architecture.test.ts`.

**The totals, summed by script from these tables before the commit.**

| Package | New parts | New budget lines | Largest |
|---|---|---|---|
| `packages/3d` | 22 | 3,350 | 300 |
| `packages/core` | 3 | 310 | 150 |
| `packages/extensions` | 2 | 350 | 200 |
| `packages/shell` | 8 | 1,100 | 300 |
| In all | 35 | 5,110 | 300 |

**Existing parts M4 changes, each inside its budget, counted.** A part that would pass its budget is split, never
raised, and the unit says so in its report.

| Part | Today | M4 adds at most | Why |
|---|---|---|---|
| `core/input` | 745 of 750 | -87, then +30 | the mouse listener leaves; the controls schema gains three fields; `reader.nudge` |
| `core/audio` | 493 of 550 | 15 | the 3D listener in `playQueued`, `bearing` on `Heard` |
| `core/rest` | 1,829 of 2,100 | 70 | `facing`, `motion` |
| `core/stage` | 188 of 220 | 2 | `photo?: PhotoPort` on `Stage`, and its import |
| `extensions/rest` | 247 of 250 | 3 | the three entry lines |
| `tools` | 2,558 of 3,000 | 20 | the camera kind and components in M1-2's 3D check file. With M2's 170 and M3's 120 that is at most 2,868 before M1's own file; M2's rule applies if it does not fit |
| `shell/heard-sounds` | 47 of 100 | 2 | `bearing` |
| `shell/pause-holders` | 44 of 60 | 1 | `photo` |
| `shell/pointer` | 65 of 100 | 4 | it calls `look-drag` |
| `shell/play-input` | 75 of 80 | 3 | it hands `watchPointer` the look names and the reader's `nudge`, and the reader its `lockLost` |
| `shell/settings`, `shell/setting-names` | 354 of 400, 30 of 50 | 6, 1 | the `aimHelp` setting |
| `shell/formats` | 438 of 450 | 6 | `has-aim`, `can-photo`, `does: "photo"` |
| `shell/shows` | 97 of 100 | 2 | the two `when`s |
| `shell/screens` | 585 of 600 | 2 | `aim` and `photo` in what a screen's rows show by |
| `shell/host`, `shell/facade` | 435 of 450, 244 of 250 | 6, 3 | `host.facing`, `host.photo`, `host.aim` |
| `shell/play` | 338 of 350 | 2 | it hands the stage's `photo` port to `host.photo` |
| `shell/startup` | 239 of 250 | 2 | it starts `motion-port` and `aim-help` |
| `shell/strip` | 98 of 100 | 2 | `hideStrip(on)`. If it does not fit, `photo-mode` sets `hidden` on the strip's own page part and `strip` does not change |
| `shell/root` | 349 of 350 | -150, then +12 | the split, then the panel and the hidden Pause screen |
| `3d/backend`, `3d/backend-webgpu`, `3d/backend-webgl2` | 100 of 150, 213 of 300, 196 of 300 | 12, 80, 80 | `drawFaded` with its scratch depth, and `filterColour` with its `filtered` target. These counts are M1-1's alone, and M1-2 to M1-4 add to the same parts first. M2's rule applies: an M1 part with no room when its M4 unit starts gets a new part of at most 100 lines above it |
| `3d/draw`, `3d/stage` | 80 of 200, 146 of 300 | 15, 6 | the `fade` option; one call to `frame-hooks` after the game's `draw` |
| `create-automata/template-3d` | M1's 700 | 60 | the camera, the look actions, the Photo row |

`shell/sound` (199 of 200), `shell/sound-marks` (111 of 120), `shell/hud` and `shell/play-overlays` (80 of 80) do
not change by a line.

Rules that hold the layers:

- Every file `scene.ts` reaches is a part marked "scene", and no such part names `document`, `window`,
  `navigator`, `GPU` or `WebGL`: M1's and M2's rule. M1-1's test counts the Node-safe parts from the front of the
  layer list, so each unit raises that count by the Node-safe parts it adds.
- No M4 part of `packages/3d` imports `@automataframework/physics`, `@automataframework/worlds` or
  `@automataframework/extensions`.
- `rest` of `packages/3d` gains at most 22 lines, one `export * from` a part, under M2's rule for the entries.

## Units

Each unit is one pull request that can be checked alone. A unit starts when every unit in its "Waits on" cell is
merged, and for the three UI units when its mockup is approved as well. Two units may be built at the same time
exactly when neither waits on the other, directly or through another unit. There is no other rule.

| Unit | Rows | Waits on | Result |
|---|---|---|---|
| M4-1 | `17`, `17-t` | M1-2, M3-1 | The mouse `move` stick and `touchLook` in core; `cameras3D`, the angles, the look input and `controls3D` |
| M4-2 | `17` | M4-1 | `cameraSweep3D` and the three-tier spring arm, in Node with a fake world |
| M4-3 | `17`, `17-t` | M4-2, M3-5, M1-7 | The shoulder camera, the widening view, core's Less motion seam, the camera fixture, the 3D starter's camera |
| M4-4 | `17-t` | M4-3 | Touch drag to look, the double tap, and Less motion handed to core, in the shell |
| M4-5 | `17-q` | M4-3, M1-6 | Aim help, headless: slowing, leaning, the recorded strength, and `aimTarget3D` in a first `camera-scene` |
| M4-6 | `17-q` | M4-5, mockup A | The aim help slider under Controls |
| M4-7 | `17-audio` | M1-5, M3-1 | `listenFrom3D`, the 3D sum, the bearing in the marks, the listener on the camera |
| M4-8 | `17-compass` | M4-7, M4-3 | The facing seam and the compass's bearing sums and extension, headless |
| M4-9 | `17-compass` | M4-8, mockup B | The compass bar |
| M4-10 | `18` | M4-5 | The orbit camera and its collision; the orbit fixture |
| M4-11 | `18-t` | M4-10, M4-7, M1-6, M1-4, M3-2 | The whole-wall fade: the rule, the fade pass on both backends |
| M4-12 | `18a` | M4-10 | The photo camera and the filter tables, in Node |
| M4-13 | `18a` | M4-12, M4-11 | The photo pass, the photo port and the capture, on both backends |
| M4-14 | `18a` | nothing in M4 | `Shell.svelte` split into `root-input`, with no behaviour change |
| M4-15 | `18a` | M4-13, M4-14, M4-4, mockup C | Photo mode in the shell |
| M4-16 | `19` | M4-10, M1-6 | The rail, the rail camera, the camera components in the scene file |
| M4-17 | `19-t` | M4-16, M3-3 | Camera areas, blends and cuts; the three-camera fixture |

Read from that table: M4-7 waits on nothing in M4, so 3D sound is built beside the cameras. M4-8 waits on M4-7 for the
`frame-hooks` part and on M4-3 for the camera fixture its one browser test turns. M4-14 waits on nothing: it is a
refactor of files that are on `main`, and may be built at once. Four units add a shell part, and so each edits
`packages/shell/tests/parts.ts` and the shell's `architecture.test.ts`: M4-4, M4-6, M4-14 and M4-15. Each adds its own
lines at its own place, and whichever merges later rebases. The three UI units, M4-6, M4-9 and M4-15, are the only
ones that wait on a mockup, and no headless unit waits on any of them.

Where a unit names a unit of another milestone, that is the last one it needs. M4-1 waits on M1-2 for the tools'
3D check file and on M3-1 for core's `angles` and `WorldQuery3D`. M4-3 waits on M3-5 for the capsule it follows,
which brings M3-3's `worldQuery3D()` and M3-4's `springToward`, and on M1-7 for the 3D starter. M4-11 waits on
M3-2 for a body's id being its object's path, on M1-6 for `drawScene3D`, on M1-4 for the look its tests run under,
and on M4-7 for the `frame-hooks` part.

The roadmap's waits hold. `17`, `17-t`, `17-q` and `17-compass` wait on `16a`: M4-3 waits on M3-5, and M4-4, M4-5
and M4-8 wait on M4-3. `18` and `18-t` wait on `17`: M4-10 waits on M4-5, which waits on M4-3, because the orbit
camera calls headless aim help. `18a` waits on `18`: M4-12 waits on M4-10. `19-t` waits on `18`: M4-17 waits on
M4-16, which waits on M4-10. One differs: the roadmap has `19` wait on `18a`, and M4-16 waits on the orbit camera
instead (F13). `17-compass` also waits on `14-goal` and `14-map` in the roadmap; both are on `main` as the `goals`
and `maps` extensions. M4-1 and M4-2 are the parts of `17` that need no capsule, so they start before `16a` lands.

**How paths are written below.** A path that starts with `<root>/` is from the top of the repository. A path that
starts with `packages/` is too. Every other path is under `packages/3d/`.

### M4-1: look input and the camera settings

Adds: `packages/core/src/features/mouse-input/mouse.ts`, `packages/core/tests/features/mouse-input/mouse.test.ts`;
`src/features/{camera-settings,controls,camera-angles,look-input}/**`,
`tests/features/{camera-settings,controls,camera-angles,look-input}/**`,
`tests/fixtures/cameras/cameras.{json,ts}` (the same settings twice);
`packages/tools/tests/features/check/cameras.test.ts`.

Changes: `packages/core/src/features/input/read.ts` (the listener leaves and is imported; `reader.nudge`),
`packages/core/src/features/input/controls.ts` (`move` in `mouseSticks`, `touchLook`, `aimHelp`),
`packages/core/tests/features/input/controls.test.ts` (the three new fields),
`packages/core/src/index.ts`, `packages/core/tests/architecture.test.ts` (`mouse-input` right below `input`);
`src/scene.ts`, `tests/architecture.test.ts` (the four parts after `grid`); M1-2's 3D check file under
`packages/tools/src/features/check/` (the `cameras3D` kind); `<root>/scripts/check-line-budgets.ts` (core's
`mouse-input` part and 3D's four), `<root>/tests/scripts/check-line-budgets.test.ts` (a planted file over
`core/mouse-input` and one over `3d/look-input`), `<root>/tests/dimension-names.test.ts` (one more planted case:
`shoulderShot` and `controls` from the package `3d` are refused, `shoulderShot3D` and `controls3D` pass).

`<root>/knip.json`, `<root>/tsconfig.json` and `packages/3d/tsconfig.build.json` do not change in M4: no package
and no entry is new.

Verify: CAM-1 to CAM-9.

### M4-2: the spring arm

Adds: `src/features/{camera-collision,spring-arm}/**`, `tests/features/{camera-collision,spring-arm}/**`,
`tests/lib/world.ts` (a fake `WorldQuery3D` over boxes, in plain TypeScript).

Changes: `src/scene.ts`, `tests/architecture.test.ts`; `<root>/scripts/check-line-budgets.ts`,
`<root>/tests/scripts/check-line-budgets.test.ts`.

Verify: CAM-10 to CAM-13.

### M4-3: the over-the-shoulder camera

Adds: `src/features/{camera-feel,shoulder-camera}/**`, `tests/features/{camera-feel,shoulder-camera}/**`,
`tests/fixtures/camera-yard/**` (a yard with walls, a ramp and M3's capsule, in code),
`tests/features/shoulder.spec.ts`; `packages/core/src/features/motion/motion.ts`,
`packages/core/tests/features/motion/motion.test.ts`;
`packages/physics/tests/features/queries/arm.test.ts` (the arm on Rapier's `worldQuery3D()`).

Changes: `src/scene.ts`, `tests/architecture.test.ts`; `packages/core/src/index.ts`,
`packages/core/tests/architecture.test.ts` (`motion` after `context`);
`packages/create-automata/template-3d/{src/game.ts,public/config/controls.json}` (the shoulder camera and the five
actions), `packages/create-automata/tests/` (the 3D template has the five actions);
`<root>/scripts/check-line-budgets.ts`, `<root>/tests/scripts/check-line-budgets.test.ts`,
`<root>/scripts/preview.ts` and `<root>/tests/scripts/preview.test.ts` (`<folder>/camera`),
`<root>/docs/superpowers/features.md` (rows for the shoulder camera, look input and the camera settings);
`<root>/playwright.config.ts` (the new browser test joins the 3D projects).

Verify: CAM-14 to CAM-27.

### M4-4: touch look and Less motion in the shell

Adds: `packages/shell/src/features/look-drag/drag.ts`, `packages/shell/src/features/motion-port/motion.ts`,
`packages/shell/tests/features/{look-drag,motion-port}/**`, `tests/features/touch-look.spec.ts`.

Changes: `packages/shell/src/features/pointer/pointer.ts` (it calls `look-drag`),
`packages/shell/tests/features/pointer/**`, `packages/shell/src/features/play-input/input.ts` (the reader's
`lockLost`) and its test under `packages/shell/tests/features/play-input/`,
`packages/shell/src/features/startup/startup.ts` (it starts `motion-port`), `packages/shell/tests/parts.ts`,
`packages/shell/tests/architecture.test.ts`; `<root>/tests/scripts/check-line-budgets.test.ts` (a planted file over
`shell/look-drag`), `<root>/docs/superpowers/features.md` (touch look);
`<root>/playwright.config.ts` (the new browser test joins the 3D projects).

Verify: CAM-28 to CAM-32.

### M4-5: aim help, headless

Adds: `src/features/{aim-help,camera-scene}/**`, `tests/features/{aim-help,camera-scene}/**`,
`tests/fixtures/aim-range/**` (three targets and a wall, in code and as a scene). `camera-scene` holds only the
`aimTarget3D` component and `aimTargets3D` in this unit.

Changes: `src/features/shoulder-camera/**` (step 1 calls it), `src/scene.ts`, `tests/architecture.test.ts`; M1-2's 3D
check file under `packages/tools/src/features/check/` (the `aimTarget3D` component);
`<root>/scripts/check-line-budgets.ts`, `<root>/tests/scripts/check-line-budgets.test.ts`,
`<root>/docs/superpowers/features.md` (aim help).

Verify: CAM-33 to CAM-39.

### M4-6: the aim help slider (waits on mockup A)

Adds: `packages/shell/src/features/aim-help/aim.ts`, `packages/shell/tests/features/aim-help/aim.test.ts`,
`packages/shell/tests/journeys/aim-help.spec.ts`.

Changes: `packages/shell/src/features/settings/settings.ts`, `packages/shell/src/features/setting-names/names.ts`,
`packages/shell/src/features/formats/formats.ts` (`has-aim`), `packages/shell/src/features/shows/shows.ts`,
`packages/shell/src/features/screens/Screen.svelte` (`aim` in what its rows show by),
`packages/shell/src/features/host/host.ts` and `packages/shell/src/features/make-host/make-host.ts` (`host.aim`),
`packages/shell/src/features/startup/startup.ts`, `packages/shell/messages/{en,es,pt,ja,zh,ko}.json` (`aimHelp`),
`packages/shell/tests/parts.ts`, `packages/shell/tests/architecture.test.ts`;
`packages/create-automata/template-3d/public/screens/` (the row in the starter's Controls screen);
`tests/fixtures/aim-range/**` (`"aimHelp": true` and the `command` handler).

Verify: CAM-40 to CAM-44.

### M4-7: 3D sound

Adds: `packages/core/src/features/audio-3d/position-3d.ts`,
`packages/core/tests/features/audio-3d/position-3d.test.ts`; `src/features/frame-hooks/**`,
`tests/features/frame-hooks/**`, `tests/features/sound.spec.ts`;
`packages/shell/tests/features/heard-sounds/heard.test.ts`.

Changes: `packages/core/src/features/audio/{audio,position}.ts` (`bearing` on `Heard`, the 3D listener in
`playQueued`), `packages/core/src/index.ts`, `packages/core/tests/architecture.test.ts` (`audio-3d` right below
`audio`); `packages/shell/src/features/heard-sounds/heard.ts`; `src/features/stage/**` (one call),
`src/index.ts`, `tests/architecture.test.ts` (`frame-hooks` right below `stage`);
`<root>/scripts/check-line-budgets.ts` (core's `audio-3d`, 3D's `frame-hooks`),
`<root>/tests/scripts/check-line-budgets.test.ts`, `<root>/docs/superpowers/features.md` (3D sound);
`<root>/playwright.config.ts` (the new browser test joins the 3D projects).

Verify: CAM-45 to CAM-52.

### M4-8: the compass, headless

Adds: `packages/core/src/features/facing/facing.ts`, `packages/core/tests/features/facing/facing.test.ts`;
`packages/extensions/src/features/compass/{compass,entry,schema}.ts`,
`packages/extensions/tests/features/compass/**`; `tests/features/facing.spec.ts`.

Changes: `packages/core/src/index.ts`, `packages/core/tests/architecture.test.ts` (`facing` after `context`);
`src/features/frame-hooks/**` (it calls `faceFrom`), `tests/fixtures/camera-yard/**` (its page reports the shot's
yaw and `host.facing()`); `packages/shell/src/features/host/host.ts` and
`packages/shell/src/features/make-host/make-host.ts` (`host.facing`);
`packages/extensions/src/entries/{goals,catalog}.ts` (two lines), `packages/extensions/README.md`,
`packages/extensions/tests/architecture.test.ts` (`compass` above `maps`);
`<root>/scripts/check-line-budgets.ts` (the `compass` part), `<root>/tests/scripts/check-line-budgets.test.ts`;
`<root>/playwright.config.ts` (the new browser test joins the 3D projects).

Verify: CAM-53 to CAM-59.

### M4-9: the compass bar (waits on mockup B)

Adds: `packages/extensions/src/features/ui-compass/{Compass.svelte,entry.ts}`,
`packages/extensions/tests/features/ui-compass/**`, `tests/features/compass.spec.ts`.

Changes: `packages/extensions/src/entries/ui/goals.ts` (one line),
`packages/extensions/tests/architecture.test.ts`, `packages/shell/messages/{en,es,pt,ja,zh,ko}.json` (the four
letters); `tests/fixtures/camera-yard/**` (a goal, a pin and the compass item);
`<root>/scripts/check-line-budgets.ts` (the `ui-compass` part), `<root>/tests/scripts/check-line-budgets.test.ts`,
`<root>/docs/superpowers/features.md` (the compass);
`<root>/playwright.config.ts` (the new browser test joins the 3D projects).

Verify: CAM-60 to CAM-65.

### M4-10: the orbit camera

Adds: `src/features/{wall-fade,orbit-camera}/**`, `tests/features/orbit-camera/**`,
`tests/fixtures/orbit-room/**` (a room with a pillar tagged `keep` and four walls), `tests/features/orbit.spec.ts`.
`wall-fade` holds only its types and an empty list in this unit.

Changes: `src/scene.ts`, `tests/architecture.test.ts`; `<root>/scripts/check-line-budgets.ts`,
`<root>/tests/scripts/check-line-budgets.test.ts`, `<root>/scripts/preview.ts` and
`<root>/tests/scripts/preview.test.ts` (`<folder>/orbit`), `<root>/docs/superpowers/features.md` (the orbit camera);
`<root>/playwright.config.ts` (the new browser test joins the 3D projects).

Verify: CAM-66 to CAM-73.

### M4-11: the whole-wall fade

Adds: `src/features/fade/**`, `tests/features/{wall-fade,fade}/**`, `tests/features/fade.spec.ts`.

Changes: `src/features/wall-fade/**` (the rule), `src/features/orbit-camera/**` (its sweep skips what fades),
`src/features/camera-scene/**` and its tests (`fadeable3D`),
`src/features/{backend,backend-webgpu,backend-webgl2}/**` (`drawFaded`), `src/features/draw/**` (the `fade`
option), `src/features/frame-hooks/**`, `tests/lib/reference-backend.ts`, `src/index.ts`,
`tests/architecture.test.ts`; `tests/fixtures/orbit-room/**`; `<root>/scripts/check-line-budgets.ts`,
`<root>/tests/scripts/check-line-budgets.test.ts`, `<root>/docs/superpowers/features.md` (the fade);
`<root>/playwright.config.ts` (the new browser test joins the 3D projects).

Verify: CAM-74 to CAM-81.

### M4-12: the photo camera, headless

Adds: `src/features/{photo-filters,photo-camera}/**`, `tests/features/{photo-filters,photo-camera}/**`.

Changes: `src/scene.ts`, `tests/architecture.test.ts`; `<root>/scripts/check-line-budgets.ts`,
`<root>/tests/scripts/check-line-budgets.test.ts`.

Verify: CAM-82 to CAM-86.

### M4-13: the photo pass and the port

Adds: `src/features/{photo-pass,photo-port}/**`, `tests/features/{photo-pass,photo-port}/**`,
`tests/lib/reference-photo.ts`, `tests/features/photo-pass.spec.ts`;
`packages/core/src/features/photo-port/photo.ts`.

Changes: `packages/core/src/features/stage/stage.ts` (`Stage.photo`), `packages/core/src/index.ts`,
`packages/core/tests/architecture.test.ts` (`photo-port` right below `stage`);
`src/features/{backend,backend-webgpu,backend-webgl2}/**` (`filterColour`), `src/features/frame-hooks/**`,
`src/features/stage/**` (it offers `photo`), `tests/lib/reference-backend.ts`, `src/index.ts`,
`tests/architecture.test.ts`; `<root>/scripts/check-line-budgets.ts` (core's `photo-port` part, 3D's two),
`<root>/tests/scripts/check-line-budgets.test.ts`;
`<root>/playwright.config.ts` (the new browser test joins the 3D projects).

Verify: CAM-87 to CAM-94.

### M4-14: `Shell.svelte` split

Adds: `packages/shell/src/features/root-input/input.ts`, `packages/shell/tests/features/root-input/input.test.ts`.

Changes: `packages/shell/src/features/root/Shell.svelte`, `packages/shell/tests/parts.ts`,
`packages/shell/tests/architecture.test.ts` (`root-input` right below `root`);
`<root>/tests/scripts/check-line-budgets.test.ts` (a planted file over `shell/root-input`).

Verify: CAM-95 to CAM-97.

### M4-15: photo mode (waits on mockup C)

Adds: `packages/shell/src/features/photo-mode/mode.ts`, `packages/shell/src/features/photo-input/input.ts`,
`packages/shell/src/features/photo-save/save.ts`, `packages/shell/src/features/photo-panel/PhotoPanel.svelte`,
`packages/shell/tests/features/{photo-mode,photo-input,photo-save}/**`,
`packages/shell/tests/journeys/photo.spec.ts`.

Changes: `packages/shell/src/features/pause-holders/holders.ts` (`photo`),
`packages/shell/src/features/root/Shell.svelte`, `packages/shell/src/features/root-input/input.ts`,
`packages/shell/src/features/formats/formats.ts` (`does: "photo"`, `can-photo`),
`packages/shell/src/features/shows/shows.ts`, `packages/shell/src/features/screens/Screen.svelte`,
`packages/shell/src/features/host/host.ts`, `packages/shell/src/features/make-host/make-host.ts`,
`packages/shell/src/features/play/session.ts`, `packages/shell/src/features/strip/strip.ts`,
`packages/shell/messages/{en,es,pt,ja,zh,ko}.json`, `packages/shell/tests/parts.ts`,
`packages/shell/tests/architecture.test.ts`;
`packages/create-automata/template-3d/public/screens/pause.json` (the Photo row),
`packages/create-automata/tests/`; `<root>/scripts/check-line-budgets.ts` is read through `parts.ts` and does not
change; `<root>/tests/scripts/check-line-budgets.test.ts`, `<root>/docs/superpowers/features.md` (photo mode).

Verify: CAM-98 to CAM-109.

### M4-16: the rail camera and cameras in the scene file

Adds: `src/features/{rail,rail-camera}/**`, `tests/features/{rail,rail-camera}/**`,
`tests/fixtures/three-cameras/{scene.json,scene.ts}` (a yard, a hall with a rail and a room, the same scene twice).

Changes: `src/features/camera-scene/**` and its tests (`camera3D`, `rail3D`, the cameras of a scene, the link
check), `src/scene.ts`, `tests/architecture.test.ts`; M1-2's 3D check file under `packages/tools/src/features/check/`
(`cameraComponents3D` and the link check); `<root>/scripts/check-line-budgets.ts`,
`<root>/tests/scripts/check-line-budgets.test.ts`, `<root>/docs/superpowers/features.md` (the rail camera).

Verify: CAM-110 to CAM-116.

### M4-17: camera areas, blends and cuts

Adds: `src/features/{camera-blend,camera-director}/**`, `tests/features/{camera-blend,camera-director}/**`,
`tests/features/cameras.spec.ts`; `packages/physics/tests/features/queries/camera-areas.test.ts`.

Changes: `src/scene.ts`, `tests/architecture.test.ts`, `tests/fixtures/three-cameras/**`;
`<root>/scripts/check-line-budgets.ts`, `<root>/tests/scripts/check-line-budgets.test.ts`,
`<root>/scripts/preview.ts` and `<root>/tests/scripts/preview.test.ts` (`<folder>/cameras`),
`<root>/docs/superpowers/features.md` (camera areas and blends);
`<root>/playwright.config.ts` (the new browser test joins the 3D projects).

Verify: CAM-117 to CAM-124.

The public examples for `17`, `18`, `18a` and `19` land in the Examples repository after the 3D package's first
publish, one example a thing. They are not units of this repository.

## Acceptance criteria

Each is a test or a measured number, and each belongs to exactly one unit. "Node" is `bun test`. "Browser" is
Playwright on software WebGL2 and, for the criteria marked both, software WebGPU with `--enable-unsafe-webgpu`.
"Hash" is core's state hash. "Twice" means two runs from the same seed and inputs. "Three profiles" are the phone,
tablet and computer profiles.

**M4-1, look input and the camera settings**

- **CAM-1.** Node: `bun scripts/check-line-budgets.ts` prints a row for `core/mouse-input` and for each of the four
  3D parts, none over its budget; `core/input` prints 750 as its budget and fewer lines than before.
- **CAM-2.** Node: `packages/3d/package.json` lists only `@automataframework/core` and `zod` under `dependencies`,
  and no `package.json` in the repository names `@pmndrs/klipp` under any heading.
- **CAM-3.** Node: no file under the 18 Node-safe camera parts calls `Math.sin`, `Math.cos`, `Math.tan`,
  `Math.atan2`, `Math.acos`, `Math.asin`, `Math.exp`, `Math.pow` or `Math.hypot`, and none has a module-level
  `let` or `var` or a module-level collection that is written to. The test reads the source, names the line, and
  runs in every later unit over the parts that exist.
- **CAM-4.** Node: every existing reader test passes untouched after `listenToMouse` moves, and a click, a scroll
  and a pinch read as before.
- **CAM-5.** Node, with a fake `InputEnv`: three movements of the locked pointer between two reads are read once as
  their sum, divided by 100, and the next read is 0; movement while the pointer is not locked reads 0. `reader.nudge`
  adds to the same amount: two nudges before a read are read once as their sum. A `pointerdown` on the picture in play
  asks for the lock when its `pointerType` is `mouse` and a seat binds `move`. A `touch` or `pen` one, a bare
  `mousedown` and a canvas with no `requestPointerLock` ask for nothing and throw nothing. A lock promise that rejects
  leaves no unhandled rejection, and `inPlay(false)` lets the lock go. A lock that ends with no release by the reader
  calls `lockLost` once, and the reader's own release on `inPlay(false)` calls it never.
- **CAM-6.** Node: `touchLook` naming a missing action, a button as `drag` or a stick as `doubleTap` is refused
  with the line. A controls file without `touchLook` reads as before.
- **CAM-7.** Node: `cameras3D(data)` and the same `cameras.json` give the same settings, and a field left out takes
  its default. Each bad number of [the camera settings](#the-camera-settings-in-code-and-in-json) is refused in
  one sentence, by `automata check` with the file and the line and by a throw in code.
- **CAM-8.** Node: `forward3D` at yaw 0, 90, 180 and -90 is north, east, south and west within `1e-12`; the
  shorter way from 170 to -170 is 20 degrees. With `deadZone` 0.25 a push of 0.25 reads 0 and a push of 1 reads 1;
  `flipVertical` changes the sign of the up channel on all three channels and of nothing else.
- **CAM-9.** Node: `controls3D` passes core's `controlsSchema`; `missingControls3D` names each missing action; the
  planted names in `tests/dimension-names.test.ts` are refused and let through as written.

**M4-2, the spring arm**

- **CAM-10.** Node: with nothing behind the pivot the arm is at far, 6 m. With a wall 4 m behind it is at middle
  on the same tick, and the camera's place is never past `clear - armRadius`, at every tick of a 600-tick walk
  along the wall.
- **CAM-11.** Node: with `clear` at 3.6 m, 0.1 m past the middle line, a camera that was at near stays at near;
  at 3.9 m it steps out to middle; with nothing hit it goes to far whatever it was.
- **CAM-12.** Node: the arm's length shrinks on the tick the wall arrives and grows back through the spring,
  never by more in a tick than the spring allows. Twice gives the same bits.
- **CAM-13.** Node: `cameraSweep3D` asks only the mask it is given and skips the bodies it is given; the arm's sweep
  skips `target.body`, so a target standing inside its own body's shape does not pull the arm in; with `query` null
  the arm is at far.

**M4-3, the over-the-shoulder camera**

- **CAM-14.** Node: a full stick push for one second turns the yaw by `stickSpeed` within one tick's turn, after
  the `speedUp` ramp; letting go, the turn eases to 0 in `stickSpeed / slowDown` seconds and not on the same tick.
- **CAM-15.** Node: a stick resting at 0.15 turns nothing for 600 ticks. A drag of 100 pixels turns `dragSpeed`
  degrees on that tick, and a mouse move of 100 pixels `mouseSpeed` degrees.
- **CAM-16.** Node: `pitch` stops at `pitchLow` and `pitchHigh`, and `yaw` stays between -180 and 180 over ten
  full turns.
- **CAM-17.** Node: after `recenter` the yaw is the target's facing on tick 18 exactly and not before, by the
  shorter way; a look input on tick 9 stops it where it is.
- **CAM-18.** Node: while the target walks 0.3 m to each side inside the middle box the follow point does not
  change by one bit; walking 1 m out of it moves the follow point by 0.6 m.
- **CAM-19.** Node: on M3's steps fixture the follow point's height never changes by more in a tick than the
  spring allows; a 0.8 m jump on flat ground does not move it, and a 3 m fall does.
- **CAM-20.** Node: at 5 m/s the pivot leads by 1 m within 0.05 after one second and never by more than
  `leadMost`; at rest it returns to no lead.
- **CAM-21.** Node: `widen` is 0 at 5 m/s, within 0.5 of 15 after two seconds at 7.5 m/s, and never over 15 with
  `input.widen` 10 added. A landing at 12 m/s kicks `dip` to -0.25 and one at 5 m/s does not.
- **CAM-22.** Node: `shoulderShot3D` with `motion` 0 adds `widen` and `dip`; with 1 and with 2 its field of view
  is `fieldOfView` and its height has no dip. A recorded play gives the same hash at every tick with `setMotion`
  at 0 and at 2.
- **CAM-23.** Node: `moveDirection3D` of a push up is `forward3D` on the flat for eight yaws, and a push right is
  a quarter turn to its right.
- **CAM-24.** Node: a recorded 600-tick play of the yard fixture, with all three look channels and a re-center,
  replays to the same hash; a save at tick 300 loaded and played on ends at the same hash; a rollback of 8 ticks
  played forward again does too. The built 2D test game holds no module from the camera parts.
- **CAM-25.** Node, in `packages/physics`: on Rapier's `worldQuery3D()` the arm steps in at the yard's wall on the
  tick CAM-10's fake world put it, and the camera's place is in front of the wall.
- **CAM-26.** Browser, three profiles: in the camera fixture the capsule walks by the stick and the camera
  follows; shots at 0.5 s and 3 s differ; with the capsule's back to a wall `readTargets3D()` gives the capsule's
  owner under the middle of the part always seen.
- **CAM-27.** Node: the 3D starter's controls file has the five actions, its game passes `automata check`, and
  `core/rest` prints a count inside 2,100.

**M4-4, touch look and Less motion in the shell**

- **CAM-28.** Node, with fake pointer events: a finger that no control took, moved 30 pixels and then 20, calls
  `reader.nudge` with `[0.3, 0]` and then `[0.2, 0]`, once a move and never once a frame. So the read of the next tick
  is `[0.5, 0]` with one frame or with four frames between the two ticks, and the read after it is 0. A finger a touch
  control took, a mouse and a pen nudge nothing.
- **CAM-29.** Node, with an injected clock: two taps 0.25 s apart press `doubleTap` for one read; 0.35 s apart, or
  40 pixels apart, or with a drag between, they do not.
- **CAM-30.** Node: `motion-port` calls `setMotion` once at start with the setting's level and once on each change.
  The `lockLost` that `play-input` hands the reader makes the pause once while the view is `play` and nothing on any
  other view. With a fake reader that holds a lock, opening a game screen and starting talk each call `inPlay(false)`,
  the lock is let go, `lockLost` is not called and Pause does not open. `shell/pointer` and `shell/play-input` print
  counts inside 100 and 80.
- **CAM-31.** Browser, phone and tablet profiles: a drag on the free part of the picture turns the camera, the
  same drag begun on the stick does not, and a double tap puts the camera behind the capsule within 0.4 s.
- **CAM-32.** Browser: with Less motion at 2 in the shell's settings, a sprint does not change the shot's field
  of view (read from `window.__automata3D`), and with it at 0 it does.

**M4-5, aim help, headless**

- **CAM-33.** Node: the same mouse deltas, played over a target and over empty ground, give the same yaw and
  pitch at every tick, bit for bit, at `aimStrength` 1.
- **CAM-34.** Node: the same stick push takes more ticks to cross a target than to cross the same angle of empty
  ground, and the count grows with `aimStrength`; the same is true of the same drag.
- **CAM-35.** Node: with the stick pushed past a target the yaw leans toward it by no more than
  `leanSpeed * strength` degrees a second and never passes it; with every channel at rest for 600 ticks the camera
  does not move by one bit, target or no target.
- **CAM-36.** Node: with `aimStrength` 0, and with no targets, the camera's state is the one from a build of the
  rule without aim help, bit for bit, over a recorded play.
- **CAM-37.** Node: a target behind a wall, past `range`, or behind the camera does nothing. Of two targets the
  one nearer the forward wins, and a tie goes to the lower id, twice.
- **CAM-38.** Node: `cameraCommand3D` sets `aimStrength` from `camera.aim-help` and returns false for any other
  command. A play recorded with the command on tick 40 replays to the same hash, and the strength changes on tick
  40 in the replay.
- **CAM-39.** Node: `aimTargets3D` lists the objects with `aimTarget3D` in the resolved order, the same from the
  code scene and the JSON scene.

**M4-6, the aim help slider**

- **CAM-40.** The mockup of the row at real device sizes is approved by the owner before the unit starts, and the
  pull request shows each changed screen beside its board, within the 8 px rule.
- **CAM-41.** Browser: the row is under Controls in a game whose controls file has `"aimHelp": true` and is not
  there without it; the slider reads Off at 0 and steps by 10.
- **CAM-42.** Node: when play starts or comes back and the setting differs from what the round was sent,
  `host.game.command('camera.aim-help', { strength })` is called once, and not when it is the same.
- **CAM-43.** Browser: a round played with the slider at Off and then at 100 gives a recording whose replay shows
  the same camera at every tick, whatever the viewer's own setting is.
- **CAM-44.** Browser, in a real example's 212 px box at 640 by 360, in `en` and `es`, at Normal and Bigger text 2
  with the dyslexia letters: the row's words stay whole and nothing is clipped. A keyboard-only and a gamepad-only
  walk reach and move the slider. `shell/settings`, `shell/shows`, `shell/formats` and `shell/screens` print
  counts inside their budgets.

**M4-7, 3D sound**

- **CAM-45.** Node: a sound 5 m to the listener's right has a pan of 0.8, one to the left -0.8, one straight ahead
  0 and one at the listener's own place 0. Gain is 1 at 2 m, 0 at 30 m and 0.5 at 16 m.
- **CAM-46.** Node: `bearing` for a sound to the right, behind, to the left and ahead is 0, `π / 2`, `π` or `-π`, and
  `-π / 2`, in radians within `1e-9`. `lift` is `above` for a sound 45 degrees up, `below` for 45 down and left out at
  20 degrees; a `lift` the game gave wins.
- **CAM-47.** Node: a recorded play with sounds at `position3D` gives the same hash at every tick with
  `listenFrom3D` called every frame, with it never called, and with the 2D listener set.
- **CAM-48.** Node: `listenFrom3D` in one context is not taken by another, and `takeListener3D` gives it once.
  `hasListener3D` is false at first, true after `listenFrom3D` and false again after `takeListener3D`.
- **CAM-49.** Node: `heardSounds` given a `Heard` with a `bearing` uses it and says "ahead", "behind", "left" and
  "right" for the four of CAM-46; given one without, its output is what it was. `core/audio`, `shell/sound`,
  `shell/sound-marks` and `shell/heard-sounds` print counts no larger than 550, 199, 111 and 100.
- **CAM-50.** Browser, with a recording `AudioContext`: a sound to the camera's left is louder in the left channel
  and one to its right in the right; turning the camera half round swaps them.
- **CAM-51.** Browser: with the game never calling `listenFrom3D`, the listener taken each frame is the camera of the
  last shot. On a frame where the game's `draw` calls it, the listener taken is the game's, and on the next frame,
  with no call, it is the camera again.
- **CAM-52.** Browser: a marked sound behind and above the camera shows its mark at the bottom of the ring with
  the "above" badge, and the saved video's mix of that replay has the sound on the side it played.

**M4-8, the compass, headless**

- **CAM-53.** Node: `faceFrom` in one context is not read by another; `takeFacing` gives the last one set; it is
  not in the state and changes no hash.
- **CAM-54.** Node: facing north, a mark due east has `share` 1 and is `on`; a mark due north has `share` 0; a
  mark south-west is pinned `left` and one south-east `right`; a mark at the camera's own place is `on` at 0.
- **CAM-55.** Node: the four letters are at -1, 0 and 1 facing north with south pinned; turning to 90 puts east
  at 0. Two marks nearer than `gap` become one place with `more` 1, the nearer one's.
- **CAM-56.** Node: `flatPlace` of a `Vector3D` is its `x` and `z`; a pin at a map point comes back to the world
  place M3's `fromMap2D` gives for the same `origin3D` and `scale`.
- **CAM-57.** Node: the `compass` extension is in the catalog, needs `goals`, and `automata check` refuses a
  compass item whose `map` names no map file, and a game that lists `compass` without `goals`.
- **CAM-58.** Node: `extensions/rest` prints 249 of 250, the budgets `extensions/goals` and `extensions/maps` print
  the counts the base had, and `packages/extensions/package.json` is unchanged.
- **CAM-59.** Browser: in the camera fixture `host.facing()` reads the yaw `window.__automata3D` reports, within
  1 degree, while the camera turns.

**M4-9, the compass bar**

- **CAM-60.** The mockup of the bar at real device sizes is approved by the owner before the unit starts, and the
  pull request shows each changed screen beside its board, within the 8 px rule.
- **CAM-61.** Browser, three profiles: the bar is in the HUD's `top` slot; turning the camera slides the letters
  the other way; a goal ahead is on the bar and a goal behind sits at the end on its side.
- **CAM-62.** Browser: the bar is not shown at rest, shows for 3 s after `compass.turned`, `goal.changed` and
  `hud.peek`, and stays under the HUD mode Always on.
- **CAM-63.** Node: `git diff --stat` of the unit over `packages/shell/src/features/{hud,play-overlays}` is
  empty, and `extensions/rest` prints 250 of 250.
- **CAM-64.** Browser, in a real example's 212 px box at 640 by 360, in `en` and `es`, at Normal and Bigger text 2
  with the dyslexia letters: the bar's letters stay whole, it does not cover Pause or the goal line, and the
  uncovered rectangle counts it as part of the one top band.
- **CAM-65.** Browser: with audio muted the bar alone tells which way the goal is, and a screen reader hears the
  goal's side from the goal marks as today; the bar adds no second announcement.

**M4-10, the orbit camera**

- **CAM-66.** Node: with defaults the camera is 5 m from the pivot, 20 degrees above level, at yaw 0, with a
  field of view of 75. Each of the six numbers set in `cameras.json` is the one used.
- **CAM-67.** Node: a full push for one second turns the yaw 114.6 degrees within one tick's turn, after the `speedUp`
  ramp. With `playerTurns` false no channel turns it; with `lockYaw` only the pitch moves and with `lockPitch` only
  the yaw.
- **CAM-68.** Node: `orbitCamera3D(data)` refuses, each in one sentence with the field and the fix: a `distance`
  of 0, a negative one, `NaN`, `Infinity`, a `pitch` of 95, a `fieldOfView` of 200, a `turnSpeed` of -1, a string
  where a number goes and an unknown field. `automata check` prints the same with the file and the line.
- **CAM-69.** Node: with a pillar tagged `keep` between the camera and the player the camera comes in to the
  pillar's near side on that tick and eases back out when it is clear, never passing through it.
- **CAM-70.** Node: a recorded 600-tick play in the orbit room replays to the same hash, and a save at tick 300
  loaded and played on ends at the same hash.
- **CAM-71.** Node, in `packages/3d`: the orbit and the shoulder camera given the same look input use the same
  ease to a stop, and `recenter` puts the orbit behind the player in 18 ticks.
- **CAM-72.** Browser, three profiles: in the orbit fixture the camera circles the capsule by the stick, by a
  drag and by the mouse; shots at 0.5 s and 3 s differ.
- **CAM-73.** Reported, not gated: the orbit's follow speed and pitch stops beside the old template's, or "the
  template's settings were not available" (F9).

**M4-11, the whole-wall fade**

- **CAM-74.** Node: `fadeable3D` lists a fixed wall's path and neither a dynamic box's nor that of an object tagged
  `keep`, the same from the code scene and the JSON scene. With that list handed in, a fixed wall between the camera
  and the player is in the blockers and its whole object path is the key, and the dynamic box and the `keep` object
  pull the camera in instead. Two walls in the way are both in. With no list handed in nothing fades.
- **CAM-75.** Node: a blocker's weight goes from 1 to 0 in 12 equal steps; it stays 0 while it blocks and for 6
  ticks after, then rises in 12 steps and leaves the record at 1. The record's keys are sorted, and a save in the
  middle of a fade loads to the same end and hash.
- **CAM-76.** Node, on the reference backend: a closed box wall at weight 0.5 in front of the player leaves the
  player's owner and the player's depth on the pixels they share, and a colour and lit value within 1 of 255 of the
  mean of the wall's near face and the player. Every pixel of the wall is blended once: where its front and back faces
  overlap, the weight read from the colour is 0.5 and not 0.75. The wall's own pixels beside the player keep the owner
  and depth of what is behind them, and where a solid box stands in front of the wall the box's pixels are unchanged.
- **CAM-77.** Browser, both backends: `readTargets3D()` of the same frame matches the reference within M1's tolerance,
  with the colour within 2 of 255 on blended pixels, and the two backends agree on owner and packed depth on every
  pixel that is not an edge. The WebGL2 run turns on no extension, and neither run makes the scratch depth texture in
  a frame that fades nothing.
- **CAM-78.** Browser, both backends: a frame with every weight at 1 gives the targets a frame with no `fade`
  option gives, value for value, and a frame with the wall at 0 gives the targets of the scene without the wall.
- **CAM-79.** Browser, both backends, under `automataLook3D`: with the wall at 0.5 the frame has no ink on the wall's
  edge and an unbroken outline round the player behind it. The whole wall changes, not a hole in it: every wall pixel
  away from the player has the same blend weight, read from the colour, for a closed mesh wall and for a wall of
  overlapping solid splats.
- **CAM-80.** Node: with `motion` 1 or 2 a weight under 1 is drawn as 0 and a weight of 1 as 1, and the state's
  weights are the same as with `motion` 0.
- **CAM-81.** Browser: in the orbit fixture, walking behind a wall fades the whole wall out in about 0.2 s and back in
  when the player comes out; shots are shown in the pull request. A splat piece fades the same way, with no brighter
  patch where its splats overlap.

**M4-12, the photo camera, headless**

- **CAM-82.** Node: the photo camera starts at the shot it is given. Flying forward for one second moves it 3 m
  along its flat forward, and `rise` moves it up.
- **CAM-83.** Node: it never leaves the ball of 6 m round the anchor, from any direction, over 1,000 fixed
  pushes, and it slides along the ball instead of stopping.
- **CAM-84.** Node: flown at a wall it stops `armRadius` short of it and never has its place on the far side,
  over 1,000 fixed pushes in the orbit room; a wall that fades for the orbit camera still stops it.
- **CAM-85.** Node: `roll` 90 turns `up3D` a quarter round the forward within `1e-9`; each of the six settings is
  brought inside its range by the port's `set` sum, and an unknown filter is refused.
- **CAM-86.** Node: the six filter tables are six distinct tables, `none` leaves a colour as it is, `mono` gives
  equal red, green and blue, and exposure 1 doubles a colour and stops at 1.

**M4-13, the photo pass and the port**

- **CAM-87.** Browser, both backends, and Node: with targets filled by `writeTargets`, the photo pass's output, read
  as the `colour` of `readTargets()` while the filter is current, matches its reference twin within 1 of 255 a
  channel, for each filter, for exposure -2, 0 and 2, and for focus strength 0, 0.5 and 1. Depth and owner are
  unchanged, value for value. With no filter current, `readTargets()` returns the colour target's own bytes, as M1's
  does.
- **CAM-88.** Browser, both backends: with focus on a near box, the box's pixels are unchanged and a far wall's
  are blurred; the near box's colour does not bleed onto the wall beside it by more than 1 of 255.
- **CAM-89.** Browser, both backends, under `automataLook3D`: every pixel of a frame with depth of field, a
  filter and exposure 1 is one of the 56 colours or the ink, and the outline is where it is with the pass off.
- **CAM-90.** Browser, both backends: with photo mode closed the frame equals the frame of a build without the
  pass, pixel for pixel, and the pass's program is not run (counted in the backend's stats).
- **CAM-91.** Browser: the frame's passes run in the order solid, fade, photo, look: a wall at weight 0.5 is blurred
  with what is behind it, read from the `colour` of `readTargets()` after the photo pass and before the look.
- **CAM-92.** Browser: `stage.photo.open()` returns the six settings from the game's shot; while it is open the
  stage draws the photo camera's shot whatever the game's `camera3D` says; `close()` gives the game's back. The 2D
  stage has no `photo`.
- **CAM-93.** Browser: `capture()` returns the canvas's own size and pixels, with `pixelArt` true under
  `automataLook3D` and false under `plainLook3D`, and equal to `readFrame()` of the same frame.
- **CAM-94.** Node: a recorded play has the same hash whether photo mode was opened in its pauses or not.

**M4-14, `Shell.svelte` split**

- **CAM-95.** Every existing shell journey and golden passes untouched: keyboard-only and gamepad-only walks of
  the menu, Pause, a dialog, a replay and the controls screen.
- **CAM-96.** Node: `shell/root` prints fewer than 210 of 350 and `shell/root-input` a count inside 250; the
  architecture test passes with `root-input` right below `root`.
- **CAM-97.** Node, with fake stores: `createRootInput` gives the same command for each key and pad press in the
  play, screen, dialog, replay and capturing states as a table written from today's `Shell.svelte`.

**M4-15, photo mode**

- **CAM-98.** The mockup of photo mode at real device sizes is approved by the owner before the unit starts, and
  the pull request shows each changed screen beside its board, within the 8 px rule.
- **CAM-99.** Browser: the Photo row is on Pause in the 3D starter, is not there in a game whose `pause.json`
  does not list it, and is not there in a 2D game that lists it.
- **CAM-100.** Node, with fake holders: opening photo mode sets `photo` while `menu` is held, and leaving lets
  `photo` go while `menu` is still held, so `onGameResume`'s callback is never called between the two. Pressing
  Resume afterwards starts the 3-2-1 count once.
- **CAM-101.** Browser: no tick runs while photo mode is open (the state's `tick` is the same before and after),
  and the sound is held.
- **CAM-102.** Browser: in photo mode the HUD, the touch controls, the action hints, the saving sign, the pop-ups
  and the controls strip are not visible; with the panel hidden a screenshot of the page shows only the game's
  picture; one key, one pad button and one tap each bring the panel back; leaving shows Pause with its focus
  where it was.
- **CAM-103.** Browser, three profiles: the camera flies by keys, by the pad and by the touch sticks, and never
  leaves the ball or passes the wall of CAM-84; roll, field of view, focus distance, focus strength, exposure and
  each filter change the picture; shots are shown in the pull request.
- **CAM-104.** Browser: taking a picture saves a PNG whose pixels are `capture()`'s grown by a whole number with
  the longer side at most 1,920 under `automataLook3D`, and at the canvas's own size under `plainLook3D`; the
  panel is in neither. Share calls `navigator.share` with that file where it exists and the button is not there
  where it does not.
- **CAM-105.** Browser: with Less motion at 2 the panel appears with no move and the camera's look has no ease;
  every colour of the panel is a theme token (read from its computed style against the theme's values).
- **CAM-106.** Browser, in a real example's 212 px box at 640 by 360, in `en` and `es`, at Normal and Bigger text
  2 with the dyslexia letters: every word of the panel stays whole and no control is clipped or under 44 px on
  touch. Keyboard-only and gamepad-only walks reach every control with visible focus.
- **CAM-107.** Node: `shell/root`, `shell/pause-holders`, `shell/play`, `shell/strip`, `shell/host`,
  `shell/facade`, `shell/formats`, `shell/shows` and `shell/screens` each print a count inside the budget they
  had, and the four photo parts print counts inside theirs.
- **CAM-108.** Browser: a play recorded with two visits to photo mode replays to the same hash, and the saved
  replay shows no photo panel.
- **CAM-109.** Browser: leaving the page in photo mode, and Escape, B and the Back button each return to Pause;
  none of them resumes play.

**M4-16, the rail camera and cameras in the scene file**

- **CAM-110.** Node: `railPoint3D` passes through each point at its whole `along`; `nearestOnRail3D` of a place
  beside the middle of a straight rail is within 0.01 of it; a tie goes to the lower `along`. Twice gives the same
  bits.
- **CAM-111.** Node: as the target walks the hall the camera's `along` grows through the spring with no jump
  larger than the spring allows, including where the nearest place jumps from one end of a bend to the other.
- **CAM-112.** Node: the rail camera's shot looks at the target's head within 0.5 degrees while it moves; with
  `"aim": "fixed"` its direction never changes; the look input does not turn it.
- **CAM-113.** Node: `sceneKind3D({ components: cameraComponents3D })` accepts the three-camera scene, and with
  no components handed in the same file is refused, as M1's 3D-44 says.
- **CAM-114.** Node: `automata check` refuses, each with file, line and fix: a rail with one point, a `camera3D`
  whose `rail` names no object with `rail3D`, two default cameras, no default camera, a `mode` of `rail` with no
  `rail`, and an `aimTarget3D` with a radius of 0.
- **CAM-115.** Node: the three-camera scene in code and from JSON give the same cameras and rails in the same
  order, and a recorded play on the rail replays to the same hash from both.
- **CAM-116.** Node: a scene with `camera3D`, `rail3D` and `aimTarget3D` on its objects passes with all three
  handed in as `cameraComponents3D`, and `tools` prints a count inside 3,000.

**M4-17, camera areas, blends and cuts**

- **CAM-117.** Node: with the target in two camera regions the higher `priority` is active, then the lower id; in
  none, the default; with `query` null, the default.
- **CAM-118.** Node: two cameras 8 m apart blend over 36 ticks: the place and field of view are between the two
  at every tick, the direction has length 1 within `1e-9`, and tick 36 is the new camera's shot exactly.
- **CAM-119.** Node: two cameras 20 m apart cut: the next tick's shot is the new camera's, with no tick between.
- **CAM-120.** Node: an orbit camera that becomes active after a shoulder camera starts with its yaw, and its
  pitch brought inside the orbit's stops.
- **CAM-121.** Node: holding "up" through a cut, `camerasMoveYaw3D` is the old camera's yaw until the stick is at
  rest for one tick and the new camera's after; the capsule's world direction does not change across the cut.
- **CAM-122.** Node: a recorded play through all three cameras, with a blend and a cut, replays to the same hash;
  a save in the middle of a blend loads to the same end.
- **CAM-123.** Node, in `packages/physics`: with Rapier's `worldQuery3D()` the active camera changes on the tick
  the capsule's place enters a camera's region.
- **CAM-124.** Browser, three profiles: in the three-camera fixture the capsule walks from the yard into the
  hall and the room; shots at the blend's start, middle and end are shown in the pull request, and shots at 0.5 s
  and 3 s differ.

**Every unit.** `pnpm lint`, `pnpm knip`, `pnpm typecheck`, `pnpm test`, `pnpm build`, the line budgets and the
reached browser tests pass. A walk on a real phone, and for the units with a fixture on a machine with a real GPU
on each backend, is run and shown in the report, or written "not tested".

## Decisions taken under overnight auto-approval

For the owner to keep or overrule on waking. Each is reversible before its unit is built. "Owner" marks the six to
confirm, and F16 holds the three mockups.

| # | Decision | Why | To overrule |
|---|---|---|---|
| F1 | No camera library. `@pmndrs/klipp` is not used, and the arm, orbit, rail and blend are the framework's own sums. `dependencies` and `devDependencies` of every package are unchanged | #72's Klipp was a young package that pulled canary builds, ran in `draw` and kept its state outside the game's. A camera that movement follows must be in the state and bit-exact | Add Klipp back as a `dependency` of `@automataframework/3d` for the shot only; the yaw still has to stay in the state |
| F2 | Three look channels (`stick`, `drag`, `mouse`) as three recorded stick actions | Aim help must never reach a mouse, and a replay has to know which device turned the camera without asking the page | One `look` action and a device flag kept beside the inputs |
| F3 | The mouse turns the camera through a pointer lock, asked for only by a mouse press on the picture in play, and the shell pauses when the browser ends the lock | It is how a mouse turns a 3D camera in a browser. Escape ends a lock without telling the page, so pausing when the browser ends it is what keeps Escape pausing. The reader's own release, for a shop or talk, does not pause | **Owner:** say hold-and-drag instead, as #72 did. `move` then counts while a button is held, and nothing else changes |
| F4 | Look speed, flip and the dead zone are fields of the camera settings a game writes, not rows on a screen | Part 10 lists them as settings. Rows a player changes are new UI, need a mockup and must be recorded like the aim help strength | Queue the rows as a follow-up with their own mockup, sent as recorded commands |
| F5 | `listenToMouse` leaves `core/input` for a part of its own | `core/input` is at 745 of 750. Split, never raise | None inside the rule |
| F6 | The widening view and the landing dip are always in the state; Less motion only stops them reaching the shot | The other way a replay's hash would depend on a player's setting | Leave them out of the state and accept shots that depend on the frame rate |
| F7 | 3D sound uses the stereo panner that is there: a pan and a gain from the 3D sum, not a Web Audio `PannerNode` | `shell/sound` has one line left, and the saved video's mix reads the same pan and gain, so it stays right with no change. The row's test is "louder in the left channel" | **Owner:** ask for the `PannerNode`'s head model. It needs `shell/sound` split first and a second mix path for saved videos |
| F8 | `listenFrom3D` lives in a new core feature, `audio-3d`, not in the `audio` folder | A part of its own keeps `core/audio` at most 15 lines larger | Put `position-3d.ts` in `audio`: 493 plus about 70 is over 550 |
| F9 | The orbit's `turnSpeed` 2 is read as radians a second, and its follow speed and pitch stops are this spec's | The old template's files are not in this repository, as M3's D8 found | **Owner:** share the template's orbit settings, or say these stand. Only defaults change |
| F10 | A wall fades through an ordered second pass: each faded object's own depth first, then its colour once a pixel with a constant blend. Not a skip flag and not a dither | The row says "fades out whole". A direct blend would double where a closed mesh's faces or solid splats overlap. M1's solid pass and its one owner a pixel stay as they are, and both backends do it with no extension | Hide the wall at once with no pass: the `fade` option then only takes 0 and 1 |
| F11 | Every fixed blocker fades unless tagged `keep`; a `keep` or dynamic blocker pulls the camera in | A wall should not need marking to behave, and a pillar that must stay needs one word | Fade only objects tagged `fade` |
| F12 | "Keeping their angle" is read as two rules: a turned camera starts with the old one's yaw, and the walk direction keeps the old yaw until the stick rests | The row is one clause. This is what stops a player turning round on the spot at a cut | **Owner:** say which of the two is meant, or neither |
| F13 | The rail camera (M4-16) waits on the orbit camera, not on photo mode, though the roadmap has `19` wait on `18a` | It uses nothing of photo mode, and photo mode's UI waits on a mockup | Hold M4-16 until M4-15 |
| F14 | The compass is an extension, `compass`, exported from the `./goals` and `./ui/goals` entries | It needs goals, it is opt-in like every game piece (owner, 2026-12-19), and it fits `extensions/rest` at 250 of 250 with no new entry file | A package of its own, or its own entry after `rest` is split |
| F15 | The compass's goals are the markers the goal marks already read, and pins come through the item's `plane` | No second list of goals, and the compass stays free of the worlds package | Read goals from the goals file and take the plane from `environment3D` |
| F16 | Three mockups, each shown at real device sizes and approved before its unit: A, the aim help slider row; B, the compass bar; C, photo mode | The owner's rule for new UI. Each headless half is a unit of its own, so nothing else waits | **Owner:** approve each when shown |
| F17 | Photo mode stays on the Pause screen's view with a new `photo` holder, and hides the screen instead of leaving it | `menu` never lets go, so there is no 3-2-1 and no change to `onGameResume` or the flow | Make photo mode a flow place of its own |
| F18 | Depth of field, exposure and filters run before the look | Under `automataLook3D` a picture then keeps the grid and the 56 colours | Run them after the look, for `plainLook3D` only |
| F19 | A photo is saved as "Game only", with no "Whole screen / Game only" switch | Photo mode's whole point is a clean picture, and nothing else is on the page | **Owner:** ask for the switch; "Whole screen" would then include the panel |
| F20 | Photo mode's flying uses fixed keys and pad buttons, read by the shell | The game's reader is at rest while play is held, and the shell's menus already read keys and the pad this way | Let a game name photo actions in its controls file |
| F21 | `Shell.svelte` is split before photo mode, as a unit with no behaviour change | It is at 349 of 350. Split, never raise | None inside the rule |
| F22 | The fixtures are preview routes; the public examples follow the package's first publish | As M1 and M3 | Build the examples from the workspace |

## Boundaries

- Not in M4: cutscene cameras and skipping (`20`), lock-on, camera shake beyond the landing dip, zoom on the orbit
  camera, a first-person camera, split screen, player-facing rows for look speed and flip (F4), a `PannerNode`
  (F7), Beautify.
- No new package, no new runtime dependency and no new `devDependencies`.
- No budget that exists today, or that M1, M2 or M3 set, is raised.
- `Hud.svelte`, `PlayOverlays.svelte`, `SoundMarks.svelte` and `shell/sound` do not change by a line.
- No workflow, protection or `publish.yml` changes.
- Only the files each unit lists. `docs/queue.md`, the roadmap and the owner rules are updated outside feature
  branches, as the 2026-12-19 rule says.
- No private name, file or number from the owner's own builders or the old template is in this spec or in M4's
  code.

## Risks

- **Most of M1 to M3 is not built yet.** M0 and M1-1 are on `main`, and their names here are the built ones. The
  rest are taken from the three audited specs. Each M4 unit takes the names that land, and
  [What M4 builds on](#what-m4-builds-on) is the list to compare.
- **The line counts will move.** Every count in this spec is from the base commit. M1-2 to M3-12 add to the same
  parts before most M4 units start, so each unit counts again first, and splits and never raises.
- **Several shell parts are within a few lines of full.** The table of changed parts counts each one. A unit that
  finds a part has moved splits it and reports the split; it never raises a number.
- **The pointer lock can be refused** by a browser or a frame. The mouse then turns nothing, the trackpad's scroll
  and the keys still do, and M4-3's report says which browsers took the lock. Pausing when the browser ends the lock
  also pauses when the player leaves the window, which is wanted.
- **Software WebGPU in CI may lose its device.** A both-backend criterion then reports "not measured" for WebGPU,
  never a pass, as M1 says.
- **A blended pixel may round differently between backends.** The tolerance is fixed here at 2 of 255 and applies
  to faded pixels only.
- **The camera's feel depends on numbers this spec chose.** They are defaults in one schema, and F9 asks for the
  template's.
- **A paused game may not be redrawn each frame today.** M4-15 reads `play/session.ts` first. If it is not, the
  unit draws through the call the session uses for a paused game, inside `shell/play`'s 12 free lines, or splits
  that part first.
- **The controls screen may list `look-drag` and `look-mouse` as rows with nothing to remap.** M4-3 checks the
  starter's Controls screen and reports it; hiding such a row is a `shows` rule and a follow-up, not a new format.
