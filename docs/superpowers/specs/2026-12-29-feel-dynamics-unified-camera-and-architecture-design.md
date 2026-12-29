# Feel Dynamics, Unified Camera, and Architecture Hygiene — Pre-Gate Design

**Date:** 2026-12-29
**Status:** Revised draft for review at Gate M4A. It incorporates every finding of an independent technical review and an independent design review (section 13.5). Nothing in this document is implemented yet.
**Base:** `origin/main` at `5ac41273c66616e7e41801fa6376a869774db0ef`. The two in-flight cloth items are PR #711 (capsule supports) and PR #712 (hair fitting). Figures marked "after PR #711" or "after PR #712" come from those branches through the independent technical review. They are *inferred* until the first unit that touches the file re-measures them on the merged tree.
**Position in the milestone:** after the two in-flight cloth items (capsule supports wired into `packages/cloth`; hair fitting at collars and hats), before the cloth motion record and legacy-solver retirement, and before Gate M4A.

Every factual statement carries one of three labels.

- *measured* — read from the base commit, or produced by running the repository's own script on an archive of the base commit.
- *inferred* — a conclusion drawn from measured facts that the implementing unit must confirm in its first step.
- *planned* — a design decision of this document.

Line counts are code lines as counted by `scripts/check-line-budgets.ts` on an archive of the base commit (414 module rows, exit status 0, no failures) unless a count is marked "raw".

---

## 1. Executive Summary and Locked Decisions

### 1.1 What this specification delivers

Five tracks land before Gate M4A. Together they replace a first-order, per-site collection of springs, shakes, capsule rules and camera modes with one set of shared primitives, and they remove the structural duplication that makes those primitives hard to share.

| Track | Outcome | Units |
| --- | --- | ---: |
| 1 — Core dynamics and shake | A three-parameter second-order dynamics primitive in `@automataframework/core`, and one trauma-based camera shake engine consumed by the 3D stage, the 2D stage and the shell fallback. | 7 |
| 2 — Hair and cloth secondary motion | Hair that bends smoothly from a compliant root to a supple tip, garments bound to several particles, pooled colliders, directional wind, and two figure-seam fixes. | 10 |
| 3 — Shared floating capsule | One hover, support, steering and landing policy for 2D and 3D, a crisp default 3D jump arc, and framework bridges from the capsule to the camera and the figure. | 11 |
| 4 — Unified follow-look camera | One camera core behind orbit, shoulder and first-person modes, a real target under `cameraRig3D`, value-safe state, and a turntable preset. | 11 |
| 5 — Structure and hygiene | Every structural-hygiene finding of the architecture audit mapped to a unit or an explicit deferral, plus the remaining second-order adoption sites. | 26 |
| **Total** | | **65** |

### 1.2 Locked decisions

These decisions were approved before drafting. Implementing units do not reopen them. Where the approved options left a genuine contradiction, section 13 records the smallest safe choice made here and flags it for Gate M4A.

| # | Decision |
| --- | --- |
| L1 | All five tracks land before Gate M4A. The look-parity and JSON-defaults findings (`F06`, `F09`, `F12`, `F21`, `F48`, `F50`) stay strictly after the gate. |
| L2 | The second-order primitive lives in `@automataframework/core`, takes three parameters (frequency, damping ratio, initial response), and uses only IEEE-754 `+ - * /`, `Math.sqrt`, comparisons and the core angle helpers. |
| L3 | There is exactly one camera shake engine. It is trauma-based, squares trauma after linear decay, accumulates additively with a clamp, and is presentation-only. |
| L4 | `springToward` stays exported and bit-identical through the gate. Its TSDoc carries a plain-prose legacy note and no `@deprecated` tag, because `tests/no-shims.test.ts` fails on the first such tag. Every in-repository production caller migrates in this specification (section 3.9). |
| L5 | Track 2 is written against the tree that already contains the two in-flight cloth items. Its units start only after both have merged. The cloth motion record and the legacy-solver retirement follow Track 2. |
| L6 | Hair, hem and soft particles move to a graded second-order strand solver inside `packages/cloth`. The spring-bone joint solver stays for explicit joint chains and for the sheet fallback. No dependency is added or removed. |
| L7 | No file under `packages/3d/src/shaders/` changes in this specification. The existing four-slot particle blend is sufficient (section 4.1). |
| L8 | 2D and 3D capsules share one policy. New 3D content defaults to `fallGravity = 28`, `jumpSpeed = 8.5`, `airSteer = 0.6`. 2D keeps its format-1 jump arc. Existing content keeps its current feel through a format upgrade that pins the old values. |
| L9 | Orbit, shoulder and first-person modes are thin wrappers over one follow-look core. |
| L10 | `packages/base-figures/models/automata-boy.glb` and `automata-girl.glb` are never modified. `packages/base-figures/tests/gate.test.ts` verifies their template digests. |
| L11 | No new npm dependency and no new workspace package. Shared code goes into an existing package. |
| L12 | Work stops at Gate M4A. Nothing after the gate is started by this specification. |

### 1.3 Sequencing around the neighbouring items

```text
in flight ──► capsule supports in packages/cloth ──┐
in flight ──► hair fitting at collars and hats ────┤
                                                   ├─► Track 2 (this document)
Tracks 1, 3, 4, 5 (this document, parallel) ───────┤
                                                   ├─► cloth motion record, sign-off, legacy solver retirement
                                                   └─► Gate M4A (hard stop)
after the gate ──► look parity and JSON defaults (F06, F09, F12, F21, F48, F50)
```

The cloth motion record compares the Keeper and the Watchman walking, turning and stopping under the new solver against the legacy `simulateCloth`. It needs the legacy solver intact, so this specification does not delete `packages/characters/src/cloth/{secondary,draw,particle}.ts`, `secondary.test.ts`, or the `cloth` option on looks. Their retirement, with the matching documentation, skills, `api.snap` and changelog entries, belongs to the item that follows Track 2.

### 1.4 Out of scope

| Item | Reason |
| --- | --- |
| A public headless 3D stage constructor | Useful for cloth tests, but it is a new public surface with no consumer in these tracks. Deferred. |
| The cloth inspector auto-registering `outfit3D` without `characters` | Needs a decision on package layering between `cloth` and `characters`. Deferred. |
| Roll in the 2D camera shake | `Camera2D` is `{ position2D, zoom }` (*measured*). A rotation term would change tile culling, light occlusion and card picking. Deferred. |
| The six look-parity findings | Locked after the gate (L1). |
| `F23` static base-figure tuple | Intentional boundary. No change. |
| One shared development server for `tools` and `world-builder` | It needs a Node entry point in core or a new shared module. `H-09` hardens the weaker server in place and pins both to one conformance test instead (section 7.5). |
| Shell settings rows for field of view and head bob | The host settings and their functions ship in `V-09`. The rows are new UI and wait for mockups approved at real device sizes. |

---

## 2. Baseline Line Budgets and Non-Negotiable Invariants

### 2.1 Budget rules

*Measured.* `scripts/check-line-budgets.ts` warns above 500 code lines per module and fails above 700. Modules are the entries of each package's `modules.json`. The script's `status(_name, lines)` ignores the package name, so the 400-line ceiling for `packages/cloth` is a written rule that no check enforces today. `packages/art` is the only package with a name-specific branch in the script: files under `pixels/unfake/` are counted as two synthetic modules.

*Planned.* Unit `H-01` makes both special cases data: a generic `vendor/` rule replaces the `art` branch, and a per-package ceiling table makes the `cloth` limit a failing check.

### 2.2 Modules at or near the failure line

*Measured.* Modules at 660 code lines or more on the base commit.

| Module | Code lines | Headroom to 700 | Touched by | Plan |
| --- | ---: | ---: | --- | --- |
| `3d/draw` | 697 | 3 | — | Split in `H-12` |
| `shell/start` | 693 | 7 | — | Split in `H-02` |
| `core/remote` | 692 | 8 | — | Split in `H-11` |
| `3d/stage/pipelines` | 691 | 9 | — | Generated-data marker in `H-12` |
| `create-automata/template-3d/public` | 691 | 9 | Tracks 3, 4 | Shared screens single-sourced in `H-16`, before any track adds starter content |
| `tools/check-game` | 687 | 13 | — | Split in `H-14` |
| `2d/scene` | 686 | 14 | — | Not touched. Watch only |
| `3d/figure-draw/deform` | 686 (693 after PR #711) | 14 (7) | Track 2 | `C-01` first moves `overlays.ts` into a new module `figure-draw/overlays`. The split is mandatory (section 4.7) |
| `core/render/programs` | 686 | 14 | — | Not touched. Watch only |
| `2d/light` | 681 | 19 | — | Not touched. Watch only |
| `3d/module` | 681 | 19 | Track 1 | No lines added. The shake hook lives in `3d/stage` |
| `3d/scene` | 677 | 23 | — | Not touched. Watch only |
| `rooms/entries` | 676 | 24 | — | Split in `H-15` |
| `world-builder/plan-compile` | 671 | 29 | — | Split in `H-14` |
| `characters/outfit` | 670 | 30 | Track 2 | `C-06` changes one call site. No growth |
| `core/develop` | 670 | 30 | — | Not touched. Watch only |
| `characters/garment-sew` | 668 | 32 | Track 5 | `H-10` strategy map is line-neutral or smaller |
| `tools/play-commands` | 664 | 36 | Track 5 | `H-09` hardens its server in place and may add at most 20 lines |

`art/pixels` measures 654 under the current carve-out, with `art/pixel-edges` at 500 and `art/pixel-maths` at 467. Its files total 1,621 code lines. Removing the carve-out without a replacement rule would fail the check, so `H-01` lands the generic rule and the file move in one change.

### 2.3 Modules this specification grows

*Measured* baseline, *planned* projection. A projection above 500 is a warning, not a failure, and is listed so reviewers can hold each unit to it.

| Module | Baseline | Projected | Ceiling | Note |
| --- | ---: | ---: | ---: | --- |
| `core/numbers` | 420 | 440 | 700 | Quaternion helpers only. Dynamics go to a new module |
| `core/dynamics` (new) | 0 | 205 | 700 | Placed after `numbers` in `core/modules.json`. Includes `secondOrderCeiling` |
| `core/camera-shake` (new) | 0 | 165 | 700 | Placed after `requests`, before `feel` |
| `core/feel` | 424 | 455 | 700 | Shake wiring, squash dynamics |
| `core/view` | 428 | 495 | 700 | `createCameraRigState` |
| `core/requests` | 640 | 665 | 700 | `setShakeStrength`, `shakeStrength`, then the head-bob and field-of-view settings of `V-09`. Split by `H-11` in between |
| `core/fields` | 286 | 330 | 700 | Schema builders |
| `core/kinds` | 639 | 665 | 700 | `describeZodIssue` |
| `core/byte-formats` (new) | 0 | 135 | 700 | PNG framing, checksums, `joinBytes`. Placed after `assets` |
| `2d/camera` | 266 | 300 | 700 | Rig rebase removes about 40, follow dynamics add about 75 |
| `2d/stage` | 529 | 520 | 700 | Shake hook adds 8, `H-13` extracts tile and card preparation |
| `3d/camera-content` | 568 | 430 | 700 | Settings schema moves to `camera-settings` |
| `3d/camera-settings` (new) | 0 | 330 | 700 | Placed before `camera-content` |
| `3d/camera-modes` | 351 | 150 | 700 | Thin wrappers only |
| `3d/follow-look` (new) | 0 | 590 | 700 | Placed after `cameras`, before `camera-modes` |
| `3d/follow-look/first-person` (new) | 0 | 190 | 700 | Placed directly after `follow-look`. Its own module from the start (section 6.9) |
| `3d/cameras` | 523 | 495 | 700 | `feel.ts` and arm spring move into `follow-look`. `shake.ts` and `sway.ts` arrive |
| `3d/camera-rig` | 518 | 500 | 700 | Rig rebase removes about 50, real target adds about 30 |
| `3d/cameras/drawing` | 398 | 370 | 700 | Adapter impulse noise removed |
| `3d/stage` | 460 | 405 | 700 | The drawn-shot hook adds about 15, `H-12` extracts inspection and look control |
| `3d/figure-draw/cloth` | 39 | 90 | 700 | `setFigureCloth`, the `depth`, `normal` and `cap` fields, `colliders` |
| `3d/figure-draw/deform` | 686 (693 after PR #711) | 530 | 700 | `overlays.ts` leaves, the registration token arrives |
| `3d/figure-draw/overlays` (new) | 0 | 170 | 700 | Placed directly before `figure-draw/deform`. `overlays.ts` is 187 raw lines on the base commit |
| `3d/figure-draw/parts` | 618 | 622 | 700 | Export wiring |
| `3d/pose` | 323 | 335 | 700 | Per-subsystem presets |
| `physics/shared` | 296 | 370 | 700 | World registry |
| `physics/capsule` (new) | 0 | 350 | 700 | Placed after `shared`, before `world` |
| `physics/world` | 448 | 395 | 700 | Registry adoption, schema fields |
| `physics/world-2d` | 341 | 300 | 700 | Registry adoption, schema fields |
| `physics/movement` | 508 | 470 | 700 | Shared policy removes more than the bridge adds |
| `physics/movement-2d` | 564 | 500 | 700 | Shared policy |
| `characters/hair` | 510 (about 603 after PR #712) | about 623 | 700 | `strandArc`, strand identifiers. A warning, not a failure |
| `characters/garment-contact` (new in PR #712) | — | unchanged | 700 | Holds `worn.ts`. Read by `C-06` for hat and collar cover. Not edited |
| `characters/garment-support` | 591 to 605 after PR #711 adds `colliders.ts` | no growth | 700 | `H-10` replaces digest lines only and must not grow it |
| `characters/cloth` | 480 | 635 | 700 | Guide strands, length-normalised weights, headwear caps and k-nearest binding. Returns to about 510 when the legacy solver is retired |
| `characters/motion` | 602 | 645 | 700 | Face smoothing |
| `characters/gait` | 451 | 480 | 700 | Intent smoothing |
| `cloth/components` | 21 (about 46 after PR #711 adds `pose.ts`) | 46 | 400 | Not edited. `strands` imports `poseBodyColliders` from it |
| `cloth/chains` | 307 | 300 | 400 | Collider pool inside `springbone.ts`, wind vector. Spring particles leave. Re-measured after PR #711 |
| `cloth/strands` (new) | 0 | 320 | 400 | Graded solver with substeps, rest-relative stepping and tangent roots |
| `cloth/sheet-step` (new) | 0 | 195 | 400 | `step.ts` moves here, row gradient added |
| `cloth/sheet` | 386 | 215 | 400 | `node.ts` and `fallback.ts` remain |
| `cloth/entries` | 200 | 225 | 400 | Provider routing, typed sheet key |
| `worlds/play` | 576 | 590 | 700 | Feel shrinks, figure bridge added |
| `worlds/agents` | 336 | 355 | 700 | Walker facing |
| `shell/feedback` | 233 | 215 | 700 | Fallback on the core engine |
| `tools/play-commands` | 664 | 684 | 700 | `realpathSync` and `Host` checks in `open.ts` |
| `shell/theme` | 566 | 580 | 700 | Meter fill spring |
| `shell/touch-controls` | 467 | 480 | 700 | Stick return spring |
| `create-automata/template-3d` | 435 | 380 | 700 | Clone removed, movement dynamics added |
| `create-automata/template-3d/public` | 691 | 520 | 700 | After `H-16` |

### 2.4 Non-negotiable invariants

Every unit must leave every invariant true. A unit that cannot do so stops and reports.

| # | Invariant | How it is checked |
| --- | --- | --- |
| N1 | No module above 700 code lines. No `packages/cloth` module above 400. | `bun scripts/check-line-budgets.ts` |
| N2 | No import against `modules.json` order in any package. | Existing architecture tests, `pnpm lint` |
| N3 | Simulation code uses only the operations in section 9.1. No `Math.sin`, `Math.cos`, `Math.tan`, `Math.asin`, `Math.acos`, `Math.atan`, `Math.atan2`, `Math.exp`, `Math.pow` or `Math.hypot`, and no `**` at all: powers are written as multiplication. Clamping goes through core's `clamp`. No wall clock. | New source-scan test in `D-01`, extended by each track |
| N4 | Clocks and random seeds are injected. Nothing reads `performance.now()` or `Math.random()` in simulation or in a shared solver. | Source-scan test, review |
| N5 | `packages/cloth` imports in plain Node with no GPU. | Existing `packages/cloth` Node tests |
| N6 | A game bundling `packages/cloth` contains exactly one Three.js core and zero bytes of `WebGLRenderer`. | `packages/cloth/tests/bundle.test.ts` |
| N7 | Three.js event-listener counts are flat across repeated remove and re-add of a figure with secondary motion. | New test in `C-04` (section 4.6) |
| N8 | The two base-figure model files are byte-identical. | `packages/base-figures/tests/gate.test.ts` |
| N9 | No file under `packages/3d/src/shaders/` changes. | `git diff --stat` in every Track 2 review |
| N10 | No `package.json` gains or loses a dependency or an entry point, and no workspace package is added. The only `package.json` edit is the `files` paths of `packages/art` in `H-01`. | `git diff -- '**/package.json' pnpm-lock.yaml` |
| N11 | Saves written before this specification load afterwards. New state fields are optional and initialised on first use. | Save round-trip tests per track |
| N12 | Content files at an older format load through an upgrade that preserves their behaviour. | Upgrade tests in `P-03`, `V-04` |
| N13 | The public surface changes only as listed in sections 3 to 7. | `api.snap`, `pnpm knip` |
| N14 | 3D rendering changes follow the repository's rendering review rules: the multi-station walkthrough, the 360-degree strip, the `plain`, `vintage` and `modern` looks at `low`, `medium`, `high` and `ultra`, and flat GPU bytes and listener counts on phone, tablet and desktop in portrait and landscape. | Section 11.3 |
| N15 | Public files carry no private names, private project names, credentials, tool credits or session links. | Review |
| N16 | No `@deprecated` tag appears under `packages/*/src`. Legacy exports carry a plain-prose note. | `tests/no-shims.test.ts` |
| N17 | A public name ends in `2D` or `3D` only when the other form exists or the bare name would collide. | `tests/dimension-names.test.ts` |
| N18 | No third-party import crosses the allowed files. `@pixiv/three-vrm-springbone` is imported only by `packages/cloth/src/chains/springbone.ts`. | `tests/package-boundaries.test.ts` |
| N19 | No locked response or curve engages the stability term at the rate it runs at (section 3.3). | New `tests/dynamics-ceilings.test.ts` in `D-01`, extended by every unit that adds a response |

---

## 3. Track 1 — Core Second-Order Dynamics and Unified Shake

### 3.1 Baseline

*Measured.*

- `packages/core/src/numbers/spring.ts` is 22 lines. `Spring` is `{ value, velocity }`. `springToward(spring, target, { speed, bounce }, seconds)` throws `RangeError` unless `speed` is in `[0, 10]` and `bounce` in `[0, 1]`, integrates velocity first, mutates its argument and returns it. It has no target-velocity term, no step clamp and no recovery from non-finite values.
- `core/numbers/angles.ts` provides polynomial `sine`, `cosine`, `angleOf` and `arcCosine`. `core/numbers/quaternion-3d.ts` holds only the `Quaternion` type and `multiplyQuaternions`. There is no slerp.
- `core/feel/display.ts` keeps one `Shake = { tick, strength, seed }` per renderer and overwrites it on each impulse. `core/feel/module.ts` sends trauma down two channels: the renderer-shared display and a `Feedback` event.
- Three shake behaviours exist. The shell moves the picture element in a circle on the wall clock, up to 8 pixels, with additive trauma. The 3D camera adapter adds noise only when a game opts into the adapter's body, aim or extension stages, uses linear gain, and replaces the previous impulse. The 2D stage has no shake of its own.
- `SimulationHost` carries `motion` and `hitFlash`. It does not carry the player's shake-strength setting, which exists only in shell settings (0 to 200 percent) and in the preview port types.
- `packages/3d/src/stage/stage.ts` calls `matricesForShot(shot, size, view)` at exactly one site. Every drawn 3D shot passes through it.

### 3.2 Second-order dynamics: public interface

*Planned.* New module `dynamics` in `packages/core`, placed directly after `numbers` in `modules.json`, exported from the package root.

```ts
/** Tunes one second-order response. */
export type SecondOrderSettings = {
  /** Natural frequency in hertz. Values below 0.0001 are raised to it. */
  frequency: number
  /** Zero never settles, below one overshoots, one is critical, above one is overdamped. */
  dampingRatio: number
  /** Zero eases in. One starts with the target and trails steady motion by half the lag. Two follows steady motion with no lag. Below zero winds up first. Defaults to zero. */
  initialResponse?: number
}

export type SecondOrderState = { value: number; velocity: number; previousTarget: number }
export type SecondOrderState2D = { value2D: Vector2D; velocity2D: Vector2D; previousTarget2D: Vector2D }
export type SecondOrderState3D = { value3D: Vector3D; velocity3D: Vector3D; previousTarget3D: Vector3D }
/** Radians. `value` is continuous and is not wrapped. */
export type SecondOrderAngleState = { value: number; velocity: number; previousTarget: number }

export function secondOrderState(value: number): SecondOrderState
export function secondOrderState2D(value2D: Vector2D): SecondOrderState2D
export function secondOrderState3D(value3D: Vector3D): SecondOrderState3D
export function secondOrderAngleState(radians: number): SecondOrderAngleState

/** Each returns a new plain object and never mutates its arguments. */
export function stepSecondOrder(state: SecondOrderState, target: number, settings: SecondOrderSettings, seconds: number): SecondOrderState
export function stepSecondOrder2D(state: SecondOrderState2D, target2D: Vector2D, settings: SecondOrderSettings, seconds: number): SecondOrderState2D
export function stepSecondOrder3D(state: SecondOrderState3D, target3D: Vector3D, settings: SecondOrderSettings, seconds: number): SecondOrderState3D
/** Turns the shorter way towards `target`, which may be any number of turns away. */
export function stepSecondOrderAngle(state: SecondOrderAngleState, target: number, settings: SecondOrderSettings, seconds: number): SecondOrderAngleState

/** Constants of one step, for loops that keep their state in typed arrays. */
export type SecondOrderStep = { seconds: number; k1: number; k3: number; stableK2: number }
export function secondOrderStep(settings: SecondOrderSettings, seconds: number): SecondOrderStep
export function secondOrderValue(value: number, velocity: number, step: SecondOrderStep): number
export function secondOrderVelocity(nextValue: number, velocity: number, target: number, targetVelocity: number, step: SecondOrderStep): number

/** Slows a velocity without `Math.exp`. */
export function decayVelocity(velocity: number, ratePerSecond: number, seconds: number): number
/** Highest frequency in hertz that keeps its authored response at this step length. Above it the stability term softens the response. */
export function secondOrderCeiling(dampingRatio: number, seconds: number): number
/** Brings radians into the half-open range from minus pi to pi. */
export function wrapAngle(radians: number): number
/** Builds a settings schema with the given defaults. */
export function secondOrderSchema(defaults: Required<SecondOrderSettings>): z.ZodType<Required<SecondOrderSettings>>
```

State objects are plain JSON data. They hold no class instances and never hold `NaN` or an infinity after a step. A state stored in simulation state is saved and hashed like any other field.

### 3.3 Second-order dynamics: definition

*Planned.* The response is the standard second-order linear system `y + k1·y' + k2·y'' = x + k3·x'`, where `x` is the target and `y` the value. The constants follow from the three settings.

```text
f  = max(frequency, 0.0001)
k1 = dampingRatio / (PI * f)
k2 = 1 / ((TAU * f) * (TAU * f))
k3 = initialResponse * dampingRatio / (TAU * f)
```

`PI` is `3.141592653589793` and `TAU` is `6.283185307179586`, written as literals.

One step runs in this exact order. The order is part of the contract, because replay safety depends on every engine performing the same operations in the same sequence.

```text
1. if seconds <= 0 or target is not finite: return a copy of the state
2. step     = min(seconds, 0.25)
3. stableK2 = max(k2, step * step / 2 + step * k1 / 2, step * k1)
4. targetVelocity = (target - previousTarget) / step
5. nextValue    = value + step * velocity
6. nextVelocity = velocity + step * (target + k3 * targetVelocity - nextValue - k1 * velocity) / stableK2
7. if nextValue is not finite:    nextValue = target
   if nextVelocity is not finite: nextVelocity = 0
8. return { value: nextValue, velocity: nextVelocity, previousTarget: target }
```

**Steady lag.** For a target moving at constant velocity `v`, the value settles `(k1 - k3) * v` behind it.

```text
lag = dampingRatio * (2 - initialResponse) / (TAU * f) * v
```

`initialResponse = 2` makes `k3` equal `k1` and the lag zero. `initialResponse = 1` gives half the lag of `initialResponse = 0`, and with `dampingRatio = 1` it is exactly a first-order lag, which cannot overshoot a step. Sites that must not trail steady motion use 2: the camera pivot, the ground anchor and the rest point of a hair node. Sites that should carry weight use 1 or less. A jump of the target is not motion. A caller that moves its target discontinuously sets `previousTarget` to the new target before the step, so the jump carries no feed-forward.

**Stability ceiling.** Step 3 leaves `k2` alone only while the step is short enough for the authored response. With `x = TAU * f * step`, that holds while `x <= 1 / (2 * dampingRatio)` and `x <= sqrt(dampingRatio * dampingRatio + 2) - dampingRatio`. The two bounds cross at `dampingRatio = 0.5`. The first is the tighter one above it.

```text
secondOrderCeiling(dampingRatio, step) =
    min(1 / (2 * dampingRatio), sqrt(dampingRatio * dampingRatio + 2) - dampingRatio) / (TAU * step)      dampingRatio > 0.5
    (sqrt(dampingRatio * dampingRatio + 2) - dampingRatio) / (TAU * step)                                 otherwise
```

At one step per tick and 60 ticks per second the ceiling is `4.77 / dampingRatio` hertz for a damping ratio of 0.5 or more: 4.77 Hz at critical damping, 5.30 Hz at 0.9, 8.68 Hz at 0.55. With `n` substeps per tick it is `4.77 * n / dampingRatio`. Above the ceiling a response is still legal and bounded, but it runs softer and more damped than it was authored. That is acceptable for a value an author types in. It is not acceptable for a response this document locks, because the locked numbers would then not be the motion on screen.

Every locked response therefore runs below its ceiling (invariant N19). The ones that needed a decision:

| Response `(frequency, dampingRatio)` | Ceiling at one step per tick | Decision | Ceiling as run |
| --- | ---: | --- | ---: |
| Hair root `(14, 1.15)` | 4.15 Hz | The strand solver takes 4 substeps per tick (section 4.6) | 16.6 Hz |
| Hair upper-mid `(7.5, 0.85)` | 5.62 Hz | Same | 22.5 Hz |
| Hem root `(10, 1.0)` | 4.77 Hz | Same | 19.1 Hz |
| Soft `(9, 0.95)` | 5.03 Hz | Same | 20.1 Hz |
| Eyes `(12, 0.95)` | 5.03 Hz | `S-02` takes 4 substeps per tick for the two eye angles | 20.1 Hz |
| Landing dip `(8, 1.0)` in the first draft | 4.77 Hz | Re-authored as a velocity impulse at `(3.2, 1.0)` (section 6.5) | 4.77 Hz |
| Foot plant `(6, 1.0)` in the first draft | 4.77 Hz | Re-authored at `(4.7, 1.0)` (section 7.8) | 4.77 Hz |
| Meter fill `(6, 0.9)`, stick return `(8, 0.85)` | Depends on frame time | `S-05` steps in slices of at most 1/240 s | 21.2 Hz, 22.5 Hz |
| Squash `(1.5 / seconds, 0.45)` | 9.87 Hz | The frequency is limited to the ceiling (section 3.8) | 9.87 Hz |
| 2D camera follow `(ticksPerSecond / (PI * smoothTicks), 1.0)` | 4.77 Hz | The frequency is limited to the ceiling (section 6.2) | 4.77 Hz |
| Hover `(hoverFrequency, dampingRatio)`, set by content | `4.77 / dampingRatio` | Not locked. The hover policy relies on the stability term by design (section 5.4). The content check warns when `hoverFrequency` exceeds the ceiling, 4.77 Hz at critical damping | — |

The hair lower-mid `(4.5, 0.68)` and tip `(3.0, 0.55)`, the look response `(4.8, 0.9)`, the first-person roll `(5.5, 0.85)` and every other response in this document are below 4.77 over their damping ratio and need nothing.

Properties the tests in `D-01` must demonstrate.

| Property | Test |
| --- | --- |
| Frequencies above the ceiling are legal and bounded | `frequency = 14`, `dampingRatio = 1.15`, `initialResponse = 0.2` at `1/60` converges to a step target within 0.5 s and never exceeds 1.3 times the step. The same settings at `1/240` leave `stableK2` equal to `k2` |
| Overdamped settings are legal | `dampingRatio = 2` approaches a step target without crossing it |
| A long frame cannot explode the state | A single `seconds = 5` step from rest leaves a finite value no farther from the target than it started |
| The stability term engages only when needed | At `frequency = 3`, `dampingRatio = 1`, `seconds = 1/60`, `stableK2` equals `k2` exactly |
| Recovery | A state holding `NaN` or an infinity returns `{ value: target, velocity: 0 }` |
| Zero step | `seconds = 0` returns an equal state and does not change `previousTarget` |
| Feed-forward | With `initialResponse = 2` a target moving at constant speed is followed with a steady-state error below 0.1 percent of the distance it covers in a second. With `initialResponse = 1` the lag equals `k1 / 2` times the speed, and with `initialResponse = 0` it equals `k1` times the speed, each within 1 percent |
| No feed-forward on a jump | With `initialResponse = 2` and `dampingRatio = 1`, a target that jumps after `previousTarget` was set to the new value is approached without crossing it |
| Ceiling | At `secondOrderCeiling(dampingRatio, seconds)` the step leaves `stableK2` equal to `k2`. One percent above it, `stableK2` is larger. Checked for damping ratios 0.3, 0.5, 0.55, 0.9, 1 and 1.15 |
| No locked response engages the stability term | `tests/dynamics-ceilings.test.ts` lists every locked response with the step length it runs at and asserts `frequency <= secondOrderCeiling(dampingRatio, step)`. A unit that adds a response adds its row |
| Component independence | `stepSecondOrder3D` equals three scalar steps bit for bit |
| Kernel equivalence | `secondOrderValue` and `secondOrderVelocity` reproduce `stepSecondOrder` bit for bit |
| Allowed operations only | A source scan of `core/src/dynamics/` finds none of the operations forbidden in section 9.1: no `Math.asin`, `Math.acos`, `Math.atan` or `Math.atan2`, no `**` of any kind, and no hand-written clamp in place of core's `clamp` |

The angle step computes `error = wrapAngle(target - value)`, steps the scalar system towards `value + error`, and stores that unwrapped target as `previousTarget`. `wrapAngle(d)` is `d - TAU * Math.round(d / TAU)`.

`decayVelocity(velocity, ratePerSecond, seconds)` is `velocity / (1 + ratePerSecond * seconds)`. It is the exact implicit-Euler solution of linear drag, it is monotonic for every positive step, and it needs no exponential.

`secondOrderSchema(defaults)` is a strict object: `frequency` from 0.0001 to 60 hertz, `dampingRatio` from 0 to 4, `initialResponse` from -2 to 2, each with the given default and a field label.

### 3.4 Quaternion helpers

*Planned.* Added to `core/numbers/quaternion-3d.ts` in unit `D-02`.

```ts
export function normalizeQuaternion(quaternion: Quaternion): Quaternion
/** Rotation about the up axis. Uses the core polynomial sine and cosine. */
export function yawQuaternion(radians: number): Quaternion
/** Constant-speed blend along the shorter arc. Deterministic on every engine. */
export function slerpQuaternions(from: Quaternion, to: Quaternion, share: number): Quaternion
```

`slerpQuaternions` negates `to` when the dot product is negative, falls back to a normalised linear blend when the dot product exceeds 0.9995, and otherwise uses `arcCosine`, `sine` and `Math.sqrt` from core. It never calls a native transcendental. Tests cover the 180-degree case, which the current direction blend in `camera-rig/poses.ts` cannot represent.

### 3.5 Camera shake engine: public interface

*Planned.* New module `camera-shake` in `packages/core`, placed after `requests` and before `feel`. It is pure data and functions. It owns no renderer state. `core/feel/display.ts` stores one `CameraShakeState` in the existing renderer-shared feel frame.

```ts
export type CameraShakeSettings = {
  /** Trauma lost per second. Default 2. */
  decayPerSecond: number
  /** Noise cells crossed per second, from 4 to 24. Default 18. */
  noiseSpeed: number
  /** Ticks a directional kick lasts. Default 9. */
  kickTicks: number
}

export type CameraShakeState = {
  /** Trauma at `tick`, from zero to one. */
  trauma: number
  tick: number
  seed: number
  /** Screen-space kick at `kickTick`, at most one unit long. */
  kick2D: Vector2D
  kickTick: number
}

/** Unitless parts of one drawn shake. Each consumer scales them by its own limits and bounds their sum. */
export type CameraShakeSample = {
  /** Squared trauma. No noise channel is ever larger. */
  amount: number
  across: number
  up: number
  roll: number
  /** What is left of the kick. Kept apart from the noise so a consumer can bound the two together. */
  kick2D: Vector2D
}

export const cameraShakeDefaults: CameraShakeSettings
export const cameraShakeLimits: {
  offsetPixels: Vector2D   // { x: 14, y: 11 }
  offset3D: Vector2D       // { x: 0.14, y: 0.11 } metres along camera right and up
  rollRadians: number      // 0.045
  rotateRadians: number    // 0.021, which is 1.2 degrees, for shots that shake by turning
  kickPixels: number       // 10
  kick3D: number           // 0.10 metres
}

export function cameraShakeState(): CameraShakeState
export function addCameraTrauma(state: CameraShakeState, amount: number, tick: number, seed: number, settings?: CameraShakeSettings): CameraShakeState
export function addCameraKick(state: CameraShakeState, strength: number, direction2D: Vector2D | undefined, tick: number, settings?: CameraShakeSettings): CameraShakeState
/** `time` is the tick being drawn plus the share of the next tick already shown. */
export function cameraTrauma(state: CameraShakeState, time: number, settings?: CameraShakeSettings): number
/** Pure. Used by unit tests and by the shell fallback, which keeps its own state. */
export function sampleCameraShake(state: CameraShakeState, time: number, settings?: CameraShakeSettings): CameraShakeSample
/** Seeded one-dimensional gradient noise from minus one to one. */
export function shakeNoise(seed: number, position: number): number

/** Stock strengths for common events. */
export function landingTrauma(speed: number, hardLanding: number): number
export function damageTrauma(share: number): number
export const deathTrauma: number   // 0.5
```

Reading from a renderer, exported from `core/feel`:

```ts
/** The shake of the frame being drawn, already scaled by the player's settings. Undefined when at rest. */
export function cameraShake(renderer: Renderer): CameraShakeSample | undefined
```

*Measured:* `display.prepare(renderer)` already runs once per drawn frame, with the injected `clock()` and `renderer.tickProgress` in hand. *Planned:* it samples the engine there, at `clock() + renderer.tickProgress`, and stores the scaled sample in the feel frame. `cameraShake(renderer)` only reads that stored sample. No consumer passes a time, so a consumer cannot sample a different moment from its neighbour, and every reader of one frame sees the same shake.

Player settings, exported from `core/requests` beside `setMotion` and `motionLevel`:

```ts
/** Share of full shake the player asked for, from zero to two. */
export function setShakeStrength(share: number, own: SimulationHost): void
export function shakeStrength(own: SimulationHost | Renderer): number
```

`SimulationHost` gains `shakeStrength: number`, default `1`. Like `motion`, it is a presentation setting. It is not part of simulation state, the state hash or saves.

### 3.6 Camera shake engine: definition

*Planned.*

**Trauma.** The state stores trauma at one tick, so the level at any later time is a closed form and needs no per-frame stepping.

```text
level(time)  = max(0, trauma - decayPerSecond * (time - tick) / ticksPerSecond)
amount(time) = level(time) * level(time)
```

Decay is linear and happens before squaring. Adding trauma at tick `T` first decays to `T`, then adds and clamps.

```text
trauma = min(1, level(T) + amount)
tick   = T
seed   = level(T) > 0 ? seed : newSeed
```

The seed changes only when the previous shake has fully decayed, so a second hit during a shake escalates it without a visible jump in the noise.

**Noise.** `shakeNoise(seed, position)` is one-dimensional gradient noise. For lattice index `i = floor(position)` and fraction `f = position - i`, each lattice point has a gradient in `[-1, 1]` taken from an integer hash of `(seed, i)` built with `Math.imul` and shifts. The result is `2 * mix(g(i) * f, g(i + 1) * (f - 1), f * f * (3 - 2 * f))`, which lies in `[-1, 1]`. It uses no library and no transcendental.

**Noise speed.** The default is 18 cells per second. Gradient noise carries most of its energy near half a cycle per cell, so 18 cells per second is a shake of about 9 Hz. A display at 30 frames per second can show motion up to 15 Hz and one at 60 up to 30 Hz, so 9 Hz reads as movement on both. The first recommendation of 50 cells per second is about 25 Hz. That is above what 30 frames per second can show and at the limit of 60, where it turns into uncorrelated frame-to-frame jitter that looks like static. The schema allows 4 to 24 (section 13, note R2).

**Sampling.** Three channels read the same noise at positions far enough apart to be uncorrelated.

```text
p      = time / ticksPerSecond * noiseSpeed
across = amount * shakeNoise(seed, p)
up     = amount * shakeNoise(seed, p + 100)
roll   = amount * shakeNoise(seed, p + 200)
```

**Kick.** A kick is a screen-space push that decays linearly to zero over `kickTicks`. A new kick adds to what remains of the previous one, and the sum is clamped to unit length. The sample returns what remains as `kick2D`, apart from the noise. Each consumer scales noise and kick by its own limits, adds them, and bounds the sum (section 3.7). When an event carries no direction, the engine uses the direction the shell fallback uses today (*inferred*: unit `D-03` reads it from `shell/feedback/feel/feel.ts` and pins it in a test).

**Player settings.** The stored sample is scaled before any consumer reads it.

| `motionLevel` | Gain on `amount`, `across`, `up` and `kick2D` | Roll gain |
| --- | --- | --- |
| 0 | `shakeStrength` | `shakeStrength` |
| 1 | `shakeStrength * 0.5` | 0 |
| 2 | 0 | 0 |

`shakeStrength` is clamped to `[0, 2]`. When every gain is zero or the level is zero, `cameraShake` returns `undefined` and consumers skip the work. The kick is scaled with the offset, not left at full strength. A test in `D-03` samples each level with trauma and a kick both in flight and asserts that level 1 returns exactly half the level-0 `across`, `up` and `kick2D` and a roll of exactly zero, and that level 2 returns `undefined`. Section 13 note R1 records the choice of this table.

**Within a tick.** `resolveFeel` keeps taking the strongest trauma and kick among the events of one tick (*measured*, unchanged). Accumulation happens across ticks.

**Rewind.** `display.rewind()` resets the state to `cameraShakeState()`.

**Compatibility.** `feelShake(renderer)` stays exported. Its TSDoc gains the plain sentence `Legacy: prefer cameraShake.` and no `@deprecated` tag (section 3.9). It returns `{ tick, strength: trauma, seed }` while trauma is above zero. Its only in-repository reader is removed in `D-04`.

### 3.7 Consumers

*Planned.* One engine, three consumers. A stage that consumes the engine reports `shakesItself() === true` unconditionally, so the shell fallback stays out of the way. Every consumer adds noise and kick first and bounds the sum second, so the bound holds for a kick on top of full trauma at 200 percent strength.

**Shot fields.** `Shot` in `packages/3d/src/cameras/camera.ts` gains three optional fields. They are generic. The stage acts on them and never asks which camera mode built a shot.

```ts
/** How camera shake moves this shot. `'offset'` slides the eye and its target together. `'rotate'` turns the view about a fixed eye. Default `'offset'`. */
shakeMode?: 'offset' | 'rotate'
/** Share of the shake this shot takes, from zero to one. Default 1. */
shakeShare?: number
/** Radius in metres that the shot's own sweep keeps clear around the eye. Default 0.3. */
shakeRoom?: number
```

**3D stage (`D-04`).** New file `packages/3d/src/cameras/shake.ts` exports `shakenShot(shot, sample, nearHalfDiagonal)`.

*Measured:* `present()` in `packages/3d/src/stage/stage.ts` uses the shot at four places: `listenFromShot(renderer, drawing.shot)`, `cards.stageLights(shot.target3D)`, `matricesForShot(shot, size, view)` and `graph.draw(frame, shot, …)`. Shaking only the matrices would leave `graph.draw` culling, sorting and picking against a different camera from the one on screen.

*Planned:* `present()` computes one drawn shot and hands it to both.

```ts
listenFromShot(renderer, drawing.shot)                          // not shaken: the listener does not wobble
const card = cards.prepare()                                    // a 2D-on-3D card frame, when one is showing
const override = card ?? stage.projection?.(drawing.shot, size, view)
const shot = override?.shot ?? drawing.shot
cards.stageLights(shot.target3D)                                // not shaken: lights do not flicker
const still = card !== undefined || drawing.rig?.photo !== undefined
const drawnShot = still ? shot : drawnShotFor(renderer, shot, size)   // computed once per frame
const camera = matricesForShot(drawnShot, size, view)
// …
const pick = graph.draw(frame, drawnShot, passes, override?.projection, cards.compose, drawing.rig?.photo)
```

`drawnShotFor` applies the shot's sway when it carries one (section 6.7) and then `shakenShot` with `cameraShake(renderer)`. A card frame and photo mode draw the shot exactly as given.

- **Near-plane budget.** `nearHalfDiagonal = near * tangent(fieldOfView / 2) * sqrt(1 + aspect * aspect)` for the frame being drawn. It is the distance from the eye to a corner of the near plane, measured across the view. With the first-person defaults (68 degrees, `near = 0.05`, 16:9) it is 0.07 m.
- **`'offset'` mode.** The offset is `right * (across * 0.14 + kick2D.x * 0.10) + up * (up * 0.11 + kick2D.y * 0.10)` in metres, times `shakeShare`, using `cameraAxes(shot)`. Its length is then limited to `max(0, shakeRoom - nearHalfDiagonal)` by shortening the vector, so its direction is kept. The result is added to both `position3D` and `target3D`, and the view direction does not change. With the orbit and shoulder sweep radius of 0.3 m the limit is 0.23 m. No corner of the near plane can leave the sphere the arm has already swept, at any trauma, kick or strength.
- **`'rotate'` mode.** The eye does not move. The view turns about it by `clamp(across + kick2D.x, -1, 1) * 0.021` radians of yaw and `clamp(up + kick2D.y, -1, 1) * 0.021` of pitch, times `shakeShare`: at most 1.2 degrees each way. `target3D` moves on its sphere about `position3D`.
- **Roll**, in both modes, turns `up3D` about the forward axis: `up * cosine(roll * 0.045) + right * sine(roll * 0.045)`.
- **Who sets what.** Orbit and shoulder shots leave `shakeMode` at its default and set `shakeRoom` to their `armRadius`. The first-person wrapper sets `shakeMode: 'rotate'`. Its arms and body are world geometry that stays where it is. A 0.07 m slide of the eye would move a hand half a metre away by 8 degrees on screen, while a 1.2 degree turn moves it by 1.2 degrees with everything else.
- The shot stored in the simulation's camera rig is never modified. The shake exists only in the drawn frame.
- The adapter's own impulse-noise source in `cameras/drawing/adapter.ts` is deleted. A game that opts into the adapter gets the same shake as one that does not, because both reach the stage's final shot (*inferred*: `D-04` confirms the adapter's result is the shot the stage draws).

**Tests (`D-04`).** With trauma 1, a full kick and `shakeStrength = 2`, the offset length never exceeds `shakeRoom - nearHalfDiagonal` over 600 sampled frames. In `'rotate'` mode `position3D` is bit-identical to the input and the turn never exceeds 1.2 degrees. `matricesForShot` and `graph.draw` receive the same object. `listenFromShot` and `stageLights` receive the unshaken shot. A card frame and photo mode receive it too.

**2D stage (`D-05`).** The stage offsets the camera returned by `cameraForFrame` by `(across * 14 + kick2D.x * 10, -(up * 11 + kick2D.y * 10)) / zoom` world pixels. The summed offset is limited to 28 pixels across and 22 up, twice the noise limit. It follows the stage's existing camera snapping, so pixel art stays on the pixel grid. When the camera settings carry `limits`, the shaken position is clamped by the same rule as the follow position, so the shake never reveals space outside the world. There is no roll in 2D (section 1.4).

**Shell fallback (`D-06`).** `shell/feedback/feel/feel.ts` keeps its overlays unchanged: hit flash, edge glow, death darkening and rumble. Its shake path is replaced.

- It runs only when the stage does not report `shakesItself()`.
- It feeds `shake` and `kick` feedback items into its own `CameraShakeState` with the tick they arrived on, and samples with `sampleCameraShake` at the drawn tick. It no longer reads the wall clock for shake.
- It applies `translate(across * 14 + kick2D.x * 10, -(up * 11 + kick2D.y * 10))` in pixels, after the settings table of section 3.6.
- It applies a covering `scale` sized for everything that can move the picture this frame, noise and kick together.

```text
reach = |kick2D|                                    what is left of the kick, zero to one after gain
scale = 1 + 2 * max((amount * 14 + reach * 10) / width, (amount * 11 + reach * 10) / height)
```

  No noise channel exceeds `amount` and no kick component exceeds `reach`, so the translation never exceeds half of what the scale adds on each side. The first draft sized the scale from trauma alone, and a kick arriving with little or no trauma slid the picture off its frame and showed a border. A test in `D-06` applies a full kick with zero trauma and asserts that all four corners of the frame stay covered on every tick of the kick. The frame clips overflow (*inferred*: `D-06` confirms or adds the clip).
- It applies no roll.
- The shell forwards the shake-strength setting to the host with `setShakeStrength(settings.shakeStrength / 100, host)` at the site where it forwards `motion`.

### 3.8 Squash response

*Planned, unit `D-07`.* `core/feel/display.ts` computes squash with `Math.cos` and replaces overlapping hits with the larger one, which pops (*measured*, audit site `A22`). The squash becomes a second-order response per target: a hit adds its `amount` to the current value, clamped to `[-1, 1]`, and the value then rings back to zero. The authored `ticks` still sets the length: `frequency = min(1.5 / secondsFromTicks(ticks), secondOrderCeiling(0.45, secondsFromTicks(1)))`, `dampingRatio = 0.45`, `initialResponse = 0`. The ceiling is 9.87 Hz at 60 ticks per second, so a squash shorter than 10 ticks rings at 9.87 Hz and stays a clean ring. The response steps once per drawn tick, catches up at most 8 ticks, resets beyond that, and clears on rewind. It is presentation-only.

### 3.9 `springToward` legacy note and caller migration

*Measured.* `tests/no-shims.test.ts` scans every `packages/*/src/**/*.ts` file and fails when it finds a `@deprecated` tag it does not expect. Its list of expected tags is empty.

*Planned.* `springToward` and `Spring` stay exported with unchanged behaviour. Their TSDoc gains one plain sentence, `Legacy: prefer stepSecondOrder.`, and no `@deprecated` tag. The same rule covers every legacy export this document keeps: `feelShake` (section 3.6) and the in-place camera forms (section 6.4). What stops new callers is the import guard of `S-06`, not a tag. `packages/core/tests/features/maths/spring.test.ts` stays and keeps pinning the identity return and the `RangeError`. Removal is a post-gate change with a changelog entry.

A legacy call `{ speed, bounce }` corresponds to `{ frequency: speed, dampingRatio: 1 - bounce, initialResponse: 0 }`. The two are not bit-identical, because the integration order differs.

*Measured.* The 13 production call sites in 9 files, and the unit that migrates each.

| # | Site | Legacy settings | New settings `(frequency, dampingRatio, initialResponse)` | Unit |
| ---: | --- | --- | --- | --- |
| 1 | `3d/src/camera-modes/orbit.ts:128` pivot follow | 4, 0 | 3.8, 1.0, 2.0 (no steady lag) | `V-06` |
| 2 | `3d/src/camera-modes/orbit.ts:168` arm | 3, 0 | 3.5, 1.0, 0 | `V-06` |
| 3 | `3d/src/camera-modes/shoulder.ts:150` height | 2, 0 | 4.0, 1.0, 2.0 (ground anchor, no steady lag) | `V-06` |
| 4 | `3d/src/camera-modes/shoulder.ts:157` lead across | 1.5, 0 | 1.77, 1.0, 0 | `V-06` |
| 5 | `3d/src/camera-modes/shoulder.ts:158` lead along | 1.5, 0 | 1.77, 1.0, 0 | `V-06` |
| 6 | `3d/src/camera-rig/poses.ts:88` rail follow | 1.5, 0 | 2.0, 1.0, 0.5 | `V-08` |
| 7 | `3d/src/cameras/arm.ts:10` arm | 3, 0 | 3.5, 1.0, 0 | `V-06` |
| 8 | `3d/src/cameras/feel.ts:12` widen | 1.2, 0 | 3.0, 1.0, 0 | `V-07` |
| 9 | `3d/src/cameras/feel.ts:16` dip | 3, 0.3 | 3.2, 1.0, 0, driven by a velocity impulse | `V-07` |
| 10 | `3d/src/pose/solver.ts:44` `ease`, used by `feet.ts:70` and `solver.ts:112,113,120` | 3, 0 | Per subsystem, section 7.8 | `S-01` |
| 11 | `physics/src/movement-2d/ground.ts:111` hover | `hoverFrequency`, `1 - dampingRatio` | Shared hover policy | `P-02` |
| 12 | `physics/src/movement/capsule.ts:131` hover | `hoverFrequency`, `1 - dampingRatio` | Shared hover policy | `P-02` |
| 13 | `physics/src/movement/movement.ts:204` lean | `hoverFrequency`, 0 | 3.5, 0.9, 0 | `P-05` |

Tests that call `springToward` directly migrate with their unit: `3d/tests/features/pose-solver/solver.test.ts:187` in `S-01` and `3d/tests/features/shoulder-camera/shoulder.test.ts:147` in `V-06`. The generated references `docs/api/core.md` and `packages/tools/docs/api/core.md` are regenerated in `D-01`.

Unit `S-06` adds a test that fails if any production source in the repository imports `springToward`. It lands after the last migration.

### 3.10 Units

| Unit | Delivers | Depends on | Needs a browser | Size | Rollback |
| --- | --- | --- | --- | --- | --- |
| `D-01` | `core/dynamics` module with `secondOrderCeiling`, schema builder, plain-prose legacy note on `springToward`, operation-scan test, `tests/dynamics-ceilings.test.ts`, regenerated API reference | — | No | M | Revert. Additive |
| `D-02` | Quaternion helpers | — | No | S | Revert. Additive |
| `D-03` | `core/camera-shake` module, host setting, sampling in `display.prepare`, `cameraShake(renderer)`, legacy `feelShake` reader, stock strengths, reduced-motion ladder test | — | No | M | Revert with `D-04` to `D-06` first |
| `D-04` | 3D stage consumer: `shakeMode`, `shakeShare` and `shakeRoom` on `Shot`, one drawn shot for matrices and draw, summed bound, adapter noise removed | `D-03` | Yes | S | Revert. The adapter noise returns |
| `D-05` | 2D stage consumer | `D-03` | Yes | S | Revert |
| `D-06` | Shell fallback on the engine, covering scale sized from noise and kick, setting forwarded | `D-03` | Yes | S | Revert |
| `D-07` | Squash response | `D-01` | No | S | Revert |

---

## 4. Track 2 — Hair and Cloth Secondary Motion, and Two Figure-Seam Fixes

Track 2 starts after the two in-flight cloth items have merged (L5): PR #711, which wires capsule supports into `packages/cloth`, and PR #712, which fits hair at collars and hats. Every "baseline" below describes `origin/main` at the base commit. Section 4.11 lists what those two pull requests change underneath this track. Units must re-read the touched files after those items land, because both items edit files this track also edits (`packages/cloth/src/chains/`, `packages/characters/src/hair/hair-build.ts`, `packages/characters/src/garment-sew/collar.ts`, `packages/characters/src/garment-support/support.ts`).

### 4.1 Baseline: five root causes

*Measured.*

| # | Root cause | Evidence |
| ---: | --- | --- |
| 1 | Each vertex follows exactly one particle, although the shader blends four. | `packages/3d/src/shaders/shared/cloth.ts` sums four weighted particle offsets per vertex. `packages/characters/src/cloth/cloth-bind.ts` fills all four index slots with the nearest particle and writes weight 1 into the first slot. Hair skips the flexion pass, so every hair vertex has weights `[1, 0, 0, 0]`. |
| 2 | Particles are chosen without regard to strand order. | `fitHair3D` builds each lock as an ordered 12-row strip but returns only `pins`, `rigid` and `layers`. The binder then picks particles by greedy farthest-point sampling, so tips are picked first and parented to pinned roots, and mid-lock particles are parented to whatever is nearest. |
| 3 | The root is rigid and every free segment has the same response. | `packages/cloth/src/chains/proxies.ts` gives every hair segment stiffness 1.4, damping 0.32 and gravity 0.03, and treats every pinned or parentless particle as fixed. |
| 4 | The legacy solver suppresses the crown and ties damping to the tick rate. | `packages/characters/src/cloth/secondary.ts` clamps hair offsets by a quadratic of distance below the crown and keeps a fixed share of velocity per tick. |
| 5 | Garments share the single-particle binding and an ungraded pinned edge. | The same binder writes one spring particle and at most one flexion slot per garment vertex. The sheet step uses one stiffness and one damping for every row below the pinned row. |

Two further facts shape the design.

- *Measured.* In `packages/cloth/src/chains/springbone.ts`, whenever colliders exist, every simulated tick builds a new collider object, shape and vectors for each of them.
- *Measured.* `packages/cloth` accepts wind as `(tick) => number` and applies it along `+X` only.

Root cause 4 is not fixed in place. The legacy solver is retired by the item that follows this track (section 1.3).

### 4.2 Why no shader changes are needed

*Measured.* `clothOffset(read, particles, influence)` in `packages/3d/src/shaders/shared/cloth.ts` already computes `w.x·O[p.x] + w.y·O[p.y] + w.z·O[p.z] + w.w·O[p.w]` from the `_CLOTH_PARTICLES` and `_CLOTH_WEIGHTS` attributes. Smooth binding is therefore a change to the numbers written into two existing attributes. Invariant N9 holds for the whole track, and every Track 2 review confirms it with `git diff --stat -- packages/3d/src/shaders`.

### 4.3 Data contracts

*Planned.*

**Hair mesh (`C-05`).** The result of `fitHair3D` gains two arrays.

```ts
/** One value per vertex. Arc length in metres from the strand's root row along its centre-line. Zero on vertices that belong to no strand. */
strandArc: Float32Array
/** One value per vertex. The strand a vertex belongs to, or 0xffff for the scalp cap and lashes. */
strandIds: Uint16Array
```

Every strip built along the 12-row spine gets a strand identifier: lining strips, layer locks, pieces and wisps (*inferred* for lining strips: `C-05` confirms they are row-ordered). Vertices listed in `rigid` get `0xffff`. `strandArc` is the summed distance between row centres from the root row to the vertex's row. It is a length and not a share of the strand, because the binder compares strands of different lengths inside one group (section 4.4). A share would tell a 5 cm bang and a 30 cm lock that their tips are the same place.

**Binder input (`C-06`).** `characters/cloth` precedes `characters/hair` in `modules.json`, so the binder cannot import from `hair`. The two arrays reach `bindCloth(garment, hair)` as optional fields of its `hair` argument, passed by the existing caller in `characters/outfit/outfit.ts`. A mesh without them is bound by the garment rule in section 4.5.

**Spring particle (`C-02`).** The spring variant of the particle schema in `packages/3d/src/figure-draw/cloth/binding.ts` gains three optional fields.

```ts
/** Position along the strand or panel, zero at the anchored end and one at the free end. */
depth: weight.optional()
/** Bind-pose surface normal at a soft root. The root slides across it and never moves along it. */
normal: direction.optional()
/** Largest offset in metres. Replaces the region curve's cap for this particle. */
cap: distance.optional()
```

The meaning of the existing fields is extended, not changed.

| `pinned` | `parent` | `depth` | Meaning |
| --- | --- | --- | --- |
| `true` | any | any | Fixed. Offset is always zero. |
| `false` | `-1` | present | Soft root. Follows its own skinned rest point with the root response and the root offset cap. With a `normal`, it moves only in the plane across that normal. |
| `false` | `-1` | absent | Fixed, as today. Keeps older figure files unchanged. |
| `false` | `>= 0` | present | Free node at that depth. |
| `false` | `>= 0` | absent | Free node. The solver derives depth as hops from the root divided by the longest chain's hops. |

A `cap` of zero holds a particle at rest without changing its place in the chain. The binder writes it for hair under a hat (section 4.4).

The schema is a non-strict object (*measured*), so older readers ignore the new field and older files stay valid. No format number changes.

### 4.4 Hair binding: guide strands and four-particle weights

*Planned, unit `C-06`.*

**Guide count.** `guideCount = clamp(round(strandCount / 3), 8, 12)`, or `strandCount` when there are fewer than 8 strands.

**Ordering strands.** The azimuth of a strand is the core `angleOf` of its root-row centre about the vertical axis through the centroid of the `rigid` cap vertices. Strands are sorted by azimuth, ties by strand identifier. If the largest azimuth gap between neighbours exceeds 45 degrees, the ring is treated as open at that gap, so strands on either side of a face opening never blend with each other.

**Forming guides.** The sorted strands are split into `guideCount` contiguous groups of near-equal size. Inner and outer layer locks at the same azimuth fall into the same group, so layers move together and do not pass through each other. A group boundary is forced wherever hat cover starts or ends (see "Headwear" below), so a covered strand and an uncovered one never share a guide.

**Guide length.** A guide is as long as the longest strand in its group: `guideLength = max(strandArc)` over the group's vertices. Its four nodes sit at arc lengths `0`, `guideLength / 3`, `2 * guideLength / 3` and `guideLength`. A node's rest position is the mean, over the group's strands that reach that arc length, of the strand centre-line there. A short strand contributes to the nodes it reaches and to no others. Every strand reaches the root node. A node's skinning joints and weights are copied from the group's vertex nearest its rest position.

**The anchor** sits at the centroid of the `rigid` cap vertices. A guide root's `normal` is the unit vector from that centroid to the root's rest position in the bind pose.

**Particles written.**

| Particle | `pinned` | `parent` | `depth` | Count |
| --- | --- | --- | --- | ---: |
| Anchor for the cap and lashes | `true` | `-1` | — | 1 |
| Guide root, with its scalp `normal` | `false` | `-1` | `0` | `guideCount` |
| Guide upper-mid | `false` | root | `1/3` | `guideCount` |
| Guide lower-mid | `false` | upper-mid | `2/3` | `guideCount` |
| Guide tip | `false` | lower-mid | `1` | `guideCount` |

Hair uses at most `1 + 4 * 12 = 49` of the 128 secondary nodes, leaving at least 79 for garments and flexion. Parents always precede children. The existing error for exceeding 128 nodes stays.

**Weights per vertex.** For a vertex on a strand with sorted rank `ρ` and arc length `strandArc`:

```text
A, B = the two guides whose group centres bracket ρ (the same guide twice at an open end)
wB   = smoothStep((ρ - centre(A)) / (centre(B) - centre(A)))      wA = 1 - wB
t    = clamp(strandArc / (wA * guideLength(A) + wB * guideLength(B)), 0, 1)
s    = min(2, floor(3 * t))                                       u  = 3 * t - s

particles = [ A[s], A[s + 1], B[s], B[s + 1] ]
weights   = [ wA * (1 - u), wA * u, wB * (1 - u), wB * u ]        then normalised to sum to one
```

Cap and lash vertices get the anchor in all four slots with weights `[1, 0, 0, 0]`.

**Why `u` is linear.** When a head turns, a lock swings about its root nearly rigidly, and each point on it moves in proportion to its arc length. A linear blend between two nodes reproduces that exactly, so a straight lock stays straight. A smoothstep along the strand would flatten the blend at every node and steepen it between them, bending a straight lock into a shallow S of about 5 degrees at each third of its length. Smoothstep stays across guides, in `wB`, where neighbouring locks are not one rigid body and a soft hand-over is what is wanted.

**Why `t` is measured against the guide.** A strand's `t` is its arc length over the guide's length, not over its own. A 5 cm bang in a group with a 30 cm lock ends at `t = 0.17`. It blends the guide's root and upper-mid nodes only, and its tip can move at most 11 mm. Measured against its own length, the same bang would reach `t = 1`, take the tip node's full weight, and swing 55 mm from a 5 cm strand. The guide length is blended across neighbours with the same `wA` and `wB`, so `t` is continuous around the head.

**Headwear.** *After PR #712* the hair fit records which strand root rows a hat covers and where a collar meets the hair (`garment-contact/worn.ts`; *inferred*: `C-06` confirms the shape of that data and the caller that passes it to the binder). A guide whose group is under a hat writes `cap: 0` on its root and upper-mid nodes. Hair under a hat does not slide or lift. The part of the lock below the brim still moves, from the lower-mid node down, and collides with the hat's inner support and the collar supports (section 4.6).

**Result.** A root-row vertex follows only guide roots, which slide at most 4 mm across the scalp and never lift from it. One row down it already blends a little of the upper-mid node. Motion therefore grows continuously from the scalp to the tip, and across the head, with no boundary where a vertex switches from one particle to another.

**Tests.** Weights sum to one within `1e-6`. Every slot index is in range. For every strand, the maximum possible offset (weights times the per-depth caps of section 4.6) is monotonic in row. No vertex of one side of an open ring references a guide of the other side. The binder is deterministic: two runs produce identical arrays. A 5 cm strand grouped with a 30 cm strand has a maximum possible tip offset of at most 12 mm. With a guide's four nodes displaced in proportion to their arc length, every vertex of a straight strand in that group stays on one line within `1e-5` m. A guide under a hat writes `cap: 0` on exactly its root and upper-mid nodes, and no group contains both covered and uncovered strands.

### 4.5 Garment binding: k-nearest weights and ordered parents

*Planned, unit `C-07`.*

- **Sampling** is unchanged: a third of the budget for pins, a third for free edges, the rest by farthest-point sampling of the interior.
- **Depth.** A particle's depth is its distance from the nearest pinned particle of the same mesh, divided by the mesh's largest such distance. Pinned particles have depth 0.
- **Order and parents.** Particles are written in order of increasing depth. A free particle's parent is the nearest particle with strictly smaller depth. This removes the case where a mid-panel particle is parented to a hem particle.
- **Weights.** Each vertex takes its three nearest spring particles of the same mesh with weights proportional to `1 / (distance² + (0.001 m)²)`, normalised to `1 - flexionShare`. The fourth slot keeps the strongest flexion envelope, as today. Fixed vertices keep the anchor. A vertex that coincides with a pinned particle gets that particle alone.

**Tests.** Weights sum to one. Parents precede children and have smaller depth. A panel bound twice produces identical arrays. A characterisation test on the two reference outfits confirms that no vertex's largest slot weight is 1 except pinned and fixed vertices.

### 4.6 Graded strand solver in `packages/cloth`

*Planned, unit `C-08`.* New module `strands` in `packages/cloth`. It takes over the spring particles (`hair`, `hem`, `soft`) that `chains` moves today. The spring-bone solver in `chains` keeps two jobs: explicit joint chains (`SecondaryFigure.chains`) and the row-following fallback for sheets.

**Module layout after Track 2.** `packages/cloth/modules.json` becomes `["components", "chains", "strands", "sheet-step", "sheet"]`.

| Module | Files | Projected lines |
| --- | --- | ---: |
| `components` | `sheet.ts`, and `pose.ts` after PR #711 | 46 |
| `chains` | `proxies.ts`, `springbone.ts` with the collider pool inside it | 300 |
| `strands` | `curves.ts`, `solver.ts`, `project.ts` | 320 |
| `sheet-step` | `step.ts` | 195 |
| `sheet` | `node.ts`, `fallback.ts` | 215 |

`sheet/node.ts` imports `skinned` from `chains/proxies.ts` and `sheetStep` from `step.ts` (*measured*), so the order above has no reverse import. `strands` imports `poseBodyColliders` from `components/pose.ts`, which precedes it. `step.ts` imports nothing from `node.ts` or `fallback.ts` (*measured*).

**Response curves.** One data table, `strands/curves.ts`. Values between knots are linear in depth. No power function is used.

| Region | Depth | Frequency (Hz) | Damping ratio | Initial response | Offset cap (m) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `hair` | 0 | 14.0 | 1.15 | 0.2 | 0.004 |
| `hair` | 1/3 | 7.5 | 0.85 | 0.0 | 0.018 |
| `hair` | 2/3 | 4.5 | 0.68 | -0.1 | 0.036 |
| `hair` | 1 | 3.0 | 0.55 | -0.2 | 0.055 |
| `hem` | 0 | 10.0 | 1.00 | 0.1 | 0.010 |
| `hem` | 1 | 3.8 | 0.62 | -0.15 | 0.120 |
| `soft` | any | 9.0 | 0.95 | 0.1 | 0.020 |

The `hair` rows and the `hem` and `soft` responses are locked. The `hem` and `soft` offset caps are *planned* starting values to be confirmed at the visual sign-off (section 13, note R6).

**One tick, per figure.** State is three `Float32Array`s (offset, relative velocity, previous target) and two `Float64Array`s (previous rest point, previous rest velocity), three numbers per node, allocated once per figure.

```text
once per tick:
  rest[i]         = skinned rest point of node i from this tick's bone rows
  restVelocity[i] = (rest[i] - previousRest[i]) / tickSeconds
  bodyVelocity    = restVelocity of the anchor
  air3D           = wind3D - bodyVelocity                         air moving past the figure
  colliders       = objects.concat(figure.colliders, poseBodyColliders(figure, bones))

4 substeps of tickSeconds / 4, nodes visited parents first:
  for each node i:
    relativeVelocity[i] -= (restVelocity[i] - previousRestVelocity[i]) / 4
    target = offset[parent(i)] + air3D * depth(i) * depth(i) * 0.006        (the air term alone for a root)
    offset[i], relativeVelocity[i] = one second-order step per axis towards target, with the node's curve
    if i is a soft root with a normal:
        remove the part of offset[i] and of relativeVelocity[i] along the skinned normal
    if i has a parent:
        keep rest[i] + offset[i] at the bind-pose distance from rest[parent] + offset[parent]
    push rest[i] + offset[i] out of every collider (ball, capsule, plane)
    limit |offset[i]| to the node's cap: its own `cap` when present, else the curve's
    wherever a constraint moved the node, remove the relative-velocity component along that correction

once per tick:
  previousRest = rest          previousRestVelocity = restVelocity
```

The second-order step uses `secondOrderStep`, `secondOrderValue` and `secondOrderVelocity` from core (section 3.2) with the substep length. The step constants are built once per node when the figure is bound. Collider projection is plain arithmetic, so the strand path has no collider objects to pool.

**Substeps.** The solver takes 4 substeps per tick. At one step per tick and 60 ticks per second, the hair root `(14 Hz, 1.15)` has a ceiling of 4.15 Hz and the upper-mid node `(7.5 Hz, 0.85)` one of 5.62 Hz (section 3.3). Both would engage the stability term and run far softer than the locked curve says. At 240 steps per second the ceilings are 16.6 Hz and 22.5 Hz, and every row of the curve table holds its authored response, including the hem root `(10 Hz, 1.0)` at 19.1 Hz and soft particles `(9 Hz, 0.95)` at 20.1 Hz. Between knots the product of frequency and damping ratio falls with depth, so the root row is the tightest case. `tests/dynamics-ceilings.test.ts` checks every knot and the midpoint of every span at 1/240 s. The cost is four passes over at most 128 nodes per figure per tick.

**Galilean invariance.** The step above is world-space integration, written in coordinates relative to each node's rest point. It is equal to stepping the node's world position towards `rest + target` with feed-forward `k3 = k1` (`initialResponse = 2`) on the rest point's own motion, and with the curve's locked `initialResponse` on the parent-offset and air part only. The line `relativeVelocity -= change of restVelocity` is what carries the rest point's velocity: the node keeps its world velocity while its root speeds up, slows down or turns.

- A figure moving at constant velocity carries its hair with zero lag. The spring adds no steady trailing at a walk or a run, however fast.
- Acceleration shows as it should. While its rest point accelerates, a node settles `k2 * acceleration` behind: about 28 mm at the tip for 10 m/s². When the figure stops, the hair swings through and settles.
- The locked `(frequency, dampingRatio, initialResponse)` of the curve table describe how a node answers its parent's offset and the air. They are unchanged.
- Trailing at speed comes from the air. `air3D * depth² * 0.006` in still air is about 8 mm at the tip at a 1.4 m/s walk and 36 mm at a 6 m/s run, pointing backwards, and it turns with a gust.
- Offsets and relative velocities stay small numbers, so precision does not fall with distance from the world origin. The rest history is kept in `Float64Array`s for the same reason.

A rest point that moves more than 1.5 m in one tick is a teleport. The figure's nodes reset to rest with zero relative velocity. Section 13 note R21 records this reading of the locked curve.

**Roots slide and never lift.** A soft root may move at most 4 mm, and only in the plane across its `normal`. The solver skins the normal with the root's joints each tick (*inferred*: `C-08` skins it as the difference of two skinned points if `proxies.ts` has no direction transform). The part of the offset along the normal is removed in every substep, together with the same part of the velocity. A root can therefore slide across the scalp under a swinging lock, and can neither rise off the scalp nor sink into it.

**Body and headwear colliders.** *After PR #711* a figure carries `figure.colliders`, and `poseBodyColliders(figure, bones)` in `components/pose.ts` returns the posed body capsules. The strand solver collides against `objects.concat(figure.colliders, poseBodyColliders(figure, bones))`, the same list the spring-bone path uses, so hair, hems and chains agree on where the body is. *After PR #712* that list includes the hat's inner support and the collar supports. Every free node collides with them, so a lock cannot swing up through a brim or into a high collar. Guide roots and upper-mid nodes under a hat carry `cap: 0` from the binder and do not move at all.

**Time handling** is the existing contract: the solver advances once per elapsed tick, in four substeps, and resets every node to rest with zero offset when the elapsed tick count is not an integer, is negative, or exceeds 8.

**Reduced motion.** When the figure's `lessMotion` flag is set or the `cloth:motion` presentation flag is off, every offset is zero and the state is held at rest.

**Wind.** `cloth({ wind })` accepts `(tick: number) => number | Vector3D`. A number keeps today's meaning, a speed along `+X`. A vector is an air velocity in metres per second in drawing space. Chains, strands and sheets all receive the vector. With no callback there is no wind, as today.

**Pooled colliders in `springbone.ts` (`C-04`).** *Measured:* `tests/package-boundaries.test.ts` allows an import of `@pixiv/three-vrm-springbone` from exactly one file, `packages/cloth/src/chains/springbone.ts`. The pool needs that library's shape classes, so it lives inside that file. A separate `chains/colliders.ts` would fail the boundary test. The pool keeps one collider object per input collider and updates offset, tail, normal and radius in place. It rebuilds only when the number of colliders or a collider's shape changes.

The pool preserves what PR #711 adds to the same file: the `Sphere` and `Capsule` subclasses that keep a contact normal finite when a joint sits exactly on a shape's centre or axis, and the `clear(point)` pass that runs after contacts are resolved. Pooled objects are instances of those subclasses, and the clearing pass runs on them unchanged.

A test steps 600 ticks with three colliders and asserts exactly three collider constructions. The finite-normal and clearing tests of PR #711 pass without edits.

**Typed sheet key (`C-04`).** `provider.ts` stops comparing sheets by `JSON.stringify`. It compares the fields of the `ClothSheet` trait directly.

**Listener regression (`C-04`, invariant N7).** A new Node test builds a figure with secondary motion through the provider, steps it, releases it, and repeats for five cycles. It counts the listeners registered on every Three.js event dispatcher the provider created or reached. The count after cycles 2 to 5 must equal the count after cycle 1. The baseline is taken after the first cycle, not before it, because the first registration may leave one persistent listener behind (section 13, note R7).

**Existing invariants.** `packages/cloth` must still import in plain Node with no GPU (N5), and `tests/bundle.test.ts` must still find one Three.js core and no `WebGLRenderer` bytes (N6). `strands` imports only `@automataframework/core`, types from `@automataframework/3d`, and `components/pose.ts`. It never imports the spring-bone library (N18).

### 4.7 Two figure-seam fixes

*Planned.*

**Per-registration token (`C-01`).** *Measured:* `addFigureDeformer(engine, deformer)` in `packages/3d/src/figure-draw/deform/deformers.ts` returns a remover that deletes the stored entry when it is still the same deformer object. If the same deformer is registered, removed and registered again, a late call of the first remover deletes the second registration. The fix stores a fresh token with each registration and deletes only when the stored token matches. The public signature does not change. A test registers twice, calls the first remover twice, and asserts the second registration is still active.

`figure-draw/deform` is at 686 code lines on the base commit and at 693 after PR #711, 7 below the failure line. The token alone would leave it at 699. `C-01` therefore starts by moving `overlays.ts` (187 raw lines) into a new module `figure-draw/overlays`, placed directly before `figure-draw/deform` in `packages/3d/modules.json`. The move is mandatory and is the unit's first commit. It changes no behaviour and no public export (*inferred*: `overlays.ts` imports nothing from the rest of `deform`. If it does, the helper it needs moves with it). The token fix is the second commit and adds at most 6 lines to a module then near 530.

**Public cloth-lattice setter (`C-02`).** *Measured:* `registerFigure(owner, id, parts, rig)` in `packages/3d/src/figure-draw/parts/register.ts` has no way to attach cloth data. Cloth reaches a geometry only through an internal `bindCloth(geometry, value)`, so a figure built at run time cannot have secondary motion. New exports from `@automataframework/3d`, implemented in `figure-draw/cloth`:

```ts
export const clothParticleSchema   // the existing particle union, with the optional `depth`
export type ClothParticle = z.infer<typeof clothParticleSchema>

/** Particles and per-vertex binding for one part of a figure built at run time. */
export type FigureClothLattice = {
  particles: ClothParticle[]
  /** Eight numbers per vertex: four particle indices, then four weights that sum to one. */
  attributes: Float32Array
  /** Maps bone rows to rig joints. Defaults to the rig's own joint order. */
  order?: number[]
  /** Shapes this part's nodes collide with, in joint space. */
  colliders?: readonly JointCollider[]
}

/**
 * Replaces the cloth lattices of a registered figure.
 * @param lattices - One entry per part, `undefined` for a part without cloth. Omit to clear every part.
 */
export function setFigureCloth(owner: FigureOwner, id: string, lattices?: readonly (FigureClothLattice | undefined)[]): void
```

`FigureOwner` stands for the type of `registerFigure`'s first parameter. The setter throws `RangeError` when the figure is not registered, when `lattices.length` differs from the number of parts, when `attributes.length` is not eight times a part's vertex count, when an index is out of range, or when the figure would exceed 128 secondary nodes. It validates particles with the particle schema and `colliders` with the `jointCollider` schema that PR #711 adds, and throws on the first entry that fails. Accepted colliders reach the solvers as `figure.colliders`. After a successful call the active secondary-motion provider's `release(figure)` runs, so solver state restarts from rest.

### 4.8 Sheet row gradient

*Planned, unit `C-09`.* The compute step and the fallback grade stiffness and damping by row, so a panel is firm at its pinned edge and loose at its free edge.

```text
grade        = smoothStep(row / (rows - 1))
rowStiffness = mix(1, stiffness, grade)
rowDamping   = mix(min(1, 3 * damping), damping, grade)
```

With the trait defaults (stiffness 0.9, damping 0.05) the row below the pin has stiffness near 1 and damping near 0.15, and the free row keeps today's values. The compute node lives in `packages/cloth`, so N9 still holds. This unit changes GPU compute output and follows the rendering review rules (N14).

### 4.9 Coexistence with the legacy solver

*Planned.* The cloth motion record needs `simulateCloth` to run on figures bound by the new binder. `C-06` adds a characterisation test that runs `simulateCloth` for 120 ticks on a newly bound figure and asserts finite, bounded offsets. If the legacy solver mishandles an unpinned particle with `parent = -1`, the unit adds the one-line guard that treats it as anchored. Nothing else in the legacy solver changes.

Fitted figure files committed to the repository are regenerated by the unit that changes their bytes (`C-06`, `C-07`). The base-figure models are inputs to fitting and stay untouched (N8).

### 4.10 Units

| Unit | Delivers | Depends on | Needs a browser | Size | Rollback |
| --- | --- | --- | --- | --- | --- |
| `C-01` | Mandatory `figure-draw/overlays` extraction, then the registration token in `addFigureDeformer` | PR #711 | No | S | Revert both commits |
| `C-02` | `setFigureCloth` with optional `colliders`, exported particle schema, optional `depth`, `normal` and `cap` | PR #711 | No | S | Revert. Additive |
| `C-03` | `sheet` split into `sheet-step` and `sheet` | `H-01` | No | S | Revert. File move only |
| `C-04` | Collider pool inside `springbone.ts`, wind vector, typed sheet key, listener regression test | PR #711, `C-03` | No | M | Revert |
| `C-05` | `strandArc` and `strandIds` from `fitHair3D` | PR #712 | No | S | Revert. Additive |
| `C-06` | Guide strands, length-normalised four-particle weights, scalp normals, headwear caps, legacy characterisation | `C-02`, `C-05` | No | M | Revert with regenerated figure files |
| `C-07` | k-nearest garment weights, ordered parents, depth | `C-06` | No | M | Revert with regenerated figure files |
| `C-08` | `strands` solver: 4 substeps, rest-relative stepping, tangent roots, body and headwear colliders, provider routing | `D-01`, `C-04`, `C-06`, `C-07` | Yes | L | Revert. Spring particles return to `chains` |
| `C-09` | Sheet row gradient | `C-03` | Yes | S | Revert |
| `C-10` | Keeper and Watchman motion journey (walk, turn, stop) on the new solver, capture harness for the motion record | `C-08`, `C-09` | Yes | M | Revert. Test-only |

### 4.11 What the two in-flight pull requests change under this track

These come from the independent technical review of the two branches. Each unit re-measures its own files on the merged tree before it edits them.

| Source | Change | Effect here |
| --- | --- | --- |
| PR #711 | `3d/figure-draw/deform` reaches 693 code lines | The `figure-draw/overlays` extraction in `C-01` is mandatory, not a contingency |
| PR #711 | `packages/cloth/src/components/pose.ts` exports `poseBodyColliders`. `components` is about 46 lines | `C-08` imports it and collides against `objects.concat(figure.colliders, poseBodyColliders(figure, bones))` |
| PR #711 | `springbone.ts` gains finite-normal `Sphere` and `Capsule` subclasses and a post-contact `clear(point)` pass | The pool of `C-04` is built from those subclasses, inside that file |
| PR #711 | A `jointCollider` schema and the `JointCollider` type | `FigureClothLattice.colliders` in `C-02` is validated with it |
| PR #711 | `characters/garment-support` gains `colliders.ts`. The module is at 591 to 605 code lines | `H-10` may not grow it |
| PR #712 | New module `characters/garment-contact` with `worn.ts` | `C-06` reads hat and collar cover from it |
| PR #712 | `characters/hair` reaches about 603 code lines | About 623 after `C-05`. A warning, below the failure line |

---

## 5. Track 3 — Shared 2D and 3D Floating Capsule

### 5.1 Baseline

*Measured.*

- `packages/physics/modules.json` is `["shared", "world", "bodies", "movement", "world-2d", "bodies-2d", "movement-2d"]`. `packages/physics` depends on `core`, `2d`, `3d` and the two deterministic physics engines.
- 3D hover (`movement/capsule.ts`) and 2D hover (`movement-2d/ground.ts`) each compute ride height, error, a settle deadband and a `springToward` correction clamped to `[-maxDownSpeed, maxUpSpeed]`. They have drifted: only 3D has edge tolerance, only 2D follows moving platforms.
- A capsule has one support flag, `grounded`, true after `groundedFrames` steady ticks (default 4 in 3D, 2 in 2D). Steering, turning, jumping and landing all read it. Landing feedback therefore lags by up to 67 ms in 3D, and one unsupported tick switches steering to air values.
- 3D gravity is the world's 9.81 m/s². With `jumpSpeed = 6.5` and `apexGravity = 0.5` a jump is tall and slow.
- 3D steering is a linear radial step (`acceleration = 40`, `deceleration = 50`), with both scaled by `airSteer = 0.35` in the air. Friction applies only above the target speed while input is held, never on release.
- 3D facing turns at a constant 720 degrees per second. Lean is smoothed with `springToward` at `hoverFrequency`, and is set to zero in one tick when fewer than `leanRays` rays hit.
- The 3D probe casts 5 rays. The 2D probe casts 3.
- `packages/worlds/src/play/play.ts` resets a capsule by deleting and assigning its internal fields through a cast.
- `packages/worlds/src/play/feel.ts` keeps its own footstep accumulator (stride 0.8 m) beside the one in `physics/shared/characters.ts` (step distance 1.4 m). A hard landing sends rumble and no camera trauma.
- `packages/sample-3d/src/features/cameras/follow.ts` builds a camera target by hand and passes `landed: 0`, so the landing dip never fires there.
- 3D and 2D world lifecycles duplicate slot lookup, start, stop, step, save and restore.

### 5.2 Module layout

*Planned.* New module `capsule` in `packages/physics`, placed after `shared` and before `world`. It holds policy as pure functions over numbers and imports only `@automataframework/core`. Rays, bodies and engine calls stay in `movement` and `movement-2d`.

| File | Contents |
| --- | --- |
| `capsule/hover.ts` | Hover policy |
| `capsule/support.ts` | Support state and landing rule |
| `capsule/steer.ts` | Planar steering, both modes |
| `capsule/turn.ts` | Facing and lean responses |

The world registry goes into `shared/world-registry.ts`.

### 5.3 Support state

*Planned, unit `P-02`.*

```ts
export type CapsuleSupport = {
  /** The probe holds the capsule this tick. */
  supported: boolean
  lastSupportTick: number
  steadyFrames: number
  /** `steadyFrames` has reached `groundedFrames`. */
  grounded: boolean
  /** Probe results are ignored before this tick. */
  ignoreSupportUntil: number
}
export function stepSupport(support: CapsuleSupport, held: boolean, tick: number, groundedFrames: number): CapsuleSupport
export function recentlySupported(support: CapsuleSupport, tick: number, supportGraceTicks: number): boolean
export function leaveSupport(support: CapsuleSupport, tick: number, ignoreTicks: number, supportGraceTicks: number): CapsuleSupport
```

`FloatingCapsule3D` and `FloatingCapsule2D` gain optional `supported`, `lastSupportTick` and `ignoreSupportUntil`. A capsule loaded from an older save has none of them. On first use they are initialised from `grounded` (N11). `grounded` and `steadyFrames` keep their meaning.

| Reader | Uses | Reason |
| --- | --- | --- |
| Jump permission (with coyote time), landing, braking and ground friction | `supported` | No lag. A capsule that has left a ledge brakes as a body in the air from the first tick |
| Response frequency and damping of steering and turning | `recentlySupported` with `supportGraceTicks = 15` (0.25 s) | One missed tick does not change how the stick answers |
| Footsteps, HUD, the camera target's `grounded` | `grounded` | Stable |

`leaveSupport` runs when a jump starts. It clears `supported` and `steadyFrames`, moves `lastSupportTick` out of the grace window, and sets `ignoreSupportUntil = tick + jumpIgnoreSupportTicks`. The default of 4 ticks stops the hover spring from recapturing a capsule whose rise was just halved by a short hop.

### 5.4 Hover policy

*Planned, unit `P-02`.* One function replaces both hover sites (audit sites `A4`, `A5`, finding `F15`).

```ts
export type HoverInput = {
  /** Ride height minus measured height. Positive when the capsule must rise. */
  error: number
  /** Speed away from the ground, relative to whatever the capsule stands on. */
  along: number
  /** One minus the share of probe rays that hit. */
  edgeShare: number
  seconds: number
}
export type HoverResult = { held: boolean; settled: boolean; speed: number }
export function hoverSpeed(rules: HoverRules, input: HoverInput): HoverResult
```

`HoverRules` is the subset of the floating settings the policy reads: `hoverFrequency`, `dampingRatio`, `heightTolerance`, `settleSpeed`, `maxUpSpeed`, `maxDownSpeed`, and the optional edge terms `edgeSlop`, `edgeSpeedBonus`, `edgeExtraSpeed` (zero when absent, as in 2D today).

```text
heightRoom = heightTolerance + edgeSlop * edgeShare
speedRoom  = settleSpeed + edgeSpeedBonus * edgeShare
held       = error >= -heightRoom and along <= speedRoom + edgeExtraSpeed

not held:  speed = along                                   (gravity acts; a jump passes through)
settled:   held and |error| <= heightTolerance and |along| <= settleSpeed  ->  speed = 0
otherwise:
  k1, k2, stableK2 as in section 3.3 with frequency = hoverFrequency
  springChange  = seconds * error / stableK2
  dampingChange = -seconds * k1 * along / stableK2, limited so that it can cancel `along` but never reverse it
  speed = clamp(along + springChange + dampingChange, -maxDownSpeed, maxUpSpeed)
```

The damping term is limited on its own before the sum is clamped. That is the separated clamp: a stiff, heavily damped hover on a long step cannot flip the sign of the vertical speed. Dimension-specific code computes `error`, `along` (platform-relative in 2D) and `edgeShare`, and writes `speed` back.

Schema limits widen with the new primitive: `hoverFrequency` up to 30 Hz (from 10), `dampingRatio` up to 2 (from 1).

**Ceiling.** The hover runs at one step per tick. It holds its authored frequency up to `secondOrderCeiling(dampingRatio, seconds)`: 4.77 Hz at critical damping and 60 ticks per second, 9.55 Hz at a damping ratio of 0.5 (section 3.3). Above that the stability term keeps it bounded and makes it softer than authored, which is the safeguard this policy is built on and is not an error. The hover is content, not a locked response, so it is not substepped. `P-03` adds a warning to the movement content check when `hoverFrequency` is above the ceiling for its damping ratio, so an author who types 12 Hz at critical damping learns that the capsule will ride at about 7.6 Hz and more heavily damped.

### 5.5 Movement settings, format 2

*Planned, unit `P-03`.* `movementSchema3D` and the 2D movement kind move from format 1 to format 2. New and changed fields, with 2D values in pixels at the 2D default of 16 pixels per metre.

| Field | 3D default | 2D default | Format-1 value pinned by the upgrade |
| --- | ---: | ---: | --- |
| `dynamics` (`'secondOrder'` or `'linear'`) | `'secondOrder'` | `'linear'` | `'linear'` |
| `responseFrequency` (Hz) | 1.8 | 1.8 | — (unused in `'linear'`) |
| `dampingRatio` | 0.5 | 0.5 | — |
| `groundedDampingMultiplier` | 1.5 | 1.5 | — |
| `groundedInitialResponse` | 0.3 | 0.3 | — |
| `airDampingMultiplier` | 1.4 | 1.4 | — |
| `airDeceleration` | 20 m/s² | 320 px/s² | — (unused in `'linear'`) |
| `airSteer` | 0.6 | 0.6 | 0.35 |
| `fallGravity` | 28 m/s² | omitted (world gravity) | omitted (world gravity) |
| `jumpSpeed` | 8.5 m/s | 104 px/s | 6.5 m/s, 104 px/s |
| `apexSpeed` | 1.5 m/s | 16 px/s | 1 m/s, 16 px/s |
| `jumpIgnoreSupportTicks` | 4 | 4 | 0 |
| `supportGraceTicks` | 15 | 15 | 0 |
| `turnFrequency` (Hz, 3D only) | 2.5 | — | — (unused in `'linear'`) |
| `turnDampingRatio` (3D only) | 0.75 | — | — |
| `leanFrequency` (Hz, 3D only) | 3.5 | — | 3.5 |
| `leanDampingRatio` (3D only) | 0.9 | — | 0.9 |
| `leanSupportTicks` (3D only) | 12 | — | 12 |
| `landAirTicks` | 4 | 4 | 6 |
| `landCooldownTicks` | 6 | 6 | 0 |
| `landStepUp` | 0.5 m | 8 px | omitted (rule off) |
| floating `probeRays` (5 or 9, 3D only) | 9 | — | 5 |
| floating `leanRays` range (3D only) | 1 to 9, default 2 | — | unchanged |
| floating `groundedFrames` | 4 | 2 | unchanged |
| `walkStepDistance` | 0.7 m | 11.2 px | equal to `stepDistance` (one fixed step length) |
| `walkShare` | 0.4 | 0.4 | — |

**2D keeps its jump.** The 2D defaults for `fallGravity`, `jumpSpeed` and `apexSpeed` are the format-1 values. A 2D jump stays `104² / (2 * 157)`, about 34 px or 2.1 tiles of 16 px (*inferred*: 2D world gravity is 9.81 m/s² at 16 px per metre). The 3D arc scaled to pixels would rise 20.6 px, about 1.3 tiles, and existing side-view layouts built for a two-tile jump would stop being playable. 2D shares the policy code and the new support, landing and step fields. It does not share the 3D arc (section 13, note R17).

**Air and ground response.** `airDampingMultiplier = 1.4` gives a damping ratio of 0.7 in the air. `groundedInitialResponse = 0.3` gives a start on the ground some weight without making it sluggish. Section 5.7 has the numbers.

Fields not listed keep their format-1 definition and default: `speed`, `acceleration`, `deceleration`, `groundFriction`, `airFriction`, `slopeLimit`, `sprint`, `turnRate`, `leanShare`, `leanMost`, `markReach`, `coyoteTicks`, `jumpBufferTicks`, `landDrop`, `appearTicks`, `hopCut`, `apexGravity`, `cornerNudge`, `stepDistance` (1.4 m, the step length at full speed), and the 2D-only wall and drop fields.

**Upgrade rule.** The format 1 to 2 upgrade writes the pinned value for every field in the right-hand column that the file does not set. A format-1 file therefore keeps its jump arc, air control, steering model, probe and landing thresholds. What changes for it is shared code: the support split (section 5.3), the hover policy's stability clamp, and lean that eases out where it used to snap. These are corrections and are not gated by a setting. The upgrade preserves tuning. It does not preserve tick-exact trajectories (section 13, note R3).

**Tests that move with the format.** Three existing tests pin tick-exact motion and are migrated by name, not left to fail.

- `packages/physics/tests/features/movement/movement.test.ts` builds its settings in code, so it would silently receive the format-2 defaults. `PHY-35` (turning takes the short arc and stops exactly on target) and both `PHY-36` tests (accelerate, stop, sprint and steer in the air; a push cannot climb a 50 degree slope) pass `dynamics: 'linear'` with the pinned format-1 values, and keep every assertion. `P-03` makes that change.
- New tests beside them cover `'secondOrder'`: a start reaches full speed without exceeding it, a mid-air reversal overshoots by less than 5 percent, a release stops exactly at zero, and a flick turn finishes after the stick is released (`P-04`, `P-05`).
- `tests/characterization/states.snap` is re-baselined for its `capsule` entry by the unit that changes the stored capsule state (`P-02`, `P-03`), with the diff reviewed key by key. No other entry may move in those units.

**Settings built in code.** A game that builds movement settings in code and names no values receives the format-2 defaults. The changelog lists the pinned values to pass for the old feel.

**Validation.** `fallGravity` with a world whose gravity is zero is rejected when the capsule is created, with a message naming both settings.

### 5.6 Gravity and the jump arc

*Planned, unit `P-06`.* The capsule already sets its body's gravity scale each tick: zero while held, otherwise the apex share from `jumpTiming` (*measured*). With `fallGravity` set, the scale while not held becomes `fallGravity / worldGravity * apexShare`. With it omitted the scale is `apexShare`, exactly as today. The physics engine still integrates gravity, so no second integration path exists.

| 3D | Format 1 | Format 2 default |
| --- | ---: | ---: |
| Gravity while airborne | 9.81 m/s² | 28 m/s² |
| `jumpSpeed` | 6.5 m/s | 8.5 m/s |
| Height before apex hang, `jumpSpeed² / (2 · gravity)` | 2.15 m | 1.29 m |
| Time in the air before apex hang, `2 · jumpSpeed / gravity` | 1.33 s | 0.61 s |

Coyote time, jump buffering, the short-hop cut, apex gravity and the corner nudge are kept unchanged. They are what make the shorter arc expressive.

The table is for 3D only. 2D leaves `fallGravity` unset and keeps `jumpSpeed = 104` px/s, so its arc is the format-1 arc (section 5.5).

### 5.7 Steering

*Planned, unit `P-04`.* One function serves 3D ground-plane steering and both 2D modes (finding `F16`, audit sites `A2`, `A7`).

```ts
export type SteerState = { acceleration2D: Vector2D; previousTarget2D: Vector2D }
export function steerState(): SteerState
/** `supported` is the probe's answer this tick. `recent` is true through the support grace window. */
export type SteerSupport = { supported: boolean; recent: boolean }
/**
 * @param velocity2D - Planar velocity now, relative to whatever the capsule stands on.
 * @param wish2D - Wanted planar velocity, with analog strength and sprint already applied.
 */
export function steerPlanar(
  velocity2D: Vector2D, wish2D: Vector2D, support: SteerSupport, rules: SteerRules, state: SteerState, seconds: number,
): { velocity2D: Vector2D; state: SteerState }
```

`support.recent` is `recentlySupported(...)`. In 3D the two components are `x` and `z`. In 2D side view the second component is zero. In 2D top-down both are used.

**`'secondOrder'` mode.**

```text
input held:
  frequency       = responseFrequency * (recent ? 1 : airSteer)
  dampingRatio    = dampingRatio * (recent ? groundedDampingMultiplier : airDampingMultiplier)
  initialResponse = recent ? groundedInitialResponse : 0
  step { value2D: velocity2D, velocity2D: state.acceleration2D, previousTarget2D: state.previousTarget2D }
       towards wish2D
  velocity2D = the stepped value

input released (wish2D is zero):
  state = steerState()
  move velocity2D straight towards zero by (supported ? deceleration : airDeceleration) * seconds, stopping exactly at zero

both:
  if |velocity2D| > |wish2D| > 0:
      scale velocity2D by max(|wish2D| / |velocity2D|, 1 - (supported ? groundFriction : airFriction) * seconds)
```

The value is read from the body every tick, so collisions and knock-back are respected. In the air `airSteer` lowers how quickly the capsule answers the stick, and does not lower the speed it aims for, so a running jump keeps its speed. Braking in the air is its own setting and no longer shares `airSteer`.

**Two readers of support.** How the stick answers (`frequency`, `dampingRatio`, `initialResponse`) reads `recent`, so one missed probe tick on a stair edge does not change the handling. What slows the capsule (`deceleration` against `airDeceleration`, `groundFriction` against `airFriction`) reads `supported`. A capsule that walks off a ledge and has its stick released three ticks later is in the air, and brakes at `airDeceleration = 20` m/s². Reading the grace window there would apply the ground's 50 m/s² to a falling body for a quarter of a second and stop it dead in mid-air.

**Damping in the air.** With `airDampingMultiplier = 1.4` the damping ratio in the air is `0.5 * 1.4 = 0.7`. Reversing direction in mid-air then overshoots the wanted speed by under 5 percent. The first draft's 0.75 gave a ratio of 0.375 and an overshoot of 28 percent, which reads as the capsule being flung past where the stick points.

**A start on the ground.** With `groundedInitialResponse = 0.3` and a damping ratio of 0.75, a start from rest carries about 20 percent of the wanted speed after 50 ms, against about 12 percent with an initial response of zero (both from the continuous step response at 1.8 Hz). The stick is felt at once and the run-up still has weight.

**`'linear'` mode** is the existing radial step, moved into the helper with its operation order unchanged.

**Resets.** `SteerState` is cleared on reset, teleport, 2D wall contact and 2D wall kick, so stored momentum does not fight a wall jump. A corner nudge does not clear it.

### 5.8 Facing and lean

*Planned, unit `P-05`.*

**Facing (`A3`).** In `'secondOrder'` mode, while input is held, yaw steps with `stepSecondOrderAngle` towards the input direction at `turnFrequency = 2.5`, `turnDampingRatio = 0.75`, `initialResponse = 0`. The angular velocity is clamped to plus or minus `turnRate`. When input stops, `turnTarget` keeps the last input direction and yaw keeps stepping towards it until it has settled: less than 0.25 degrees to go and slower than 1 degree per second. It then snaps to the target with zero velocity. A 180-degree flick therefore finishes after the stick is released. The first draft zeroed the angular velocity on release and froze the capsule partway through the turn. New input replaces the target at any time. In `'linear'` mode facing turns at the constant `turnRate`, as today. The hidden capsule state gains `turnVelocity` and `turnTarget`.

**Lean (`A6`).** Lean is a `SecondOrderState` stepped every tick at `leanFrequency = 3.5`, `leanDampingRatio = 0.9`, `initialResponse = 0`. Its target is `min(leanMost, slope * leanShare)` while at least `leanRays` rays hit. When fewer hit, the target holds its last value for `leanSupportTicks = 12` ticks since `lastSupportTick`, then becomes zero. Lean is assigned directly only by a reset. It never snaps.

### 5.9 Probe, landing and the landing mark

*Planned, unit `P-06`.*

**Probe.** With `probeRays = 9` the 3D probe casts the centre ray, four rays at `rayRing` along the axes, and four on the diagonals at `rayRing * 0.7071067811865476` per component. Distance is the smallest hit distance, the normal is the normalised mean of hit normals, and `edgeShare = 1 - hits / probeRays`.

**Landing.** A landing fires on the tick `supported` becomes true when all of these hold.

```text
airTicks >= landAirTicks
tick - lastLandTick >= landCooldownTicks
tick - appearedTick >= appearTicks
drop >= landDrop   or   (landStepUp is set and rise >= landStepUp and drop >= 0.05 m, or 0.8 px in 2D)
```

`drop` is the peak height minus the landing height. `rise` is the landing height minus the take-off height. The second clause reports a landing after jumping up onto a ledge, where the fall is short. Because the rule reads `supported`, landing sound, dust, camera dip and shake start on the contact tick.

**Stairs.** Walking or running down a flight of stairs leaves and regains support on every step. None of those is a landing. `landAirTicks = 4` rejects the shortest of them and `drop >= landDrop` rejects the rest (*inferred*: `P-06` confirms the default `landDrop` is larger than one stair rise. If it is not, the unit sets the format-2 default to 0.3 m and pins the old value for format 1). A regression test walks and runs a capsule down twelve 0.2 m steps and asserts zero landings: no `land` event, no dip, no dust, no shake. A second test drops the same capsule 1 m and asserts exactly one.

**Landing mark.** `landingMark` starts its ray 0.15 m above the capsule's feet so a slightly sunk capsule still finds the floor.

### 5.10 2D specifics

*Planned, units `P-04` and `P-08`.*

- **Moving platforms.** Steering runs on velocity relative to the platform, as the 2D `steer` already does. The hover policy receives platform-relative `along`.
- **Walls.** Wall contact and wall kick clear `SteerState`.
- **One-way floors.** Pressing drop-down sets `steadyFrames = 0`, clears `supported`, and ignores support for one tick, so the capsule releases at once.
- **Crush.** While the crush probe reports less clearance than the capsule needs, the hover policy's upward speed is limited to the speed of the surface below. A stiff hover cannot drive the body into a ceiling, and the crush counter keeps counting on geometry alone (section 13, note R5).
- **Corner nudge.** Unchanged. It does not clear steering state.

### 5.11 World registry and reset

*Planned.*

**Registry (`P-01`, finding `F14`).** `shared/world-registry.ts` exports an internal `worldRegistry(name, adapter)` that owns the slot lookup, the live-world error, start, stop, step, save, restore and the world count. `world/world.ts` and `world-2d/world.ts` each supply an adapter for their engine. Every public export keeps its name and behaviour, and snapshot bytes do not change. The registry imports neither engine, so a 2D game still bundles no 3D engine.

**Reset (`P-07`, finding `F25`).**

```ts
/** Puts a capsule back into its just-appeared state, optionally at a new place. */
export function resetFloatingCapsule3D(simulation: Simulation, capsule: FloatingCapsule3D, position3D?: Vector3D): void
export function resetFloatingCapsule2D(simulation: Simulation, capsule: FloatingCapsule2D, position2D?: Vector2D): void
```

Each moves the body when a position is given, zeroes its velocity, clears jump timers, steering, turn, lean, air and peak tracking, support and `landed`, records the appear tick, and restores the gravity scale. `worlds/play/play.ts` calls `resetFloatingCapsule3D` and loses its cast and its field assignments.

### 5.12 Landing and footstep feel

*Planned, unit `P-09`, finding `F24`.*

- `updateLandingFeel` keeps its signature. It stops keeping its own distance accumulator and uses `footsteps` from `physics/shared/characters.ts`.
- It triggers the existing `Events.land` and `Events.step` with an `Impact` carrying `position3D` and, for a landing, `strength = clamp(speed / (2 * hardLanding))`. A landing at exactly `hardLanding` has strength 0.5.
- Rumble, camera trauma and kick come from the feel table. `packages/worlds` exports stock rows.

```ts
/** Feel rows for capsule landings. A hard landing shakes and kicks the camera downward. */
export const landingFeelEntries: readonly FeelEntry[]
```

  The hard-landing row is `{ event: 'land', fromStrength: 0.5, scaleByStrength: true, camera: { trauma: 0.4, kickPercent: 35 }, haptics: … }`, with the haptics values the function sends today. Scaled by strength, trauma runs from 0.2 at `hardLanding` to 0.4 at twice that speed.
- A game whose feel table has no row for an event still gets the stock row. `core/feel` gains a small registration for default rows, used only for events the game's table does not mention (*inferred*: `P-09` confirms the fit with the feel module's row lookup and settles the exported name).
- Surface-keyed sounds (`land-<ground>`, `step-<ground>`) are still chosen in `updateLandingFeel`, because feel rows have no surface key. Section 13, note R8.
- **One step accumulator, scaled by speed.** `footsteps` in `physics/shared/characters.ts` counts steps where it counted metres. Each tick it adds `distance / stepLength` to the capsule's `stepPhase` and triggers `Events.step` every time `stepPhase` passes a whole number.

  ```text
  share      = clamp((speed / movement.speed - walkShare) / (1 - walkShare))
  stepLength = mix(walkStepDistance, stepDistance, smoothStep(share))
  ```

  With the defaults a step is 0.7 m long at a walk (40 percent of full speed or less) and lengthens smoothly to 1.4 m at full speed and at a sprint. Cadence then rises with speed the way a stride does, where one fixed length either patters at a run or plods at a walk. `updateLandingFeel` has no accumulator of its own. Its `stride` option stays and, when passed, fixes the step length at that value. A save that holds the old distance total is converted on load by dividing it by `stepDistance` (*inferred*: `P-09` confirms the saved field). Section 13, note R4.
- **The camera reads the same accumulator.** `capsuleCameraTarget` (section 5.13) hands `stepPhase` to the camera as `stridePhase`. The first-person head bob is driven by it, so the bob reaches its lowest point on the tick the footstep event fires (section 6.7).

### 5.13 Bridges from capsule to camera and figure

*Planned, unit `P-10`, finding `F49`.*

```ts
// @automataframework/physics
/** Describes a floating capsule to a follow camera, including the speed of a landing on the tick it happens. */
export function capsuleCameraTarget(simulation: Simulation | SimulationView, capsule: FloatingCapsule3D): CameraTarget

// @automataframework/worlds/play
export type CapsuleFigureOptions = {
  /** Animation layer that carries the walk. Default 1. */
  walkLayer?: number
  /** Planar speed at which the walk layer reaches full weight. Default: the movement settings' speed. */
  walkSpeed?: number
  hipLow?: number    // default 0.12
  hipHigh?: number   // default 0.95
}
/** Places a figure on its capsule, blends its walk by speed, and grounds its feet without probing its own body. */
export function syncCapsuleFigure(simulation: Simulation, entity: Entity, capsule: FloatingCapsule3D, options?: CapsuleFigureOptions): void
```

**Names.** Neither function has a 2D counterpart, and neither bare name collides with another export. `tests/dimension-names.test.ts` rejects an unpaired `3D` suffix in that case, so the names carry none. `resetFloatingCapsule3D` and `resetFloatingCapsule2D` keep theirs, because both forms exist.

`capsuleCameraTarget` returns the feet position, facing, body velocity, `grounded`, `landed` equal to the landing speed on the landing tick and zero otherwise, and `stridePhase` equal to the capsule's `stepPhase`. `packages/sample-3d/src/features/cameras/follow.ts` uses it, which removes the hard-coded `landed: 0`. `syncCapsuleFigure` replaces the hand-written bridge in `sample-3d/src/features/player/figure.ts`. The walk weight becomes continuous in speed where it was a threshold.

### 5.14 Examples

*Planned, unit `P-11`.* `packages/examples-3d/capsule/src/course.ts` steers relative to the camera: the wish direction is the stick rotated by the camera's yaw, and the stick's magnitude sets the speed. The example reads yaw from the orbit camera state of Track 4 and drops its hand-written orbit maths.

The 3D starter stays free of the physics engine. Its movement is covered in section 6.10.

### 5.15 Units

| Unit | Delivers | Depends on | Needs a browser | Size | Rollback |
| --- | --- | --- | --- | --- | --- |
| `P-01` | World registry | — | No | M | Revert. Internal |
| `P-02` | `capsule` module: support state and hover policy, both hover sites adopted | — | No | M | Revert |
| `P-03` | Movement format 2 in 3D and 2D, upgrades, optional state fields, `PHY-35` and `PHY-36` pinned to `'linear'` | `P-02` | No | M | Revert together with every later Track 3 unit |
| `P-04` | Shared steering, second-order velocity, grounded initial response, braking and friction on instant support, platform-relative 2D, wall resets | `D-01`, `P-03` | No | M | Revert, or set `dynamics: 'linear'` |
| `P-05` | Facing that finishes a turn after release, lean response | `D-01`, `P-03` | No | S | Revert |
| `P-06` | Nine-ray probe, `fallGravity`, jump support lock-out, landing rule, stair-descent regression test, landing-mark lift | `P-02`, `P-03` | No | M | Revert, or pin format-1 values |
| `P-07` | Reset functions, `worlds` adoption | `P-04`, `P-05`, `P-06` | No | S | Revert |
| `P-08` | 2D one-way release, crush limit | `P-04`, `P-06` | No | S | Revert |
| `P-09` | Landing and footstep feel on events, speed-scaled step accumulator, stock rows, default-row registration | `D-03`, `P-06` | Yes | M | Revert |
| `P-10` | `capsuleCameraTarget` with `stridePhase`, `syncCapsuleFigure`, `sample-3d` adoption | `P-06`, `P-09`, `V-07` | Yes | M | Revert |
| `P-11` | Camera-relative analog control in the capsule example | `P-04`, `V-05` | Yes | S | Revert |

---

## 6. Track 4 — Unified Follow-Look Camera

### 6.1 Baseline

*Measured.*

- `packages/2d/src/camera/rig.ts` and `packages/3d/src/camera-rig/rig.ts` each implement entity-handle remapping, a shared-object rig state and tick-driven blending on top of core's `shotStack`. The 2D blend stores `start`. The 3D blend stores `elapsed`.
- `packages/3d/src/camera-rig/drive.ts` lines 132 to 139 hand every follow mode a made-up target: facing north, zero velocity, `grounded: true`, `landed: 0`. Under `cameraRig3D`, recentring always turns north, look-ahead never moves, the speed widening never engages, the air band never applies and the landing dip never fires.
- `camera-modes/orbit.ts` (188 lines) and `camera-modes/shoulder.ts` (209 lines) duplicate turning, aim help, recentring, sweeps and wall fades, with different feature sets. Orbit has no look-ahead, no vertical anchoring, no speed widening and no landing dip. Shoulder has no planar smoothing, only a world-space box.
- First person is five lines in `drive.ts`: an eye at `headHeight` with a 52-degree field of view and nothing else. `createFirstPersonCamera` does not exist.
- Look input is applied directly to yaw and pitch. Only the stick has any acceleration.
- `updateShoulderCamera` and `updateOrbitCamera` mutate nested objects in place. The 3D starter therefore copies ten nested fields every tick before storing the camera in a shared atom.
- In `camera-rig/rig.ts`, a zone's widening is added in one tick for every mode except shoulder.
- `blendPose` in `camera-rig/poses.ts` blends a normalised direction, which collapses near 180 degrees.
- `cameras3D` is at format 3. `camera-content/settings.ts` is 200 lines and carries its own issue formatter.
- Six example programs integrate yaw and pitch by hand, with degree-to-radian factors of `0.017`, `0.01745` and others.

### 6.2 Shared rig state in core

*Planned, units `V-01` to `V-03`, findings `F04`, `F05`, `F08`.*

```ts
// packages/core/src/view/shots.ts
export type CameraRigAdapter<Request, Pose> = {
  /** Where the active request wants the camera this tick. `previous` is last tick's pose while the shot is unchanged and no blend runs. */
  destination(simulation: Simulation, request: Request | undefined, previous: Pose | undefined): Pose
  between(from: Pose, to: Pose, share: number): Pose
  blend(request: Request | undefined): { ticks: number; straight: boolean }
  /** Rewrites entity handles held in a request after a load. */
  remap?(request: Request, entityOf: (saved: unknown) => Entity | undefined): Request
}

export type CameraRig<Request, Pose> = {
  resolve(simulation: Simulation): Pose
  current(simulation: Simulation | SimulationView): Pose | undefined
  shots: ShotStack<Request>
}

/** Owns the saved rig state, handle remapping, shot-change detection and blend timing for one camera rig. */
export function createCameraRigState<Request, Pose>(name: string, adapter: CameraRigAdapter<Request, Pose>): CameraRig<Request, Pose>
```

The helper resolves once per tick, detects a change of active shot, starts a blend of the requested length, marks a cut when a change has no blend, and eases with `smoothStep` unless the request asks for a straight blend. Timed blends finish on their exact tick, as today.

**2D adoption (`V-02`).** `cameraState2D` keeps its name and field names, so saves are unchanged. `useCamera2D`, `releaseCamera2D`, `cameraRig2D`, `cameraFacing2D`, `cameraForFrame` and `cameraDirector2D` keep their signatures.

**3D adoption (`V-03`).** `cameraState3D` keeps its name. The 3D blend moves from `elapsed` to `start`. A saved rig that still carries `elapsed` is converted on load (`start = tick - elapsed`). The per-shot `drives` and the `glide` flag stay 3D-only fields beside the shared ones.

**2D follow response (`V-02`, audit site `A16`).** The 2D follow replaces its per-tick `lerp` with `stepSecondOrder2D`. The response derives from the existing `smoothTicks`, so no content changes and `cameras2D` stays at format 1.

```text
smoothTicks <= 1:  the camera snaps, as today
otherwise:         frequency = min(secondOrderCeiling(1, secondsFromTicks(1)), ticksPerSecond / (PI * smoothTicks))
                   dampingRatio = 1   initialResponse = 0.5
```

`ticksPerSecond` is the simulation's own tick rate and never the literal 60, so the time constant is `smoothTicks` ticks at any rate. At 60 ticks per second a `smoothTicks` of 5.5 gives 3.5 Hz. The ceiling of section 3.3 is 4.77 Hz there and is reached at a `smoothTicks` of 4. Shorter values follow at the ceiling. The first draft limited the frequency to 30 Hz, which the stability term would have softened unpredictably. Once the target has left the still area, the camera keeps following until the target is back inside the still area shrunk by 10 percent, which stops chatter at the edge. `cameraState2D` gains an optional `follow` state, initialised on first use.

### 6.3 Camera settings, format 4

*Planned, unit `V-04`.* The settings schema moves out of `camera-content` into a new module `camera-settings`, placed directly before it. `cameras3D` moves to format 4. The local issue formatter is replaced by core's `describeZodIssue` (finding `F11`).

Mode blocks keep what is specific to a mode. Shared blocks hold the responses every mode uses. Every response is a `secondOrderSchema` object written as `(frequency, dampingRatio, initialResponse)` below.

| Block | Field | Default | Meaning |
| --- | --- | --- | --- |
| `look` | `holdSeconds` | 0.06 | Look stays active this long after the last input |
| | `releaseDecay` | 25 per second | Decay of filtered input after the hold |
| | `deadZone` | 0.02 | Filtered input below this counts as none |
| | `response` | (4.8, 0.9, 1.0) | Yaw and pitch follow their targets |
| | `releaseYawDamping`, `releasePitchDamping` | 10, 12 per second | Velocity decay once look ends |
| | `stopSpeed`, `settleAngle` | 0.05 degrees per second, 0.25 degrees | Below both, the angle snaps to its target |
| | `recenterSeconds` | 0.3 | Replaces orbit's fixed 18 ticks |
| | `autoLevelSpeed`, `autoLevelDelay` | 0 degrees per second (off), 1 s | Optional return of pitch to rest |
| `follow` | `response` | (3.8, 1.0, 2.0) | Pivot follows the target with no steady lag |
| | `bypassBelowSpeed`, `bypassAboveSpeed` | 7.0, 8.5 m/s | Look bypass engages below the first and releases above the second |
| | `leadResponse` | (1.77, 1.0, 0) | Look-ahead offset |
| `anchor` | `enabled` | `true` | Ground-relative height |
| | `reanchorHeight` | 1.0 m | Ground this much higher or lower re-anchors in the air |
| | `probeDistance` | 12 m | Reach of the ground probe |
| | `response` | (4.0, 1.0, 2.0) | Height follows the anchor with no steady lag |
| `softZone` | `enabled` | `true` | Screen-space framing. Replaces the world-space box when on |
| | `deadWidth`, `deadHeight` | 0.08, 0.07 | Share of the frame with no correction |
| | `softWidth`, `softHeight` | 0.24, 0.21 | Share of the frame the target may never leave |
| | `damping` | 1.33 s | Time constant of correction inside the soft zone |
| | `hysteresis` | 0.013 | Margin between starting and stopping correction |
| `arm` | `recoverResponse` | (3.5, 1.0, 0) | Arm lengthens again after a wall |
| `feel` | `widenResponse` | (3.0, 1.0, 0) | Field of view follows speed and zone widening |
| each mode | `dip` | `{ most, from, full, response }` | Landing dip. One object per mode block and no shared copy |
| each mode | `pointerSmoothing` | `true` for orbit and shoulder, `false` for first person | Whether pointer and drag look pass through `look.response` |

Existing mode fields keep their names and defaults: shoulder's tiers, `headHeight`, `shoulder`, `leadSeconds`, `leadMost`, `airBand`, `armRadius`, `give`, `armLeast`, `widenFrom`, `widenFull`, `widenMost`, pitch limits and `restPitch`. Orbit keeps `distance`, `pitch`, `turnSpeed`, `fieldOfView` and its pitch limits. Orbit gains `leadSeconds` (default 0, off), `airBand` (1.2) and `widenMost` (5 degrees) so the shared stages have values to read. Shoulder's `boxAcross` and `boxAlong` stay and apply only while `softZone.enabled` is `false`. The `firstPerson` block is in section 6.7.

**Landing dip, configured once per mode.** `orbit.dip` and `shoulder.dip` default to `{ most: 0.25 m, from: 5 m/s, full: 20 m/s, response: (3.2, 1.0, 0) }`. `firstPerson.dip` has its own defaults and a lower limit on `most` (section 6.7). Stage 10 reads `settings[mode].dip` and nothing else. The first draft had shared `feel.dipMost`, `feel.dipFrom`, `feel.dipFull` and `feel.dipResponse` and a second set under `firstPerson`. Two sets meant two places to tune one effect and no rule for which won. Format 3's `shoulder.dipMost` and `shoulder.dipFrom` become `shoulder.dip.most` and `shoulder.dip.from`.

**Responses that track.** `follow.response` and `anchor.response` use an initial response of 2, the value with no steady lag (section 3.3). The first draft used 1, which trails steady motion by `dampingRatio / (TAU * frequency)` seconds of travel: 36 cm behind a subject running at 8.5 m/s. `look.response` keeps 1 on purpose. A view that trails its turning target by 30 ms of travel is the weight the look is meant to have.

**Upgrade 3 to 4.** The upgrade moves `shoulder.dipMost` and `shoulder.dipFrom` into `shoulder.dip` and writes `softZone.enabled: false`, so a format-3 file keeps its box framing. Every other new field takes its default. A format-3 file therefore gains the look response, the follow response, the anchor and the eased dip. These replace behaviour that was either missing or broken under the rig, and are not pinned (section 13, note R9).

**Tests that move with the format.**

- `packages/3d/tests/features/shoulder-camera/shoulder.test.ts` pins tick-exact shoulder motion and calls `springToward` at line 147. `V-05` and `V-06` migrate it. Assertions on framing, limits and collision stay. Assertions on exact per-tick positions are re-derived for the new responses. The `springToward` call becomes `stepSecondOrder`. Reads of `camera.yaw` and `camera.pitch` in degrees stay as they are (section 6.4).
- `packages/3d/tests/features/shoulder-camera/replay.test.ts` replays an input log against stored states. Its recording is regenerated in `V-06` and reviewed. It keeps asserting that two runs of one log give equal hashes.
- A new fixture holds a shoulder camera state and an orbit camera state serialised by the base commit, before this specification. A test loads each through `upgradeFollowLookCamera`, asserts the same eye position and view direction within `1e-6`, and steps it for 60 ticks without a jump (`V-05`).
- `tests/characterization/states.snap` is re-baselined for its `camera` entry in `V-05`, with the diff reviewed key by key. No other entry may move in that unit.

### 6.4 The follow-look core

*Planned, unit `V-05`.* New module `follow-look` in `packages/3d`, placed after `cameras` and before `camera-modes`. `camera-modes` keeps only thin per-mode wrappers.

**State.** One plain-data type serves all three modes.

```ts
export type FollowLookCamera = {
  mode: 'orbit' | 'shoulder' | 'firstPerson'
  /** Drawn angles in degrees, wrapped to [-180, 180]. Written by every step from the states below. */
  yaw: number
  pitch: number
  /** The same angles in radians, each following its target. `value` is continuous and is not wrapped. */
  yawState: SecondOrderAngleState
  pitchState: SecondOrderAngleState
  /** Where look input has asked the camera to point, in radians. */
  yawTarget: number
  pitchTarget: number
  look: { across: number; up: number; activeUntil: number; stickSpeed: number }
  recenter?: { startTick: number; fromYaw: number; fromPitch: number }
  pivot3D: SecondOrderState3D
  anchor: SecondOrderState
  anchorGround: number
  lead3D: SecondOrderState3D
  zone: { correctingAcross: boolean; correctingUp: boolean }
  bypassing: boolean
  arm: SecondOrderState
  widen: SecondOrderState
  dip: SecondOrderState
  /** Steps walked, fractional. Used for the stride phase only when the target carries none. */
  stride: number
  // carried over unchanged from today's mode states: tier, floorY, compassYaw, aimStrength, holds, fades
}

// CameraTarget gains two optional fields
/** Steps taken, fractional. A footstep fires each time it passes a whole number. */
stridePhase?: number
/** Height of the subject's eye socket above its feet in the bind pose. */
eyeHeight?: number
```

**`yaw` and `pitch` stay numbers in degrees.** *Measured:* today's camera states expose `yaw` and `pitch` as plain numbers in degrees, and games pass them on, as in `moveDirection(push, camera.yaw)`. Replacing them with state objects would break every such caller and test. They stay top-level numbers in degrees. The second-order states live beside them as `yawState` and `pitchState`, in radians. Every step ends by writing `yaw = wrapDegrees(yawState.value * 57.29577951308232)` and the same for `pitch`, where `wrapDegrees` brings an angle into `[-180, 180]`.

A caller may still assign them. If `yaw` or `pitch` no longer equals what the last step wrote, the next step re-seeds that angle's state and target from the assigned number with zero velocity and continues from there. Code that turns the camera by setting `camera.yaw` keeps working.

Tests in `V-05`: after every step `yaw` and `pitch` equal the wrapped state values. `moveDirection(push, camera.yaw)` gives the same direction as on the base commit for the same view. An assigned `yaw` is honoured on the next step. A full turn wraps from 180 to -180 with no jump in the drawn view.

**Value safety.** A step returns a new `FollowLookCamera` and never mutates its argument or anything reachable from it. Nested objects that did not change may be shared between the old and new state, which is safe because nothing mutates them. A game stores the result directly: `store.set(stepShoulderCamera(simulation, store.get(), …))`.

**Public functions.**

```ts
export function createOrbitCamera(settings: Pick<CameraSettings, 'orbit' | 'shoulder'>): FollowLookCamera   // signature kept
export function createShoulderCamera(settings: CameraSettings['shoulder']): FollowLookCamera                // signature kept
export function createFirstPersonCamera(settings: CameraSettings): FollowLookCamera                         // new

/** Same parameter lists as today's `updateOrbitCamera` and `updateShoulderCamera`. Each returns the next state. */
export function stepOrbitCamera(…): FollowLookCamera
export function stepShoulderCamera(…): FollowLookCamera
export function stepFirstPersonCamera(…): FollowLookCamera

export function orbitShot(camera: FollowLookCamera, settings: CameraSettings, motion: 0 | 1 | 2): Shot
export function shoulderShot(camera: FollowLookCamera, settings: CameraSettings, motion: 0 | 1 | 2): Shot
export function firstPersonShot(camera: FollowLookCamera, settings: CameraSettings, motion: 0 | 1 | 2): Shot

/** A camera target for a subject that has no physics body. Grounded, never landing. */
export function followTarget(position3D: Vector3D, facing3D: Vector3D, velocity3D?: Vector3D): CameraTarget
/** The same view in another mode. Keeps yaw, pitch, their targets and velocities, and starts the arm at its current length. */
export function switchFollowLookMode(camera: FollowLookCamera, mode: FollowLookCamera['mode'], settings: CameraSettings): FollowLookCamera
/** Brings a camera state saved before this specification up to date. */
export function upgradeFollowLookCamera(saved: unknown, settings: CameraSettings): FollowLookCamera
```

`packages/3d/src/camera-modes/index.ts` exports the orbit and first-person functions beside the shoulder ones. Today it exports only shoulder functions.

`followTarget` has no 2D counterpart and no colliding bare name, so it carries no `3D` suffix (N17).

**Legacy in-place forms.** `updateOrbitCamera` and `updateShoulderCamera` stay exported with their signatures. Each assigns the stepped state onto its argument and returns it, so code that relies on in-place mutation keeps working. Their TSDoc gains the plain sentences `Legacy: prefer stepOrbitCamera.` and `Legacy: prefer stepShoulderCamera.` and no `@deprecated` tag (section 3.9). Every in-repository caller moves to the step functions, and the guard test of `S-06` covers these two names as well.

### 6.5 Pipeline stages

*Planned, units `V-05` to `V-07`.* Every mode runs the same stages in this order. All of it is simulation state and uses only the operations of section 9.1.

| # | Stage | Unit | Behaviour |
| ---: | --- | --- | --- |
| 1 | Target | `V-05` | The caller's `CameraTarget`. Under the rig it is resolved as in section 6.6. |
| 2 | Look input filter | `V-05` | Stick input keeps its dead zone and acceleration from `lookTurns`. Pointer and drag deltas pass through. The sum counts as active look while it exceeds `deadZone`, and for `holdSeconds` afterwards (4 ticks). After the hold, the filtered input decays by `decayVelocity(…, releaseDecay, seconds)`. This tick's pointer part and stick part are handed to stage 4 separately. |
| 3 | Aim help, recentring, auto-level | `V-05` | Aim help is unchanged. Recentring eases yaw to behind the target's facing and pitch to rest over `recenterSeconds` with `smoothStep`. While it runs, angles follow the eased path exactly and their velocities are zero. Auto-level, when enabled, moves `pitchTarget` to rest at `autoLevelSpeed` after `autoLevelDelay` without look input. |
| 4 | Look response | `V-05` | Filtered input moves `yawTarget` and `pitchTarget`, with pitch clamped to the mode's limits. `yawState` and `pitchState` follow with `stepSecondOrderAngle` and `look.response`. When the mode's `pointerSmoothing` is `false`, the pointer part is applied to the states directly (below). Once look is no longer active, each velocity decays by its release damping. When speed is below `stopSpeed` and the remaining angle below `settleAngle`, the angle snaps to its target with zero velocity. The stage ends by writing `yaw` and `pitch` in degrees. |
| 5 | Ground anchor | `V-06` | While the target is grounded, the anchor target is its feet height. In the air it stays at the last grounded height, unless the ground probed below (within `probeDistance`) differs from it by `reanchorHeight` or more, in which case it moves to the probed height. The target is never allowed more than `airBand` above or below the anchor. The anchor follows with `anchor.response`. A re-anchor is a jump of the target, so the anchor's `previousTarget` is set to the new height first. The jump then carries no feed-forward and the height settles without overshoot. |
| 6 | Look-ahead | `V-06` | The wanted offset is planar velocity times `min(leadSeconds, leadMost / speed)`. It is zero while look is active and when speed squared is at most `1e-6`. The offset follows with `follow.leadResponse`. |
| 7 | Soft zone | `V-06` | Orbit and shoulder only, when enabled. See below. |
| 8 | Follow response and look bypass | `V-06` | The pivot follows the framed target with `follow.response`. While look is active and target speed is at or below `bypassBelowSpeed`, the pivot equals the framed target exactly. The bypass ends when look ends or speed reaches `bypassAboveSpeed`. On ending, the follow state is set to the framed target's position, its velocity, and a `previousTarget` equal to that position. With an initial response of 2 that is already the steady state of a moving target, so the pivot stays on the subject. With the first draft's initial response of 1 it would have drifted 36 cm back after a hand-off at 8.5 m/s. |
| 9 | Arm | `V-06` | The sphere sweep, tiers and wall fades are unchanged. The arm shortens at once on a hit and lengthens with `arm.recoverResponse`. |
| 10 | Landing dip | `V-07` | On a tick with `target.landed > 0` the dip receives a downward velocity impulse sized for `depth = dip.most * clamp((landed - dip.from) / (dip.full - dip.from))`. It eases down, reaches `depth` and recovers with `dip.response` (below). Nothing is set in one tick. |
| 11 | Field of view | `V-07` | The target is the mode's field of view plus `widenMost * clamp((speed - widenFrom) / (widenFull - widenFrom))` plus any zone widening. It follows with `feel.widenResponse`. First person uses `sprintWiden` and `sprintResponse` in their place (section 6.7). |
| 12 | Shot | `V-07` | The mode's wrapper places the eye. With `motion > 0` the dip and the speed widening are left out of the shot. The saved state is not affected by `motion`. The wrapper also sets the shot's presentation fields: `shakeMode`, `shakeShare` and `shakeRoom` (section 3.7), and in first person `mask`, `sway` and `playerFieldOfView` (section 6.7). |

**Why the bypass exists.** Without it, turning an orbit camera around a standing or walking target makes the follow response cut across the orbit circle, and the camera visibly moves in and out during a turn.

**Pointer look without smoothing.** Aiming with a mouse is hand-to-eye. Smoothing between the hand and the view reads as lag, and coasting after the hand stops reads as the view sliding off its target. With `pointerSmoothing: false` a pointer or drag delta moves `yawTarget`, `yawState.value` and `yawState.previousTarget` by the same amount in the tick it arrives and leaves `yawState.velocity` alone, and likewise for pitch. The view turns in that tick and stops with the pointer. It adds no latency and never coasts. Stick input from a gamepad or the touch stick is a rate and not a position. It still passes through `look.response` in every mode, where its ease-in is wanted. First person defaults to `false`. Orbit and shoulder default to `true`, where a little weight on a camera arm reads well.

**Landing dip as an impulse.** Setting the dip to its full depth in one tick is a 16 ms snap, which reads as a glitch. The dip is kicked and left to its response.

```text
depth         = dip.most * clamp((landed - dip.from) / (dip.full - dip.from))
dip.velocity -= depth * TAU * dip.response.frequency * 2.718281828459045
dip.value     = clamp(stepped value, -dip.most, 0)
```

For a critically damped response that kick peaks at exactly `depth`, after `1 / (TAU * frequency)` seconds. With the default `(3.2, 1.0, 0)` the camera eases down over 50 ms, 3 ticks, and is back within 5 percent of rest about 0.29 s after contact, without crossing zero. The clamp holds the limit for other damping ratios and for a second landing during the first dip. 3.2 Hz is below the 4.77 Hz ceiling of section 3.3. The first draft's `(8.0, 1.0, 1.0)` was above it.

**Soft zone.** The framed target's position is projected with last tick's camera pose into frame coordinates, where the frame is one unit wide and one unit high. The projection uses a fixed 16:9 reference frame and `sine / cosine` for the tangent, so the simulation does not depend on the device's screen (section 9). Per axis:

```text
offset = distance of the target from the frame centre
correction starts when offset > dead / 2 + hysteresis
correction stops  when offset < dead / 2 - hysteresis
while correcting:
    excess = offset - dead / 2
    if offset > soft / 2:   shift the pivot so the target sits exactly on the soft edge
    else:                   shift the pivot by excess * (seconds / damping) / (1 + seconds / damping)
```

Shifts are converted back to metres at the target's depth along the camera's right and up axes.

### 6.6 Rig integration

*Planned, unit `V-08`.*

**Real targets.** `Drive` replaces its `orbit` and `shoulder` fields with one `camera?: FollowLookCamera` and gains `previous3D?: Vector3D`. A saved drive in the old shape is converted with `upgradeFollowLookCamera`. The rig resolves a target in two steps.

```ts
export type CameraTargetSource = (simulation: Simulation | SimulationView, subject: Entity) => CameraTarget | undefined
/** Lets a package describe subjects it knows better than the rig does. Registered at set-up, never saved. */
export function addCameraTargetSource(simulation: Simulation, source: CameraTargetSource): () => void
```

1. Each registered source is asked in order. `packages/physics` registers one that answers for entities with a floating capsule, using `capsuleCameraTarget` (*inferred*: `V-08` confirms the entity-to-capsule lookup through the character roster).
2. Otherwise the rig builds the target from the entity: its position and facing, a velocity from the change of position since `previous3D`, `grounded: true` and `landed: 0`.

The rig then fills `eyeHeight` from the bind pose of the subject's registered figure when the answer has none (*inferred*: `V-08` confirms where the bind-pose eye socket is read).

This removes the made-up target. `packages/3d` still does not import `packages/physics`.

**Rotation continuity.** When the active shot changes between two follow-look shots on the same subject, the new camera state is `switchFollowLookMode(old, mode, settings)`. It keeps the old state's yaw and pitch, their targets and their velocities, and starts the arm at its current length. This is also how a game steps out of first person into a third-person view and back (section 6.7). There is no separate pull-back feature.

**Blending.** `blendPose` builds an orientation from each pose's forward and up, blends with `slerpQuaternions`, and blends position and field of view linearly. Blend length and easing are unchanged.

**Rail follow (`A15`).** The rail's follow parameter uses `(2.0, 1.0, 0.5)` in place of `springToward` at 1.5.

**Zone widening.** A zone's widening feeds stage 11's target for every mode. Nothing is added in one tick.

### 6.7 First person

*Planned, unit `V-09`.*

| `firstPerson` field | Default | Meaning |
| --- | --- | --- |
| `headHeight` | unset | Eye height above the feet. Unset means the bind-pose height of the subject's own eye socket |
| `neckUp`, `neckForward` | 0.10 m, 0.08 m | Where the eye sits relative to the neck pivot |
| `fieldOfView` | 68 degrees | Vertical. About 100 degrees across at 16:9 |
| `fieldOfViewMost` | 80 degrees | Upper limit of the drawn vertical field of view, whatever is added to it |
| `pitchLow`, `pitchHigh` | -80, 85 degrees | The schema allows -89 to 89 |
| `near` | 0.05 m | Near plane |
| `armRadius`, `armLeast` | 0.16 m, 0 m | Sweep from the neck pivot to the eye, so the eye cannot pass through a wall |
| `pointerSmoothing` | `false` | Pointer and drag look reach the view in the same tick |
| `strafeRoll`, `turnRoll` | 1.8, 0.8 degrees | Largest roll from sideways speed and from stick turning |
| `rollResponse` | (5.5, 0.85, 0) | |
| `bobVertical`, `bobHorizontal`, `bobNod` | 0.028 m, 0.016 m, 0.4 degrees | Head-bob size |
| `bobResponse` | (4.0, 1.0, 0) | Envelope that fades the bob in and out |
| `strideLength` | 1.0 m | Step length for the bob when the target carries no `stridePhase` |
| `sprintWiden` | 8 degrees (6 to 10 allowed) | Widening from walk speed to sprint speed. Replaces `widenMost` in this mode |
| `sprintResponse` | (3.5, 1.0, 0) | Replaces `feel.widenResponse` in this mode |
| `dip` | `{ most: 0.10 m, from: 4 m/s, full: 18 m/s, response: (3.2, 1.0, 0) }` | Landing dip. The schema limits `most` to 0.10 m |
| `dipNod` | 2.5 degrees | Downward nod that goes with the dip |
| `hideHead` | `true` | Hide the subject's own head, hair and headwear |

**Eye height.** The eye sits where the subject's eyes are.

```text
eyeHeight = firstPerson.headHeight ?? target.eyeHeight ?? 1.58
```

`target.eyeHeight` is the height of the figure's eye socket in its bind pose, so each base figure gets its own eye level and a taller or shorter figure is not seen from a stranger's height. The 1.58 m is a fallback for a subject with no figure and is never the default for one that has. The bind pose is used and not the animated socket. The walk cycle already moves the animated head, and following it would add the body's bob to the camera's own bob.

**Looking down turns about the neck.** The eye does not pitch about itself.

```text
pivot = feet + up * (eyeHeight - neckUp)
eye   = pivot + (up * neckUp + forward * neckForward), turned by pitch and then by yaw
```

Level, the eye is at `eyeHeight`, 0.08 m ahead of the neck. Looking down, it swings forward and down over the chest: at -80 degrees it is 0.11 m ahead of the pivot and 0.06 m below it. The view then looks down the front of the body, and the open top of the neck stays behind the near plane. `pitchLow` defaults to -80 degrees. If sign-off still shows the neck opening on either base figure between -60 and -80 degrees, `V-09` adds the neck region to the mask below -60 degrees (*inferred*: the region table has a neck region to name).

**Simulation part.** Stages 1 to 4 and 9 to 11 run as for the other modes. Stages 5 to 8 are skipped: the pivot is the neck pivot above. The sweep of stage 9 runs from the pivot to the eye. `stride` advances by planar distance over `strideLength` while grounded, and is used only when the target carries no `stridePhase`.

**Field of view.** In stage 11 the target is `fieldOfView + sprintWiden * clamp((speed - walk speed) / (sprint speed - walk speed))` plus any zone widening, following `sprintResponse`. `sprintWiden` takes the place of `widenMost`. The two are never added together. The value is limited to `fieldOfViewMost`.

**Stepping out to third person.** There is no pulled-back flag, no pull-back distance and no third-person view that belongs to first person. A game that wants to see its subject changes mode. Under the rig it requests a shoulder shot on the same subject, and rotation continuity keeps the view direction (section 6.6). Without the rig it calls `switchFollowLookMode(camera, 'shoulder', settings)`. Either way the shoulder arm starts at the first-person eye and lengthens with `arm.recoverResponse`, so the camera backs out of the head in one continuous move and returns the same way.

**Presentation fields on the shot.** Roll, head bob and the landing nod must never change the aim, so they are not simulation state. `firstPersonShot` sets generic fields on the shot. Any other camera may set them too, and the stage never asks which mode a shot came from.

```ts
// packages/3d/src/cameras/camera.ts
/** Figure parts a shot asks the frame to leave out of view passes. */
export type ShotMask = {
  subject: number
  /** Anatomy regions to hide. */
  regions: readonly number[]
  hair: boolean
  /** Garments anchored to the head: hats, hoods and eyewear. */
  headwear: boolean
  /** The head. The mask applies while the drawn eye is within `within` metres of it. */
  pivot3D: Vector3D
  within: number
}
/** Eye motion a shot asks the frame to add. Amplitudes are final. Carries no state. */
export type ShotSway = {
  roll: number                                        // wanted roll in radians
  rollResponse: SecondOrderSettings
  bob: { up: number; across: number; nod: number }    // metres, metres, radians
  bobResponse: SecondOrderSettings
  pace: number                                        // planar speed as a share of full speed while grounded, else zero
  stridePhase: number                                 // steps taken, fractional
  nod: number                                         // landing nod in radians on the landing tick, else zero
  nodResponse: SecondOrderSettings
}
// Shot gains, beside shakeMode, shakeShare and shakeRoom (section 3.7):
//   mask?: ShotMask
//   sway?: ShotSway
//   playerFieldOfView?: { base: number; most: number }
```

`firstPersonShot` sets `shakeMode: 'rotate'`, so shake turns the view by at most 1.2 degrees and never slides the eye (section 3.7).

**Sway.** The stage keeps the roll, bob-envelope and nod responses in renderer-shared state. It steps them once per drawn tick, catches up at most 8 ticks, and resets them on rewind, on a cut, and when it draws a shot with no `sway`. It then adjusts the drawn shot, before shake.

```text
roll     follows sway.roll with rollResponse
envelope follows sway.pace with bobResponse
phase    = sway.stridePhase + 0.75
up      += sway.bob.up     * envelope * sine(TAU * phase)
across  += sway.bob.across * envelope * sine(PI * phase)
pitch   += sway.bob.nod    * envelope * sine(TAU * phase)
nod:     on a tick with sway.nod > 0 the nod receives the impulse of section 6.5, sized for sway.nod, and recovers with nodResponse
```

**The bob is locked to the footsteps.** `stridePhase` counts steps, and a footstep event fires each time it passes a whole number (section 5.12). At a whole number `sine(TAU * (n + 0.75))` is -1. The eye is at the bottom of its bob on the tick the foot lands and the step sound plays, on every step and at every speed, because the bob and the sound read one accumulator. The vertical term completes one cycle per step. The sideways term completes one cycle per two steps. Together they trace one full figure of eight per two steps: left foot, right foot. At each footstep the eye is 0.71 of `bob.across` towards the side of the foot that just landed. As steps lengthen with speed the bob slows in distance and quickens in time with them.

**What drives roll.** `sway.roll = strafeRoll * strafe + turnRoll * turn`. `strafe` is sideways speed as a share of full speed. `turn` is the stick's turn rate as a share of its full rate, read from `look.stickSpeed`. It is never the camera's yaw speed. A sharp pointer flick moves yaw at hundreds of degrees per second and must not tilt the horizon. Pointer and drag look add nothing to roll.

**Player settings.** Two comfort settings join `shakeStrength` on `SimulationHost`. Like it, they are presentation settings and are never saved, hashed or replayed.

```ts
// @automataframework/core, beside setShakeStrength
/** Vertical field of view the player asked for, in degrees, or undefined for the game's own. Clamped to 55 to 80. */
export function setPlayerFieldOfView(degrees: number | undefined, own: SimulationHost): void
export function playerFieldOfView(own: SimulationHost | Renderer): number | undefined
/** Whether the player wants head bob. Default true. */
export function setHeadBob(on: boolean, own: SimulationHost): void
export function headBob(own: SimulationHost | Renderer): boolean
```

A shot that carries `playerFieldOfView: { base, most }` is drawn at `min(most, shot.fieldOfView + (playerFieldOfView(renderer) - base))` when the player has set a value. The simulation's field of view is untouched, and the drawn value never exceeds 80 degrees. With `headBob` off the stage draws the bob terms as zero and leaves roll and nod alone. A player can therefore turn off the bob without turning off every motion. The shell's settings screen gains its two rows only after their mockups are approved at real device sizes. Until then a game calls the two setters from its own settings (section 13, note R24).

**Reduced motion.** When `motionLevel > 0`, `firstPersonShot` sets no `sway` and leaves the sprint widening and the landing dip out of the shot. Shake follows the ladder of section 3.6.

**Hiding the head.** While `hideHead` is on, `firstPersonShot` sets `mask` with anatomy regions 1 (skull), 4 (face), 8 (eyes), 9 (mouth) and 10 (brows), `hair: true`, `headwear: true`, `pivot3D` at the head and `within: 0.35`.

- The stage hides those parts while the eye of the frame being drawn is within 0.35 m of `pivot3D`, and shows them otherwise. It measures the distance of the drawn frame, after any rig blend and any arm recovery. It never reads a mode or a flag. When the camera backs out, the head appears once the eye is 0.35 m away, outside the skull and outside a hat. On the way back it disappears at the same distance. The inside of the head is never drawn, on any frame of either move.
- `headwear` hides the garments anchored to the head joint together with the head: hats, hoods and eyewear. A hat left in place would hang in front of the eye with nothing under it (*inferred*: after PR #712 the outfit records its head-anchored pieces. `V-09` confirms the field).
- Torso, arms, hands and legs stay.
- A rig blend carries the mask of whichever end has one. The mask is not blended.
- `packages/3d` exports the region list as `firstPersonHiddenRegions`, and a test in `packages/characters` asserts it matches that package's region table.
- The mask applies to view passes only, so the figure still casts a complete shadow (*inferred*: `V-09` confirms shadow passes can skip the mask. If they cannot, the unit documents the missing head shadow and section 13 note R10 applies).

### 6.8 Turntable preset

*Planned, unit `V-10`, finding `F47`.*

```ts
export type TurntableSettings = {
  target3D: Vector3D
  distance: number
  yaw?: number; pitch?: number                 // start angles in degrees
  yawLow?: number; yawHigh?: number            // omit for a full turn
  pitchLow?: number; pitchHigh?: number
  /** Degrees turned per unit of look input. Default 1. */
  turnSpeed?: number
  fieldOfView?: number
  /** Shifts the subject sideways in the frame, in metres. */
  offsetAcross?: number
}
export type TurntableCamera = { yaw: number; pitch: number }
export function createTurntableCamera(settings: TurntableSettings): TurntableCamera
export function stepTurntableCamera(camera: TurntableCamera, turn: Vector2D, settings: TurntableSettings): TurntableCamera
export function turntableShot(camera: TurntableCamera, settings: TurntableSettings): Shot
```

It lives in `camera-modes`, uses core `sine` and `cosine`, and converts degrees with one constant. These example programs move onto it and delete their own loops: `examples-3d/physics/src/game.ts`, `troupe/src/main.ts`, `pose/src/play.ts`, `props/src/orbit.ts`, `orbit/src/main.ts` and `figure/src/main.ts`. `examples-3d/world/src/main.ts` moves to `cameraRig3D` with the orbit mode. The capsule example moves in `P-11`. Example screenshots that shift because a rounded factor became exact are re-baselined in the same unit.

### 6.9 Budget rule for `follow-look`

*Planned.* `follow-look` is projected at 590 code lines across `state.ts`, `look.ts`, `follow.ts`, `arm.ts`, `feel.ts` and `shot.ts`. First person is its own module from the start: `follow-look/first-person`, placed directly after `follow-look`, projected at 190 lines. The first draft kept it inside `follow-look` with a split held in reserve. The neck pivot, direct pointer look and the presentation fields make the reserve certain to be needed, so the split is planned and not left to the unit that crosses the line.

### 6.10 Starter and sample adoption

*Planned, unit `V-11`, finding `F45`, audit site `A25`.*

- `create-automata/template-3d/src/camera.ts` stores `createShoulderCamera(…)` in its shared atom and each tick sets `stepShoulderCamera(…)` with `followTarget(position, facing, velocity)`. The nested-field copy is deleted. The facing quaternion comes from `yawQuaternion`.
- The starter's overrides `boxAcross: 0.15`, `boxAlong: 0.15` and `leadSeconds: 0.05` are removed. They existed to hide the box edge, which the soft zone replaces.
- `template-3d/src/rules.ts` keeps its engine-free movement and gains weight: planar velocity follows the wanted velocity with `stepSecondOrder2D` at `(1.5, 0.8, 0)`, and facing follows with `stepSecondOrderAngle` at `(2.5, 0.75, 0)`. Both states live in the starter's existing shared state.
- The starter gains no dependency. The physics engine stays opt-in.
- `H-16` must land first, because `template-3d/public` has 9 lines of headroom.

### 6.11 The optional camera adapter

*Planned.* The adapter in `cameras/drawing/` stays opt-in and keeps its body, aim and extension stages. It reads the follow-look state from `Drive.camera`. Its own shake source is removed in `D-04`.

### 6.12 Units

| Unit | Delivers | Depends on | Needs a browser | Size | Rollback |
| --- | --- | --- | --- | --- | --- |
| `V-01` | `createCameraRigState` in core | — | No | M | Revert. Additive |
| `V-02` | 2D rig on the shared state, second-order follow, still-area hysteresis | `V-01`, `D-01` | Yes | M | Revert |
| `V-03` | 3D rig on the shared state, saved-blend conversion | `V-01` | No | M | Revert |
| `V-04` | `camera-settings` module, `cameras3D` format 4, upgrade, shared issue formatter | `D-01`, `H-05` | No | M | Revert together with `V-05` to `V-09`, `V-11` |
| `V-05` | `follow-look` state with `yaw` and `pitch` in degrees beside the radian states, look filter, look response with `pointerSmoothing`, recentring, step and shot wrappers, `followTarget`, `switchFollowLookMode`, legacy in-place forms, saved-state upgrade with its fixture test | `V-04` | Yes | L | Revert together with `V-06` to `V-09`, `V-11` |
| `V-06` | Anchor, look-ahead, soft zone, follow response with bypass and steady-state hand-off, arm recovery | `V-05` | Yes | L | Revert, or disable per stage in settings |
| `V-07` | Landing dip as an impulse with per-mode `dip` settings, field-of-view response, reduced-motion gating | `V-06` | Yes | M | Revert |
| `V-08` | Target sources with `eyeHeight`, rotation continuity through `switchFollowLookMode`, slerp blend, rail follow, zone widening | `D-02`, `V-03`, `V-07` | Yes | M | Revert |
| `V-09` | First person in its own module: bind-pose eye height, neck pivot, sweep, direct pointer look, `mask`, `sway` and `playerFieldOfView` on the shot, stride-locked bob, rotational shake, head, hair and headwear hidden by eye distance, head-bob and field-of-view player settings | `D-04`, `V-07`, `V-08` | Yes | L | Revert |
| `V-10` | Turntable preset, six example migrations, `world` example on the rig | `V-05` | Yes | M | Revert |
| `V-11` | Starter on the step API with weighted movement | `D-01`, `D-02`, `V-07`, `H-16` | Yes | M | Revert |

---

## 7. Track 5 — Structure and Hygiene

Track 5 units are behaviour-preserving unless a row says otherwise. Each one states the check that proves it. The complete mapping of findings to units is in section 8.

### 7.1 Budget script, vendored code and `art/pixels`

*Unit `H-01`, finding `F41`.*

- `scripts/check-line-budgets.ts` loses its branch for the `art` package. In its place, any file under a `vendor/<library>/` directory is counted as its own module named after the library, reported, and exempt from the ceiling. The exemption is applied before the ceiling check, so vendored code is always reported and can never fail. The rule applies to every package.
- The script gains a ceiling table keyed by package name. `cloth` is listed at warn 350, fail 400. Packages not listed use 500 and 700. This turns the written rule for `packages/cloth` into a failing check (N1).
- `packages/art/src/pixels/unfake/` moves to `packages/art/src/vendor/unfake/`. Four files outside the moved folder name the old path and change in the same commit (*measured* on the base commit):
  - `packages/art/modules.json` is `["lib", "palette", "pixels", "make"]`. It gains `"vendor"` directly before `"pixels"`, because `pixels` imports the vendored code.
  - `packages/art/package.json` lists `src/pixels/unfake/LICENSE` and `src/pixels/unfake/SOURCE.md` under `"files"`. Both paths become `src/vendor/unfake/…`. This is the only `package.json` edit in this specification, and it changes no dependency (N10).
  - `tests/licences.test.ts` line 240 asserts that `art/src/pixels/unfake/LICENSE` exists. It asserts the new path.
  - `tests/declaration-types.test.ts` lines 18 to 21 list four `packages/art/dist/pixels/unfake/*.d.ts` files, which become `dist/vendor/unfake/*.d.ts`. Its entry for `packages/art/dist/pixels/core.d.ts` and the `knip.json` entry for `packages/art/src/pixels/core.ts` follow the split of `core.ts` below.
- `packages/art/src/pixels/core.ts` (504 raw lines) is split into quantisation, connected-component clean-up and reporting. Clean-up becomes a new module `pixel-cleanup` in `packages/art/modules.json`, after `pixels`, which then reads `["lib", "palette", "vendor", "pixels", "pixel-cleanup", "make"]`. Both modules end below 500.
- **Check.** The script's output for every other package is unchanged row for row. `art` produces byte-identical output files for its existing fixtures. The published `art` package still contains the vendored licence and source note (`npm pack --dry-run` lists both).

### 7.2 Shell start-up and formats

| Unit | Finding | Change | Check |
| --- | --- | --- | --- |
| `H-02` | `F34` | `packages/shell/src/start/start.ts` is one 702-line file whose `begin()` runs from line 149 to the end (*measured*). `begin()` builds one context record. Host, stage and saves set-up moves to a new module `start-hosts`. Event, story, debug, replay and room wiring moves to a new module `start-wiring`. Both are placed before `start` in `packages/shell/modules.json`. Each stage is a function from the context to its teardown. Targets: `start` at most 250 lines, `start-hosts` at most 250, `start-wiring` at most 300. | Shell unit tests and the browser suite pass unchanged. Teardown order is pinned by a new test that records the order of teardown calls before and after. |
| `H-03` | `F34`, `F37` | `packages/shell/src/formats/screen-schemas.ts` (578 raw lines) is split by domain. Screen, show, HUD and online schemas move to a new module `screen-formats` placed before `formats`. Flow, theme, page and credits schemas and `formatKinds` stay. The local identifier pattern is replaced by core's `slugId`. | The JSON schemas the shell publishes are byte-identical before and after. |
| `H-04` | `F36` | `packages/shell/src/live/find-file.ts` uses `assetDigest` from core in place of `node:crypto`, and parses its manifest through a typed schema in place of a cast. | A test compares digests of three fixture files against the previous implementation's recorded values. |

The extraction of sub-components from `ControlsBanner.svelte` is deferred (section 8.2).

### 7.3 Shared schema vocabulary and issue wording

*Units `H-05` to `H-07`, findings `F03`, `F11`, `F26`, `F33`, `F39`.*

```ts
// @automataframework/core
export const slugId: z.ZodString                       // /^[a-z][a-z0-9-]*$/
export function positiveNumber(): z.ZodNumber
export function unitShare(): z.ZodNumber               // zero to one
export function angleDegrees(low?: number, high?: number): z.ZodNumber
/** Says what a value must be, in the words the content checks already use. */
export function describeZodIssue(issue: z.core.$ZodIssue, overrides?: Partial<Record<string, (issue: z.core.$ZodIssue) => string | undefined>>): string
```

`describeZodIssue` covers `too_small`, `too_big`, `invalid_type`, `unrecognized_keys`, `invalid_value`, `invalid_union` and `invalid_key`. `overrides` is keyed by issue code and lets a caller keep domain wording.

**Rule for every adoption.** Before replacing a local formatter, the unit adds a characterisation test that records the local formatter's output for one issue of each code it handles. After the replacement the same test must pass unchanged. Where shared wording differs, the adopter passes an override. No user-visible message changes.

| Unit | Adopts in |
| --- | --- |
| `H-05` | Core: the helpers above. `camera-content` adopts in `V-04`. |
| `H-06` | `packages/3d/src/effects/schema.ts`, `packages/worlds/src/environment/schema.ts` (its `pieceWords` keeps only piece context), `packages/characters/src/recipe-files/validate.ts` |
| `H-07` | `packages/extensions/src/lib/file-issues.ts`, `packages/extensions/src/sequence-content/steps.ts`, and the six `packages/tools` sites (`check-content/rules.ts`, `check-words/words.ts`, `commands/builtins.ts`, `edit/edit.ts`, `extensions/discover.ts`, `lib/asset-settings.ts`) through one `issuesToProblems(file, issues, lineOf)` in `tools/lib`. `tools/assets/prepare.ts` switches to `assetDigest`. |

### 7.4 PNG framing, byte joining and the single-chunk bug

*Unit `H-08`, findings `F10`, `F27`, `F42`.*

*Measured.* PNG framing exists in `3d/src/bake/read.ts`, `3d/src/look/textures.ts` with `3d/src/appearance/png-predictor.ts`, `art/src/lib/png.ts` and `world-builder/src/pictures/png.ts`. `joinBytes` exists in `3d/src/bake/bytes.ts` and `world-builder/src/pictures/png.ts`, with an inline copy in `art`. `decodeRgba` in `3d/src/look/textures.ts` reads the chunk type at a fixed byte offset and assumes one `IDAT` chunk, so a valid PNG with several is misread.

*Planned.* A new core module `byte-formats`, placed after `assets`, holds the parts of PNG that need no compressor. It has no dependency.

```ts
export function joinBytes(parts: readonly Uint8Array[]): Uint8Array
export function crc32(bytes: Uint8Array, seed?: number): number
export function adler32(bytes: Uint8Array): number
export function paeth(left: number, above: number, upperLeft: number): number
export type PngChunk = { type: string; data: Uint8Array }
/** Checks the signature and every chunk's checksum. */
export function readPngChunks(bytes: Uint8Array): PngChunk[]
export function writePngChunks(chunks: readonly PngChunk[]): Uint8Array
/** Undoes row filters in place and returns the pixel bytes. */
export function unfilterPng(rows: Uint8Array, width: number, height: number, bytesPerPixel: number): Uint8Array
```

Compression stays with each caller, so no output byte moves.

| Adopter | Change |
| --- | --- |
| `3d/src/bake/read.ts` | Uses core chunks and checksums. Keeps `fflate` for inflation. |
| `3d/src/look/textures.ts` | `decodeRgba` reads chunks with `readPngChunks`, joins every `IDAT` chunk, then inflates with the platform stream as today. This fixes the single-chunk bug. A regression test decodes one image stored as one chunk and as four. |
| `3d/src/appearance/png-predictor.ts` | Deleted. Callers use `unfilterPng`. |
| `3d/src/bake/bytes.ts` | Re-exports core's `joinBytes`. The export from `@automataframework/3d/bake` stays. |
| `world-builder/src/pictures/png.ts` | Uses core checksums, `paeth`, `joinBytes` and `writePngChunks`. Keeps palette support and its `fflate` level. |
| `art/src/lib/png.ts` | Not changed. `art` has no workspace dependency, and that boundary is intentional. A conformance test in `packages/world-builder`, which depends on both, runs the same vectors through core and through `art` and asserts equal checksums, predictor results and decoded pixels (section 13, note R11). |

**Check.** Every baked file, lightmap and encoded texture produced by the existing deterministic tests is byte-identical.

### 7.5 Container packing, development server, and characters

| Unit | Finding | Change | Check |
| --- | --- | --- | --- |
| `H-17` | `F27` | `packages/world-builder/src/surfaces/write.ts` drops its hand-written container packer (lines 3 to 17) and calls `packGlb` from `@automataframework/3d/bake`, which three other writers already use. | Surface files from the existing bake tests are byte-identical. If padding differs, the unit stops and reports. |
| `H-09` | `F28`, `F38` | The `tools` server is hardened in place, described below. No public surface is added. | One conformance test in `tests/` sends both servers a path outside the folder, a symbolic link that leaves it, and a wrong `Host` header. Each gets a 404 with an empty body from both. |
| `H-10` | `F18` | `drapePanel3D` in `packages/characters/src/garment-sew/tailor.ts` replaces its branch on `part` with a table from part (`arm`, `leg`, `skirt`, `hat`, `sling`, `foot`, `torso`, `band`) to draping function. A helper `digestValues(values: ArrayBufferView): string` joins `@automataframework/3d/bake` and replaces the repeated digest lines in `garment-clearance/clearance.ts` and `garment-support/support.ts`. `clearance.ts` (exactly 400 lines) is split into probing and resolving. | Fitted outputs and bake-cache keys of the reference outfits are identical. `garment-sew` does not grow, and neither does `garment-support`, which is at 591 to 605 lines after PR #711. Starts after PR #711 and PR #712, which edit neighbouring files. |

**Development server.** *Measured:* `packages/world-builder/src/inspection/serve.ts` checks the `Host` header and resolves real paths against the served root. `packages/tools/src/play-commands/open.ts` has its own server that only strips leading parent-directory segments. The two packages share only `core` and `art` as workspace dependencies, and core has no `node:` import.

*Planned.* `packages/tools/src/play-commands/open.ts` keeps its own server and gains the two checks the `world-builder` server already has.

- It resolves the requested file with `realpathSync` and refuses any result that is not inside the real path of the served folder. That closes the symbolic-link escape that stripping parent-directory segments leaves open.
- It refuses a request whose `Host` header is not the address it is listening on.
- A missing file and a refused one stay indistinguishable: both are a 404 with an empty body.

The two servers stay two. The only packages both could import a shared server from are `core`, which has no `node:` import and keeps none, and `art`, which is the wrong home. A new repository-level test, `tests/dev-server-security.test.ts`, runs one table of hostile requests against both servers and asserts the same answers from each. The shared behaviour is then a checked contract without a shared module, a new entry point or a new package.

The first draft added a public `@automataframework/core/node` entry point for this. It is dropped: a new public entry for two internal callers is more surface than the problem deserves (section 13, note R12). `tools/play-commands` grows by about 20 lines, to about 684 of 700.

### 7.6 Extensions

| Unit | Finding | Change | Check |
| --- | --- | --- | --- |
| `H-18` | `F31` | A new module `ui-shared` is placed before every `ui-*` module in `packages/extensions/modules.json`. It takes `dock.ts`, `Rows.svelte` and `ItemTile.svelte` from `ui-wheel` and `TipWords.svelte` from `ui-tips`. The duplicate `dock` in `ui-items/Inventory.svelte` is deleted. The composition in `ui-items/entry.ts`, which pulls in the equipment and wheel features, moves into the existing `entries` module. `packages/extensions/tests/architecture.test.ts` gains a rule: a `ui-*` module may import `ui-shared` and non-UI modules, and never another `ui-*` module. | The ten sideways imports listed by the audit are gone and the new rule passes. Extension screens render identically in the browser suite. |
| `H-19` | `F32` | Built-in sequence steps register their handlers in the same typed registry custom steps use, and `sequencer.ts` dispatches through it. The camera step asks the registry for a director by key in place of looping over two hard-coded plan properties. | Sequence tests pass unchanged. Saved sequences replay identically. |

### 7.7 Remaining module splits

Each row is a file move with new entries in `modules.json`. None changes behaviour or a public export.

| Unit | Finding | Module (code lines) | Split |
| --- | --- | --- | --- |
| `H-11` | `F02` | `core/remote` (692) | Port handling and presets become two modules. `core/requests` (640) is split into `requests` and `feedback-requests`. |
| `H-12` | `F13` | `3d/draw` (697), `3d/stage` (460), `3d/stage/pipelines` (691) | `draw/load.ts` moves to a new module `draw/load`. Stage inspection and read-back move to `stage/inspect`, look and weather control to `stage/look`. `stage/pipelines/select.ts` moves to a new module `stage/pipeline-select` placed directly after `stage/pipelines`. The pipeline table is renamed with the script's generated marker only if the unit finds a generator for it. |
| `H-13` | `F07` | `2d/stage` (529), `2d/renderer` (619) | Tile and card preparation move out of `stage/stage.ts` into a new module. Internal uses of the nine-line `renderer/fit.ts` import core directly. The public export stays. |
| `H-14` | `F30`, `F40` | `world-builder/plan-compile` (671), `tools/check-game` (687) | Plan validation becomes `plan-check`. `check-game` becomes `check-game-state` and `check-game-runtime`. |
| `H-15` | `F43`, `F44` | `rooms/entries` (676) | `packages/rooms` gains a `modules.json`. `logic.ts` (374 lines) is split into seats, snapshot keeper and room state. A `createRoomPort(listener, rawSend, rawClose)` in `protocol.ts` owns the closed flag and fail-closed message parsing for all three transports. The wire protocol and public exports do not change. |
| `H-16` | `F46` | `create-automata/template-3d/public` (691) | Screen files that are identical in both starters move to one shared folder inside `create-automata`, and the scaffolder copies them into the new project. The two copies of the skill tree become one source, copied to both locations. A snapshot test asserts the generated tree of each starter is file-for-file identical to today's. If in-place starter tests need the files on disk, the test set-up runs the same copy (*inferred*). |

### 7.8 Remaining second-order adoption sites

These change how things move. They are small, and each is confined to one module.

| Unit | Site | Change | State and boundary |
| --- | --- | --- | --- |
| `S-01` | `A17` `packages/3d/src/pose/solver.ts` `ease`, used by feet, reach and look | Replace the single 3 Hz response with one per subsystem: foot plant `(4.7, 1.0, 0)`, arm reach and grip `(4.0, 0.9, 0)`, head and neck look `(3.5, 0.85, 0.2)`. The foot plant was `(6.0, 1.0, 0)` in the first draft, above the 4.77 Hz ceiling of section 3.3 for one step per tick. | Simulation. The solver's saved springs gain `previousTarget`, set from `value` when absent. |
| `S-02` | `A18` `packages/characters/src/motion/face.ts`, `face/gaze.ts` | Eyes follow their target with `(12.0, 0.95, 0.5)`, stepped in 4 substeps per tick so the response holds (ceiling 20.1 Hz, section 3.3). Head gaze follows with `(3.5, 0.85, 0)`, brows, cheeks and mouth corners with `(5.0, 0.9, 0)`. The blink curve stays exact. | Simulation. Optional fields in the saved face motion, initialised on first use. |
| `S-03` | `A19` `packages/characters/src/gait/body.ts`, `gait/cycle.ts` | `lean`, `crouch`, `shift` and `react` intents pass through `(5.0, 0.85, 0)`. Stride swing and support stay phase-locked and exact. The landing pulse is unchanged. | Simulation. Optional saved fields. |
| `S-04` | `A23` `packages/worlds/src/agents/walker.ts` | Facing follows the path direction with `stepSecondOrderAngle` at `(3.0, 0.85, 0)`. Position along an edge stays an exact `lerp` and still arrives on the waypoint tick. | Simulation. `Walker3D` gains an optional turn state. |
| `S-05` | `A24` `packages/shell/src/theme/moves.ts` `fill`, `touch-controls/floating.ts` `returnStick` | The meter fill follows its value with `(6.0, 0.9, 0)` in place of a restarted 200 ms slide. The floating stick returns with `(8.0, 0.85, 0)` in place of a fixed 220 ms curve. Frame time is clamped to 0.05 s and stepped in slices of at most 1/240 s, so both responses hold at any frame rate. With reduced motion both snap. | Presentation only. Nothing reads or writes simulation state. |
| `S-06` | — | A repository test fails if production source imports `springToward`, `updateOrbitCamera` or `updateShoulderCamera`. | Lands after the last migration. |

Audit site `A16` is delivered by `V-02`, `A22` by `D-07`, and `A25` by `V-11`.

### 7.9 Optional test hygiene

*Unit `H-20`.* `packages/3d/tests/journeys/pose-leaks.spec.ts` line 9 adds a script tag and evaluates at once, with no wait for the script to have run (*measured*). The unit adds a `waitForFunction` on the value the script defines. It is optional and can ship with any browser unit.

### 7.10 Units

| Unit | Delivers | Depends on | Needs a browser | Size |
| --- | --- | --- | --- | --- |
| `H-01` | Budget script rules, `art` vendor move with its four dependent files, `pixels` split | — | No | M |
| `H-02` | `shell/start` split | — | Yes | L |
| `H-03` | `screen-formats` module, `slugId` | `H-05` | No | M |
| `H-04` | `find-file` on `assetDigest` | — | No | S |
| `H-05` | Core schema builders and `describeZodIssue` | — | No | S |
| `H-06` | Adoption in `3d`, `worlds`, `characters` | `H-05` | No | S |
| `H-07` | Adoption in `extensions`, `tools` | `H-05` | No | M |
| `H-08` | `byte-formats`, PNG adoption, multi-chunk fix, conformance test | — | No | M |
| `H-09` | `tools` server hardened in place, shared security conformance test | — | No | S |
| `H-10` | Tailor table, `digestValues`, `clearance` split | PR #711, PR #712 | No | M |
| `H-11` | `core/remote` and `core/requests` splits | `D-03` | No | M |
| `H-12` | `3d/draw`, `3d/stage`, `stage/pipelines` splits | `D-04` | Yes | M |
| `H-13` | `2d/stage` extraction, `fit.ts` inlining | `D-05`, `V-02` | Yes | S |
| `H-14` | `plan-check`, `check-game` split | — | No | S |
| `H-15` | `rooms` modules, `logic.ts` split, room port | — | No | M |
| `H-16` | Single-sourced starter screens and skills | — | No | M |
| `H-17` | `packGlb` in `surfaces/write.ts` | — | No | S |
| `H-18` | `ui-shared`, architecture rule | — | Yes | M |
| `H-19` | Sequence step registry | — | No | M |
| `H-20` | Wait in `pose-leaks.spec.ts` (optional) | — | Yes | S |
| `S-01` | Pose solver responses | `D-01` | No | S |
| `S-02` | Face and gaze responses | `D-01` | Yes | M |
| `S-03` | Gait intent responses | `D-01` | Yes | S |
| `S-04` | Walker facing | `D-01` | No | S |
| `S-05` | Meter fill and stick return | `D-01` | Yes | S |
| `S-06` | Guard test | `V-07`, `V-08`, `P-05`, `S-01` | No | S |

The first draft's `H-20`, a shared `PoseFrame` type, is dropped: no finding asked for it, and `followTarget` and `syncCapsuleFigure` take plain positions, facings and velocities (section 13, note R13). The optional test-hygiene unit takes the number, so Track 5 has 26 units, `H-01` to `H-20` and `S-01` to `S-06`.

Every Track 5 unit rolls back by reverting its own change. `H-11`, `H-12` and `H-13` wait for the Track 1 or Track 4 unit that edits the same file, so a split never conflicts with a behaviour change.

---

## 8. Traceability

### 8.1 Architecture findings `F01` to `F50`

Bucket 1 is feel, camera and dynamics. Bucket 2 is structural hygiene. Bucket 3 is held until after the gate. "Boundary" is intentional and unchanged.

| Finding | Subject | Bucket | Disposition |
| --- | --- | ---: | --- |
| `F01` | Feel and shake sent down two channels on two clocks | 1 | `D-03`, `D-04`, `D-05`, `D-06` |
| `F02` | Oversized core coordination modules | 2 | `H-11`. Decomposition of the run loop and saves deferred (8.2) |
| `F03` | Missing shared schema builders and issue formatter | 2 | `H-05` |
| `F04` | Rig remapping and blending not shared | 2 | `V-01` |
| `F05` | 2D rig duplicates the lifecycle and has no shake | 1 | `V-02`, `D-05` |
| `F06` | 2D quality-lowering report differs from 3D and cloth | 3 | Post-gate |
| `F07` | 2D renderer and stage responsibilities, re-export shim | 2 | `H-13` |
| `F08` | Mutating camera modes, duplicated rig, isolated adapter shake | 1 | `V-03`, `V-04`, `V-05`, `V-06`, `V-07`, `V-08`, `D-04` |
| `F09` | Parallel look stacks and default drift | 3 | Post-gate |
| `F10` | Three PNG decoding paths in `3d` | 2 | `H-08` |
| `F11` | Copied issue formatter in `3d` | 2 | `V-04` (camera settings), `H-06` (effects) |
| `F12` | Hard-coded pass lowering in the modern look | 3 | Post-gate |
| `F13` | Large 3D stage and budget pressure | 2 | `H-12` |
| `F14` | 3D and 2D world lifecycles differ | 2 | `P-01` |
| `F15` | 3D and 2D hover logic duplicated and drifted | 1 | `P-02` |
| `F16` | Steering formulas duplicated | 2 | `P-04` |
| `F17` | A second secondary-motion solver in `characters` | 1 | `C-08` makes `packages/cloth` the solver for hair, hem and soft. The legacy solver is deleted by the item that follows Track 2 |
| `F18` | Repeated bake-cache digest lines, edge-of-budget files | 2 | `H-10` |
| `F19` | Hand-built accessor and buffer-view assembly | 2 | Deferred (8.2). `packGlb` adoption is `H-17` |
| `F20` | Fragmented backends, string cache keys, per-tick collider allocation | 1 | `C-03`, `C-04`, `C-08` |
| `F21` | Hard-coded fallback in the sheet node | 3 | Post-gate |
| `F22` | Scalar wind | 2 | `C-04` |
| `F23` | Static base-figure tuple | — | Boundary. No change |
| `F24` | Landing and footstep feel bypasses physics and the feel table | 1 | `P-09` |
| `F25` | `worlds` mutates capsule internals | 2 | `P-07` |
| `F26` | Local issue wording in `worlds` | 2 | `H-06` |
| `F27` | Duplicated PNG encoder, checksums, byte joining, container packer | 2 | `H-08`, `H-17` |
| `F28` | Two static servers | 2 | `H-09` hardens the weaker one and pins both to one conformance test. Merging them is deferred (8.2) |
| `F29` | Four media decoders without a common interface | 2 | Deferred (8.2) |
| `F30` | `plan-compile` and `environment/build.ts` near budget | 2 | `H-14`. Staged builder deferred (8.2) |
| `F31` | Ten sideways UI imports and a duplicate `dock` | 2 | `H-18` |
| `F32` | Monolithic sequence dispatcher, hard-coded camera branch | 2 | `H-19` |
| `F33` | Local issue wording in `extensions` | 2 | `H-07` |
| `F34` | `shell/start` at the failure line, large schema and UI files | 2 | `H-02`, `H-03`. Banner sub-components deferred (8.2) |
| `F35` | Wall-clock shell shake competing with camera shake | 1 | `D-03`, `D-06` |
| `F36` | `node:crypto` digest and raw manifest parse | 2 | `H-04` |
| `F37` | Duplicated identifier pattern | 2 | `H-03` |
| `F38` | Unhardened tools server | 2 | `H-09` |
| `F39` | Six issue formatters and a second digest helper in `tools` | 2 | `H-07` |
| `F40` | `check-game` and `play-commands` budget, dynamic coupling | 2 | `H-14`. `play-commands` stays under budget at about 684 after `H-09`. Checker interface deferred (8.2) |
| `F41` | `art/pixels` behind a script carve-out | 2 | `H-01` |
| `F42` | Independent PNG and container codecs in `art` | 2 | `H-08` adds a conformance test. Removing the copy is deferred (8.2) |
| `F43` | Monolithic `rooms/logic.ts`, no `modules.json` | 2 | `H-15` |
| `F44` | Repeated transport parsing and teardown | 2 | `H-15` |
| `F45` | Starter copies camera fields every tick | 1 | `V-05`, `V-11` |
| `F46` | Duplicated skill trees and screen files in the starters | 2 | `H-16` |
| `F47` | Hand-written camera loops in examples | 1 | `V-10`, `P-11` |
| `F48` | Copied lighting tables in examples | 3 | Post-gate |
| `F49` | No bridge from capsule to camera and figure | 1 | `P-10` |
| `F50` | Unpackaged 2D examples with cross-package paths | 3 | Post-gate |

All 11 bucket-1 findings and all 32 bucket-2 findings have a unit, a deferral with a reason, or both. The 6 bucket-3 findings are held.

### 8.2 Explicit deferrals

| Finding | Deferred part | Reason |
| --- | --- | --- |
| `F02` | Decomposing `simulation/run.ts`, `saves/saves.ts`, `content/load-game-content.ts`, `rules/manager.ts`, `runtime/game.ts` | None is within 80 lines of the failure line (`core/simulation` 618, `core/saves` 510, `core/runtime` 614). They are the run loop and the save path, where a refactor carries the most risk for the least budget gain before a gate. |
| `F19` | A shared buffer builder for accessors and buffer views | Three writers would have to stay byte-identical for every baked figure and world. `3d/bake-write` is at 610 lines. No bug or budget failure depends on it. |
| `F28` | One server module shared by `tools` and `world-builder` | The two packages share only `core` and `art`. A shared server needs a `node:` entry point in core or a new package, and either is new public surface (L11, note R12). The conformance test of `H-09` removes the risk that motivated the finding. |
| `F29` | A decoder registry for media intake | It removes no duplication and relieves no budget (`world-builder/codecs` is at 357). The intake path includes a browser bridge that is costly to re-verify. |
| `F30` | A staged builder for `environment/build.ts` | The budget problem is solved by the `plan-compile` split. The build coordinator is one 273-line function with no budget pressure. |
| `F34` | Sub-components of `ControlsBanner.svelte` | `shell/controls-banner` is at 516, a warning only. Splitting a responsive layout component risks visual change with no structural gain before the gate. |
| `F40` | A plug-in interface for manifest checkers | The budget problem is solved by the `check-game` split. The coupling is contained in one 212-line file. |
| `F42` | Removing `art`'s own PNG and container code | `art` has no workspace dependency by design. Sharing code would add one, which needs an owner decision (L11, note R11). |

### 8.3 Second-order adoption sites `A1` to `A25`

| Site | Where | Unit | Boundary |
| --- | --- | --- | --- |
| `A1` | `core` `springToward` | `D-01` | Shared primitive |
| `A2` | 3D horizontal velocity | `P-04` | Simulation |
| `A3` | 3D facing turn | `P-05` | Simulation |
| `A4` | 3D hover | `P-02` | Simulation |
| `A5` | 2D hover | `P-02` | Simulation |
| `A6` | 3D lean | `P-05` | Simulation |
| `A7` | 2D steering (opt-in) | `P-04` | Simulation |
| `A8` | Orbit and shoulder follow | `V-06` | Simulation |
| `A9` | Look input and look response | `V-05` | Simulation |
| `A10` | Look-ahead | `V-06` | Simulation |
| `A11` | Vertical anchoring | `V-06` | Simulation |
| `A12` | Arm recovery | `V-06` | Simulation |
| `A13` | Widening and landing dip | `V-07`, `V-08` | Simulation, gated at the shot |
| `A14` | First-person effects | `V-09` | Presentation |
| `A15` | Rail follow | `V-08` | Simulation |
| `A16` | 2D camera follow | `V-02` | Simulation |
| `A17` | Pose solver easing | `S-01` | Simulation |
| `A18` | Face and gaze | `S-02` | Simulation |
| `A19` | Gait intents | `S-03` | Simulation |
| `A20` | Hair and garment binding | `C-05`, `C-06`, `C-07` | Build-time data |
| `A21` | Chain and sheet responses | `C-08`, `C-09` | Presentation |
| `A22` | Squash | `D-07` | Presentation |
| `A23` | Walker facing | `S-04` | Simulation |
| `A24` | Meter fill and stick return | `S-05` | Presentation |
| `A25` | Starter movement | `V-11` | Simulation |

### 8.4 Sites kept exact `B1` to `B23`

None of these adopts second-order dynamics. The last column records the only contact this specification has with each.

| Site | What stays exact | Contact |
| --- | --- | --- |
| `B1` | `lerp`, `inverseLerp`, `smoothStep`, curve and ease functions | Used, not changed |
| `B2` | Tick-indexed tweens | None |
| `B3` | Authored clip-track interpolation | None |
| `B4` | Random range sampling at particle spawn | None |
| `B5` | Timed weather and light transitions | None |
| `B6` | Audio parameter ramps | None |
| `B7` | Parameter-to-gain mapping | None |
| `B8` | Linear trauma decay, flash fade, kick decay, death darkening | The engine of section 3.6 keeps linear decay before squaring and a linear kick. Flash and darkening stay in the shell |
| `B9` | Sub-tick render interpolation | The shake samples at tick plus progress. Interpolation itself is unchanged |
| `B10` | Timed camera cuts and blends | Blend length and easing unchanged. Orientation blend becomes slerp (`V-08`) |
| `B11` | Spline evaluation | None |
| `B12` | Blend-space weights, constraint and retarget mixing, IK projection | `S-01` changes the weights fed in, not the projection |
| `B13` | Wall fade steps | Carried into the follow-look state unchanged |
| `B14` | Inward collision clamp | Unchanged. Only outward recovery is smoothed (`V-06`) |
| `B15` | Sky scattering and bounding-box midpoints | None |
| `B16` | Sculpting falloffs and tailoring ease | `C-06`, `C-07` change binding only |
| `B17` | Blink curve, action envelopes, pose blend helper, viseme cues | `S-02` keeps the blink exact |
| `B18` | Foot swing, heel and toe roll, hip ceiling | `S-03` keeps stride phase exact |
| `B19` | Sheet distance constraints and collider projection, flexion, morph accumulation | `C-09` grades inputs to the constraint, not the constraint |
| `B20` | Engine body damping and travel reconciliation | None |
| `B21` | Timed screen, card, spinner and modal animations | None |
| `B22` | Loudness filter coefficient | None |
| `B23` | Walker position along a path edge | `S-04` changes facing only |

---

## 9. Determinism and Replay Safety

### 9.1 Allowed and forbidden operations

Simulation state must be bit-identical on every JavaScript engine. Code that writes simulation state, and every shared solver in `core/dynamics`, may use only the left column.

| Allowed | Forbidden |
| --- | --- |
| `+`, `-`, `*`, `/`, comparisons | `Math.sin`, `Math.cos`, `Math.tan` |
| `Math.sqrt`, `Math.abs`, `Math.min`, `Math.max`, `Math.floor`, `Math.round`, `Math.imul` | `Math.atan`, `Math.atan2`, `Math.acos`, `Math.asin` |
| `Number.isFinite`, core `clamp` | `Math.exp`, `Math.log`, `Math.pow`, and every `**`: a power is written as a multiplication |
| Core `sine`, `cosine`, `angleOf`, `arcCosine` | `Math.hypot` |
| The literals `3.141592653589793` and `6.283185307179586` | `performance.now()`, `Date.now()`, `Math.random()` |
| A fixed step of `secondsFromTicks(1)`, or a fixed whole fraction of it | Any step taken from a frame time. The literal `60` standing in for `ticksPerSecond` |
| | A hand-written clamp, `Math.min(Math.max(…))` or the reverse, in place of core's `clamp` |

`D-01` adds a source-scan test over `core/src/dynamics/`. `P-02` extends it to `physics/src/capsule/`, `V-05` to `3d/src/follow-look/`, and `V-02` to `2d/src/camera/`. The scan matches each forbidden `Math` call by name, including `Math.asin`, `Math.acos`, `Math.atan` and `Math.atan2`. It matches every `**` operator with no exception for whole exponents, because `x * x` is exact on every engine and a rule with exceptions is a rule that gets argued. It matches a nested `Math.min(Math.max(` or `Math.max(Math.min(`, which must be core's `clamp`.

### 9.2 Proof table

| State | Owner | Boundary | Clock | Saved in | Reset | Proof |
| --- | --- | --- | --- | --- | --- | --- |
| `SecondOrderState` and variants | `core/dynamics` | Whatever holds it | Caller's step | Caller | Caller | Scan test. Kernel-equivalence and component-independence tests (3.3) |
| Capsule support, steering, turn, lean, step phase | `physics/capsule`, hidden capsule state | Simulation | Fixed tick | Character records in the physics save | `resetFloatingCapsule*`, wall contact and kick for steering | Two runs from one seed and input log give equal state hashes at every tick. Save at tick 300, load, continue: equal hashes |
| Hover | `physics/capsule/hover.ts` | Simulation | Fixed tick | No state of its own | — | Characterisation against today's hover for a resting, landing and edge-standing capsule, within `1e-9` at format-1 settings |
| 2D camera follow | `cameraState2D` | Simulation | Fixed tick | Shared object | Target change, cut | Hash equality across two runs. Save round trip |
| 3D follow-look state | `Drive.camera` or a game's shared atom | Simulation | Fixed tick | Shared object or atom | Mode or subject change, cut beyond the cut distance | Hash equality. Save round trip. Old-shape save loads through `upgradeFollowLookCamera` |
| Soft-zone projection | `follow-look` | Simulation | Fixed tick | Two booleans | With the camera | Uses the 16:9 reference frame. A test runs one input log at three viewport sizes and gets equal hashes |
| Look release | `follow-look` | Simulation | Fixed tick | In the camera state | With the camera | Uses `decayVelocity`. The scan test forbids `Math.exp` |
| Pose solver, face, gait, walker responses | Their existing saved records | Simulation | Fixed tick | Existing records, optional fields | Teleport and respawn zero velocities | Hash equality. An older save without the fields loads and continues |
| Starter movement | Starter shared state | Simulation | Fixed tick | Shared state | Game reset | Starter replay test |
| Camera shake | Renderer-shared feel frame | Presentation | Drawn tick plus progress | Not saved | `display.rewind()` | State hash is unchanged by any sequence of trauma and kicks. Same seed and ticks give the same samples |
| Shell fallback shake | Shell display | Presentation | Drawn tick | Not saved | Component teardown | No wall-clock read in the shake path (scan) |
| Shot sway: roll, bob, nod | Renderer-shared | Presentation | Drawn tick, catch-up of at most 8 | Not saved | Rewind, cut, a drawn shot with no `sway` | The simulation's aim direction is identical with effects on and off |
| Shot mask | None. Decided per drawn frame from the eye's distance to the head | Presentation | — | Not saved | — | Hash unaffected. Shadow passes are not masked |
| Squash | Renderer-shared feel frame | Presentation | Drawn tick | Not saved | Rewind | Hash unaffected |
| Strand and sheet motion | `packages/cloth` per renderer | Presentation | Four fixed substeps per elapsed tick for strands, one step for sheets, reset beyond 8 ticks or on a teleport | Not saved | Elapsed out of range, `release(figure)` | Simulation bones and saved pose are byte-identical with the provider on and off |
| Meter fill, stick return | Shell components | Presentation | Frame time clamped to 0.05 s | Not saved | Unmount | Never reads or writes simulation state (review) |
| `shakeStrength`, `headBob`, `playerFieldOfView`, `motion` | `SimulationHost` | Presentation setting | — | Not saved, not hashed | — | Changing any of them mid-run leaves hashes unchanged |

### 9.3 What is not preserved

A replay recorded before this specification is an input log. Played against the new code it will diverge, because hover, steering, landing and camera state are computed differently even where tuning is pinned. Saves are unaffected: they load, and play continues from the saved state. Section 13, note R3.

---

## 10. Unit Dependency Graph and Scheduling

### 10.1 Dependencies

```mermaid
flowchart TD
  D01[D-01 dynamics] --> D07[D-07 squash]
  D03[D-03 shake engine] --> D04[D-04 3D] & D05[D-05 2D] & D06[D-06 shell]
  D01 --> P04 & P05 & V02 & V04 & C08 & S01 & S02 & S03 & S04 & S05
  H05[H-05 schema helpers] --> V04 & H03 & H06 & H07
  P02[P-02 hover and support] --> P03[P-03 format 2] --> P04[P-04 steering] & P05[P-05 turn and lean] & P06[P-06 probe and landing]
  P04 & P05 & P06 --> P07[P-07 reset]
  P04 & P06 --> P08[P-08 2D safeguards]
  D03 & P06 --> P09[P-09 feel and step phase]
  V01[V-01 rig state] --> V02[V-02 2D rig] & V03[V-03 3D rig]
  V04[V-04 settings] --> V05[V-05 follow-look] --> V06[V-06 follow stages] --> V07[V-07 feel stages]
  V05 --> V10[V-10 turntable]
  D02[D-02 quaternions] & V03 & V07 --> V08[V-08 rig integration] --> V09[V-09 first person]
  D04 --> V09
  P06 & P09 & V07 --> P10[P-10 bridges]
  P04 & V05 --> P11[P-11 capsule example]
  D02 & V07 & H16[H-16 starter sources] --> V11[V-11 starter]
  H01[H-01 budget script] --> C03[C-03 sheet split] --> C04[C-04 pool, wind, listeners] & C09[C-09 row gradient]
  PR711([PR 711 capsule supports]) --> C01[C-01 overlays split and token] & C02[C-02 lattice setter] & C04 & H10
  PR712([PR 712 hair fitting]) --> C05[C-05 strand data] & H10
  C02 & C05 --> C06[C-06 hair binding] --> C07[C-07 garment binding]
  C04 & C07 --> C08[C-08 strand solver]
  C08 & C09 --> C10[C-10 motion journey]
  C10 --> ITEM3([motion record and legacy retirement])
  D04 --> H12
  D05 & V02 --> H13
  D03 --> H11
  V07 & V08 & P05 & S01 --> S06[S-06 guard]
```

Units with no arrows have no dependency: `P-01`, `H-02`, `H-04`, `H-08`, `H-09`, `H-14`, `H-15`, `H-17`, `H-18`, `H-19`, `H-20`.

### 10.2 Slots

Three slots run at once.

| Slot | Where | Can run a browser | Takes |
| --- | --- | --- | --- |
| `W1` | Remote Windows machine | No | Browser-free batches |
| `W2` | Remote Windows machine | No | Browser-free batches |
| `MB` | Local Apple machine | Yes | Every batch that holds a unit marked "Needs a browser" |

25 of the 65 units need a browser and 40 do not. Only one slot can run a browser, and the WebKit journeys need Apple hardware (section 11.2). The browser slot is therefore the critical path. The plan has seven browser batches and takes seven waves.

### 10.3 Thirteen pull requests

The 65 units land as 13 pull requests. "PR 1" to "PR 13" are batch numbers in merge order. They are not repository pull-request numbers. Units inside a pull request are listed in commit order.

| PR | Wave | Slot | Subject | Units, in order | Count |
| ---: | ---: | --- | --- | --- | ---: |
| 1 | 1 | `W1` | Core dynamics, quaternions and schema helpers | `D-01`, `D-02`, `H-05` | 3 |
| 2 | 1 | `W2` | Budget rules, headroom and byte formats | `H-01`, `H-16`, `H-04`, `H-08`, `H-14`, `H-17` | 6 |
| 3 | 1 | `MB` | Unified shake, then the shell and extension splits | `D-03`, `D-04`, `D-05`, `D-06`, `H-02`, `H-18` | 6 |
| 4 | 2 | `W1` | Shared capsule policy | `P-01`, `P-02`, `P-03`, `P-04`, `P-05`, `P-06`, `P-07`, `P-08` | 8 |
| 5 | 2 | `MB` | Shared rig state, camera settings, then the 2D stage split | `V-01`, `V-02`, `V-03`, `V-04`, `H-13` | 5 |
| 6 | 2 | `W2` | Track 2 seams, data and binding | `C-01`, `C-02`, `C-03`, `C-04`, `C-05`, `C-06`, `C-07` | 7 |
| 7 | 3 | `MB` | Track 2 strand solver, row gradient and motion journey | `C-08`, `C-09`, `C-10` | 3 |
| 8 | 3 | `W1` | Shared wording, hardened server, tailor table | `H-03`, `H-06`, `H-09`, `H-10` | 4 |
| 9 | 3 | `W2` | Extension and tool wording, sequence registry, core and rooms structure | `H-07`, `H-19`, `H-11`, `H-15` | 4 |
| 10 | 4 | `MB` | Follow-look core | `V-05`, `V-06`, `V-07` | 3 |
| 11 | 5 | `MB` | Rig integration and first person, then the 3D stage split | `V-08`, `V-09`, `H-12`, `H-20` | 4 |
| 12 | 6 | `MB` | Capsule feel, bridges, examples and starter | `P-09`, `P-10`, `P-11`, `V-10`, `V-11` | 5 |
| 13 | 7 | `MB` | Remaining adoption sites and the guard | `D-07`, `S-01`, `S-02`, `S-03`, `S-04`, `S-05`, `S-06` | 7 |
| | | | **Total** | | **65** |

Every unit appears once: Track 1 in PR 1, 3 and 13; Track 2 in PR 6 and 7; Track 3 in PR 4 and 12; Track 4 in PR 5, 10, 11 and 12; Track 5 in PR 1, 2, 3, 5, 8, 9, 11 and 13.

**Why the batches are cut here.**

- **PR 1 and PR 2 buy what everything else needs.** `D-01` is imported by nearly every behaviour unit. `H-01` gives `packages/cloth` its real ceiling before `C-03`, and `H-16` gives the starter its headroom before `V-11`. Both are first in their pull requests.
- **A structural split rides behind the behaviour unit that edits the same file.** `H-02` follows `D-06`, which adds the shake-strength forward beside the `motion` forward (*inferred* to sit in the start-up path. If it does not, the order is free). `H-13` follows `D-05` and `V-02`. `H-12` follows `D-04` and `V-09`, the two units that edit `stage.ts`. `H-11` follows `D-03`. A split never meets a behaviour change in the same file in the same wave.
- **`D-07` is in PR 13 and not PR 1.** It edits `core/feel/display.ts`, which `D-03` also edits in wave 1. It is an adoption site (`A22`) and lands with the others.
- **`H-07` and `H-19` share PR 9.** Both edit the sequence files of `packages/extensions`.
- **Track 2 is PR 6 and PR 7.** PR 6 is the browser-free half: seams, data contracts and binders. PR 7 is the browser half: solver, row gradient and the Keeper and Watchman journey with its capture harness. PR 7 merges at the end of wave 3. The cloth motion record, the sign-off of hair motion and the retirement of the legacy solver start from that merge and do not wait for the camera and capsule tail.

**Rules for every pull request.**

- A unit is one commit, or a short run of commits, in the listed order. Each unit's commit passes every check of section 11.1 on its own, so one unit can be reverted without its batch.
- A pull request merges with a merge commit, per the repository's delivery rule. Reverting that merge commit rolls the whole batch back.
- Pull requests of one wave merge in number order. Shared lists and generated files will conflict between them: `modules.json` of `core` and `3d`, `api.snap`, `docs/api/*.md`, the `CHANGELOG.md` digest marker and `tests/characterization/states.snap`. The later pull request merges `main` and regenerates them. They are never merged by hand.
- A browser batch is not ready until its journeys, captures and rendering review have run on `MB`.

### 10.4 Waves

| Wave | `W1` | `W2` | `MB` | Unblocked at the end of the wave |
| ---: | --- | --- | --- | --- |
| 1 | PR 1 | PR 2 | PR 3 | Dynamics, shake, headroom |
| 2 | PR 4 | PR 6 | PR 5 | Capsule policy, Track 2 data, shared rig and camera settings |
| 3 | PR 8 | PR 9 | PR 7 | Track 2 complete. The motion record and legacy-solver retirement may start |
| 4 | prepares PR 11 | prepares PR 12 | PR 10 | Follow-look core |
| 5 | prepares PR 12 | prepares PR 13 | PR 11 | Rig integration, first person |
| 6 | prepares PR 13 | — | PR 12 | Bridges, examples, starter |
| 7 | — | — | PR 13 | Every unit landed. Sign-off captures |

From wave 4 the two browser-free slots have no pull request of their own. They write the browser-free commits of the next browser batches on those batches' branches: state, schemas, upgrades and unit tests. The browser slot then adds the journeys, captures and rendering review. The pull request is still one pull request, and it is still verified on `MB`.

**If the in-flight pull requests are late.** PR 6 needs PR #711 and PR #712 merged, and `H-10` in PR 8 needs both. If they have not merged by wave 2, `W2` takes PR 9 in wave 2, the browser slot takes PR 10 in wave 3, and PR 6 and PR 7 follow as soon as they can. `H-10` moves to the end of PR 9 or PR 8, whichever is still open. Nothing else depends on them.

### 10.5 Rollback boundaries by pull request

A pull request is reverted by reverting its merge commit, after the pull requests in its right-hand column.

| PR | Revert these first | What comes back |
| ---: | --- | --- |
| 13 | — | The old squash, pose, face, gait, walker and shell responses. `springToward` callers are allowed again |
| 12 | — | Hand-written camera target, figure bridge and example loops. The starter's field copy |
| 11 | PR 12, and `S-06` in PR 13 | The made-up rig target. No first person beyond the five-line eye |
| 10 | PR 11, PR 12, and `S-06` in PR 13 | Separate orbit and shoulder modes |
| 9 | — | Each unit on its own |
| 8 | — | Each unit on its own |
| 7 | The motion record and legacy retirement, if they have landed | Spring particles return to `chains`. Regenerated figure files stay valid |
| 6 | PR 7 | Single-particle binding. Regenerated figure files revert with the binders |
| 5 | PR 10, PR 11, PR 12, and `H-13` as its own commit first | Per-dimension rig state. `cameras3D` format 3 |
| 4 | PR 12, and `S-06` in PR 13 | Movement format 1. Content re-saved at format 2 reverts with it |
| 3 | `H-11` in PR 9, `H-12` and `V-09` in PR 11, `H-13` in PR 5, `P-09` in PR 12 | The shell's wall-clock shake and the adapter's own noise |
| 2 | PR 6, and `V-11` in PR 12 | The `art` carve-out in the budget script |
| 1 | Everything else | Nothing. It is additive |

Softer switches that avoid a revert are in section 12.1.

---

## 11. Verification Matrix

### 11.1 Checks every unit runs

| Check | Command | Passes when |
| --- | --- | --- |
| Lint | `pnpm lint` | Clean |
| Unused code and exports | `pnpm knip` | Clean |
| Types | `pnpm typecheck` | Clean |
| Unit and characterisation tests | `pnpm test` | All pass |
| Build | `pnpm build` | Succeeds |
| Line budgets | `bun scripts/check-line-budgets.ts` | Exit 0. No touched module above its projection in section 2.3 without a note in the review |
| Dependencies | `git diff -- '**/package.json' pnpm-lock.yaml` | Empty, except the two `files` paths of `packages/art/package.json` in `H-01` (N10) |
| Public surface | `api.snap` | Changes match sections 3 to 7 |
| Changelog digest | `CHANGELOG.md`, checked by `tests/changelog.test.ts` | The public-API digest marker matches the current surface. A unit that changes `api.snap` writes its changelog entry and updates the marker in the same commit |
| API reference | `docs/api/*.md`, checked by `tests/api-docs.test.ts` | Regenerated and committed with every unit that changes a public export or its TSDoc |
| State characterisation | `tests/characterization/states.snap` | Unchanged, or re-baselined only for the entries this document names: `capsule` in `P-02` and `P-03`, `camera` in `V-05`. The diff is reviewed key by key |
| Feature map | `docs/superpowers/features.md` | Updated by every unit that changes behaviour a player or a game author can see |
| No shims | `tests/no-shims.test.ts` | No `@deprecated` tag under `packages/*/src` (N16) |
| Dimension names | `tests/dimension-names.test.ts` | No unpaired `2D` or `3D` export (N17) |
| Package boundaries | `tests/package-boundaries.test.ts` | No new cross-boundary import (N18) |
| Response ceilings | `tests/dynamics-ceilings.test.ts` | Every locked response is below its ceiling at its run rate (N19) |

### 11.2 Checks by kind of unit

| Kind of unit | Extra checks |
| --- | --- |
| Changes simulation state (`P-*`, `V-02` to `V-08`, `S-01` to `S-04`, `V-11`) | Operation scan (9.1). Hash equality across two runs. Save round trip. An older save or content file loads through its upgrade |
| Changes a content format (`P-03`, `V-04`) | Upgrade test from every earlier format. Repository content re-saved at the new format in the same change. The named test migrations of sections 5.5 and 6.3 |
| Adds or changes a response or a curve | Its row in `tests/dynamics-ceilings.test.ts`, with the step length it runs at |
| Presentation only (`D-03` to `D-07`, `C-08`, `C-09`, `V-09` effects, `S-05`) | State hash unchanged with the feature on and off. Reduced-motion levels 1 and 2 behave as specified |
| Needs a browser | `pnpm test:browser` on Chromium. `pnpm test:browser:3d:webkit` on Apple hardware with Apple WebKit 27.2 for every unit that touches `packages/3d`, `packages/cloth`, `packages/examples-3d`, `packages/sample-3d` or the 3D starter |
| Changes 3D rendering or GPU work (`D-04`, `C-08`, `C-09`, `V-09`, `H-12`) | Section 11.3 |
| Track 2 | `git diff --stat -- packages/3d/src/shaders` is empty. `packages/cloth` Node import test, bundle test, and the listener test of section 4.6. Base-figure gate test |
| Byte-preserving refactors (`H-01`, `H-03`, `H-08`, `H-10`, `H-16`, `H-17`) | The named outputs are byte-identical before and after |
| Wording-preserving refactors (`H-05` to `H-07`, `V-04`) | Characterisation tests of every message pass unchanged |

### 11.3 3D rendering review

Units that change 3D rendering or GPU work attach, per the repository's rules:

- the multi-station walkthrough and the 360-degree strip;
- the `plain`, `vintage` and `modern` looks at `low`, `medium`, `high` and `ultra`;
- GPU byte totals and listener counts that stay flat across the walkthrough, on phone, tablet and desktop sizes, in portrait and landscape.

### 11.4 Listener check across cycles

`C-04` adds the Node test of section 4.6. `C-10` adds a browser journey that removes and re-adds the Keeper five times and asserts the stage's reported listener count after cycles 2 to 5 equals the count after cycle 1.

### 11.5 Visual and motion sign-off checklist

Every item is recorded as a capture and reviewed twice: by the owner, and by an independent design reviewer who wrote none of the units. An item is signed off when both have ticked it.

**How captures are made.** A capture is a deterministic replay of a committed input log from a fixed seed. Its header names the seed, the figure, the outfit, the speed and the camera framing. The same log is rendered on Apple hardware and on Chromium, at 60 and at 30 frames per second. One clip per checklist item is attached to the sign-off record, with the item's number in its file name. A capture that cannot be reproduced from its log and seed does not count, and neither does a live session.

**Shake (Track 1)**
- [ ] S1. A single hard hit in 3D, in 2D and in a stage that uses the shell fallback looks like the same shake.
- [ ] S2. Three hits in half a second escalate. They do not restart.
- [ ] S3. No canvas border or empty background shows in any of the three, including at 200 percent strength.
- [ ] S4. Shell fallback: a kick that arrives with little or no trauma shows no border on any frame.
- [ ] S5. Third person, backed against a wall, at 200 percent strength with full trauma and a kick together: no frame shows through the wall or cuts into it at the near plane.
- [ ] S6. First person, the same hit against the same wall: the eye does not move, the view turns by at most 1.2 degrees, and the hands and body stay where they are on screen apart from that turn.
- [ ] S7. At reduced motion level 1 there is no roll, half the offset and half the kick. At level 2 there is none.
- [ ] S8. The strength slider at 0, 100 and 200 percent scales 3D and 2D alike.
- [ ] S9. At 30 frames per second the shake reads as movement and not as static.
- [ ] S10. Paused, slow-motion and replayed shakes match the live one.

**Hair and cloth (Track 2)**
- [ ] H1. The Keeper and the Watchman walking, turning on the spot and stopping: hair moves continuously from scalp to tip, with no crease between rows and no tear between locks.
- [ ] H2. The scalp line does not lift. Roots slide by at most 4 mm.
- [ ] H3. Tips settle within about half a second of a stop, with one small overshoot of about an eighth of the swing and no second swing. The first draft asked for "no pendulum swing", which a tip damping ratio of 0.55 cannot give and is not meant to: it overshoots by 13 percent once.
- [ ] H4. Running at constant speed in still air: tips trail by about 36 mm and hold there. At a walk they trail by about 8 mm. Nothing lags further the longer the run lasts.
- [ ] H5. A sharp turn at run speed: hair swings out and settles. No lock sticks at its limit and nothing passes through the shoulders.
- [ ] H6. A rigid head turn with a straight lock: the lock stays straight, with no S-shaped wave along it.
- [ ] H7. Short bangs beside long locks on one head: the bangs move a few millimetres, the locks swing, and there is no step between them.
- [ ] H8. A hat outfit: hair under the hat is still, hair below the brim moves, and none comes through the brim.
- [ ] H9. A high-collar outfit: hair rests on the collar and does not pass into it.
- [ ] H10. A gust given as a wind vector, from the side and then from behind: hair leans with the gust and recovers.
- [ ] H11. Hair does not pass through the head, neck or shoulders in any of the above.
- [ ] H12. Skirt and coat hems show no seams between particle regions.
- [ ] H13. With reduced motion, hair and cloth are still.
- [ ] H14. Removing and re-adding a figure five times shows no growth in listeners or GPU bytes.

**Capsule (Track 3)**
- [ ] C1. 3D: a jump on flat ground rises about 1.3 m and lasts about 0.6 s. A short tap gives a visibly lower hop.
- [ ] C2. 2D: a jump rises about 2.1 tiles of 16 px, as it did before.
- [ ] C3. Landing sound, dust and camera dip start on the contact frame.
- [ ] C4. Reversing direction at full speed on the ground carries weight without sliding. Releasing the stick stops promptly.
- [ ] C5. Reversing direction in mid-air: the capsule turns and does not shoot past the speed the stick asks for.
- [ ] C6. Walking off a ledge keeps the stick's ground response for a quarter of a second, and a coyote jump still works.
- [ ] C7. Walking off a ledge and releasing the stick at once: the capsule keeps drifting forward as it falls. It does not stop dead in the air.
- [ ] C8. A 180-degree flick of the stick, released at once: the capsule finishes the turn.
- [ ] C9. Turning 180 degrees with the stick held eases in and settles. Stepping off a ramp eases the lean out.
- [ ] C10. Walking and running down a flight of stairs: no landing sound, dust, dip or shake on any step.
- [ ] C11. Approaching stairs and ledges diagonally does not jitter.
- [ ] C12. Footsteps quicken smoothly from a walk to a run, with no patter at a run and no plod at a walk.
- [ ] C13. A format-1 movement file plays with its old jump height and air control.
- [ ] C14. 2D: moving platforms, wall slide and wall jump, one-way drop and crush behave as before.

**Camera (Track 4)**
- [ ] V1. Under `cameraRig3D`, recentring turns to behind the subject, look-ahead moves, the view widens with speed, and a landing dips.
- [ ] V2. Orbiting around a standing subject keeps a constant distance.
- [ ] V3. A subject running at constant speed sits where it sits when standing. The pivot does not trail it.
- [ ] V4. Orbiting a subject that runs at 8.5 m/s and then letting go of the look: the pivot stays on the subject. It does not drift back.
- [ ] V5. In orbit and shoulder, a flick of the pointer carries a little weight and settles without wobble.
- [ ] V6. Jumping on flat ground does not bob the horizon. Landing on a platform a metre higher re-frames smoothly and does not overshoot.
- [ ] V7. A hard landing eases the camera down over about three frames and back. Stepped frame by frame, no single frame jumps.
- [ ] V8. The subject stays inside the soft zone at every field of view, in landscape and portrait.
- [ ] V9. Backing into a wall shortens the arm at once and lengthens it smoothly.
- [ ] V10. Switching between two orbit shots on one subject keeps the view direction. A blend through 180 degrees does not collapse.
- [ ] V11. Every migrated example frames its subject as before.
- [ ] V12. A newly scaffolded 3D starter builds, runs, and moves with weight.

**First person (Track 4)**
- [ ] F1. Pointer look: the view turns in the tick the pointer moves and stops in the tick it stops. The replay log shows zero ticks between a pointer delta and the change of `yaw`. Stick look eases in and out.
- [ ] F2. A fast pointer flick does not tilt the horizon. Strafing and turning with the stick do.
- [ ] F3. The eye is at each base figure's own eye level, checked for the boy and the girl against a marker at that height.
- [ ] F4. The boy and the girl, each wearing a hat, looking down at -80 degrees: chest, arms and feet are visible. No neck opening, no inside of the head and no hat is.
- [ ] F5. The same two with `pitchLow` set to -85 degrees.
- [ ] F6. The hardest landing in the high-collar outfit: at the full 0.10 m dip the eye stays above the collar and shoulders.
- [ ] F7. Stepping out to third person and back, frame by frame: head, hair and hat appear and disappear, and no frame shows the inside of the head.
- [ ] F8. The lowest point of the head bob falls on each footstep sound, at a walk and at a run, with one figure of eight per two steps.
- [ ] F9. Sprinting widens the view by `sprintWiden` and no more. With the player's field of view at its largest, the drawn view never exceeds 80 degrees.
- [ ] F10. With head bob switched off there is no bob, and roll and nod remain. The player's field of view at 55 and at 80 degrees.
- [ ] F11. No wall shows through the near plane, and the shadow is whole.
- [ ] F12. At reduced motion: no roll, bob, nod, sprint widening or dip.

**Sign-off record**
- [ ] Every item above has its clips attached, with seed, figure, outfit, speed and framing in the header.
- [ ] Owner sign-off, item by item.
- [ ] Independent design reviewer sign-off, item by item, made from the clips.

---

## 12. Rollback Order and Risk Register

### 12.1 Rollback order

Every unit is one change and reverts on its own unless listed here. Revert in the reverse of merge order within a group. Section 10.5 gives the same order by pull request.

| Group | Revert order | Why they move together |
| --- | --- | --- |
| Movement format 2 | `P-11`, `P-10`, `P-09`, `P-08`, `P-07`, `P-06`, `P-05`, `P-04`, then `P-03` | Later units read fields `P-03` adds. Content re-saved at format 2 is reverted with `P-03` |
| Camera settings format 4 | `V-11`, `V-10`, `V-09`, `V-08`, `V-07`, `V-06`, `V-05`, then `V-04` | Same, for `cameras3D` |
| Shake | `D-06`, `D-05`, `D-04`, then `D-03` | Consumers read the engine. Reverting `D-04` restores the adapter's own noise |
| Hair and garment binding | `C-10`, `C-08`, `C-07`, `C-06` | Regenerated figure files revert with the binder that produced them |
| Cloth structure | `C-09`, `C-04`, `C-03` | `C-03` is the file move the others build on |
| Shared rig | `V-02` and `V-03`, then `V-01` | Adopters before the helper |
| Core primitive | `D-01` last of all | Nearly every behaviour unit imports it |

Softer switches that avoid a revert: `dynamics: 'linear'` and the pinned format-1 values restore old movement tuning per content file. `softZone.enabled: false`, `anchor.enabled: false` and `firstPerson.hideHead: false` turn off single camera stages. `firstPerson.pointerSmoothing: true` puts pointer look back through the look response. `walkStepDistance` equal to `stepDistance` restores one fixed step length.

### 12.2 Risk register

| # | Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- | --- |
| K1 | Replays recorded before this work diverge | Certain | Medium | Stated in 9.3 and in the changelog. Saves are unaffected. Hash-equality tests guard new replays |
| K2 | A game that builds movement or camera settings in code gets the new defaults | High | Medium | Changelog lists the pinned values. File-based content is protected by upgrades |
| K3 | PR #711 and PR #712 change files Track 2 is specified against, and their figures here are second-hand | High | Medium | Track 2 starts only after both merge. Section 4.11 lists what they change. Each unit re-measures its files first. `C-01`, `C-02`, `C-04`, `C-05`, `C-06`, `C-08` and `H-10` are the affected units |
| K4 | A module crosses 700 lines mid-track | Medium | High | Projections in 2.3. The `figure-draw/overlays` and `follow-look/first-person` splits are planned up front and not held in reserve (4.7, 6.9). `H-01` and `H-16` are first in PR 2 |
| K5 | `characters/cloth` sits near 635 lines until the legacy solver is retired | Certain | Low | Warning only. It returns to about 510 after the following item |
| K6 | The shake reads as static on a slow display | Low | Low | The default is 18 cells per second, about 9 Hz, below what 30 frames per second can show. The schema stops at 24. Sign-off item S9 (note R2) |
| K7 | The shake pushes the eye or the near plane through a wall | Low | Medium | Noise and kick are added and then limited to `shakeRoom - nearHalfDiagonal`, 0.23 m for a 0.3 m sweep. First-person shots turn and do not slide (3.7). Sign-off items S5 and S6 |
| K8 | Up to 12 averaged guides make hair move too uniformly | Medium | Medium | Sign-off item. The count is one constant, and 79 nodes remain in the budget |
| K9 | The sheet gradient behaves differently on WebKit's GPU path | Low | Medium | WebKit journey required. The fallback path gets the same grading |
| K10 | Second-order velocity overshoots top speed | Medium | Low | The overspeed rule clamps to the wanted speed every tick |
| K11 | The soft zone's 16:9 reference frames poorly in portrait | Low | Low | The soft edge lies within a portrait frame by arithmetic. Sign-off checks portrait |
| K12 | The shell fallback's covering scale softens pixel art for the length of a shake | Medium | Low | Applies only to stages without their own shake, and only while shaking |
| K13 | Hiding the head also removes its shadow | Medium | Low | `V-09` confirms pass-level masking. Otherwise documented (note R10) |
| K14 | A shared issue formatter changes a message a user sees | Medium | Low | Characterisation test before every adoption |
| K15 | A byte-preserving refactor changes bytes | Low | High | Byte-identity checks. The unit stops and reports on any difference |
| K16 | The two development servers drift apart again | Low | Medium | `tests/dev-server-security.test.ts` runs one table of hostile requests against both (7.5, note R12) |
| K17 | One browser slot carries seven batches in seven waves | Certain | Medium | Browser-free batches fill waves 1 to 3 on two slots. From wave 4 those slots write the browser-free commits of the next browser batches. Track 2 is the third browser batch, ahead of the camera tail (10.4) |
| K18 | Example screenshots shift when rounded factors become exact | High | Low | Re-baselined in `V-10`, reviewed image by image |
| K19 | The feel module cannot take default rows cleanly | Low | Medium | `P-09` confirms first. Fallback: `worlds` keeps sending rumble and trauma directly when the table has no `land` row |
| K20 | Four substeps per tick cost too much with several dressed figures on a phone | Low | Medium | At most 128 nodes of arithmetic, four times per figure per tick. `C-10` measures frame time on real target hardware. The remedy is fewer figures with secondary motion, through the existing quality lowering. Fewer substeps would break N19: three leave the hair root's ceiling at 12.5 Hz, below its 14 Hz |
| K21 | An initial response of 2 lets the pivot run on past a subject that stops dead | Medium | Low | For an instant stop the overshoot is `v / (TAU * f * e)`: 13 cm at 8.5 m/s. A capsule takes several ticks to stop and overshoots far less. Sign-off items V3 and V4. `follow.response` is a setting |
| K22 | Head-anchored garments cannot be told apart in the outfit data | Low | Medium | `V-09` confirms first. Fallback: the pieces the tailor table of `H-10` drapes as `hat` |
| K23 | Direct pointer look shows hand jitter that smoothing used to hide | Low | Low | Default in first person only, where a direct view is expected. `pointerSmoothing` is a setting per mode |
| K24 | Speed-scaled steps change footstep counts that content or tests rely on | Medium | Low | Format 1 pins `walkStepDistance` to `stepDistance`. `P-09` updates the `sample-3d` characterisation |
| K25 | Same-wave pull requests conflict in generated files | High | Low | The later one merges `main` and regenerates. Never merged by hand (10.3) |
| K26 | The bind-pose eye socket is not reachable from the rig | Low | Low | `V-08` confirms first. Fallback: `firstPerson.headHeight` set per figure in content, with 1.58 m as the last resort |

---

## 13. Assumptions and Review Notes for Gate M4A

### 13.1 Choices made where the approved options conflicted or were silent

| # | Topic | Choice made here | Alternative for the gate |
| --- | --- | --- | --- |
| R1 | Reduced motion and shake. The shell halves shake at level 1 and removes it at level 2. The 3D adapter removes it at level 1. | One table for all stages: level 1 halves offset and kick and removes roll, level 2 removes everything. Roll is the strongest trigger, so it goes first. The independent design review endorsed the ladder and asked for the test that pins the halved kick (3.6). | Remove all shake at level 1 everywhere. |
| R2 | Noise speed | 18 cells per second, about 9 Hz. The recommended 50 is about 25 Hz, above what 30 frames per second can show and at the limit of 60, and reads as static. | Any value from 4 to 24. It is a setting, with no code change. |
| R3 | Old replays and tick-exact trajectories | Upgrades preserve tuning. They do not preserve trajectories, and old replays diverge. | Keep a frozen copy of the old hover and landing code behind a format-1 switch. Rejected here as permanent duplication. |
| R4 | One footstep stride | One accumulator that counts steps, with a step length from 0.7 m at a walk to 1.4 m at full speed. The first-person head bob reads the same accumulator, so bob and footstep cannot drift apart (5.12, 6.7). | One fixed length at every speed. The first draft chose 1.4 m, which plods at a walk. |
| R5 | "Crush safeguard" | Read as: the hover may not push a capsule upward while the crush probe reports too little clearance. | Leave crush untouched and treat the requirement as already met. |
| R6 | Hem and soft offset caps | Starting values 0.010 to 0.120 m and 0.020 m. The audit gives none. | Set at sign-off. |
| R7 | "+1 listener" | Read as: the first registration may leave one persistent listener, so the baseline is taken after cycle 1. | Require zero after every cycle, if the first-cycle listener can be removed. |
| R8 | Surface-keyed sounds | Still chosen in `updateLandingFeel`, because feel rows have no surface key. | Add a surface key to feel rows after the gate. |
| R9 | Format-3 camera files | The upgrade pins only `softZone.enabled: false`. Look response, follow response, anchor and dip recovery change for old files. | Pin every new stage off for format-3 files. |
| R10 | Head shadow in first person | The mask applies to view passes only, if the pipeline allows it. | Accept a headless shadow. |
| R11 | `art` keeps its own PNG code | `art` has no workspace dependency. A conformance test replaces sharing. | Allow `art` to depend on `core`, or add `fflate` to `art`. Either is a dependency change. |
| R12 | Home of the static server | The `tools` server is hardened in place with `realpathSync` and a `Host` check, and one conformance test in `tests/` runs against both servers. No new entry point. | A `@automataframework/core/node` entry point shared by both. It was the first draft's choice and adds public surface for two internal callers. |
| R13 | "Shared `PoseFrame`" | Dropped. No such symbol or finding exists on the base commit, and nothing in this document needs the type. `H-20` is now the optional test-hygiene unit, and the total is 65 units. | Restore it if a second concrete consumer appears. |
| R14 | 2D `groundedFrames` | Stays 2. The shared policy takes the value from settings. | Raise 2D to 4 for parity. |
| R15 | Air steering | `airSteer` lowers response frequency in the air, not the wanted speed, so a running jump keeps its speed. | Scale the wanted speed instead. |
| R16 | Wind default | No wind unless a callback is given, as today. | Read the stage's weather wind by default. |
| R17 | 2D movement defaults | 2D keeps its format-1 jump (`jumpSpeed = 104` px/s under world gravity) and `dynamics: 'linear'`. It shares the policy code and the new support, landing and step fields. | Scale the 3D arc to pixels. It was the first draft's choice and lowers a jump from 2.1 tiles to 1.3. |
| R18 | `apexSpeed` | Raised to 1.5 m/s for format 2 to suit the stronger gravity. | Keep 1 m/s. |
| R19 | 2D shake roll | Deferred. `Camera2D` has no rotation. | Add rotation to the 2D camera after the gate. |
| R20 | Pipeline table | `select.ts` moves to its own module. The table is renamed as generated only if a generator exists. | Rename regardless. |
| R21 | The locked hair curve and a moving figure | The locked `(frequency, dampingRatio, initialResponse)` describe how a node answers its parent's offset and the air. The motion of a node's own rest point is carried with no steady lag, and trailing at speed comes from the air term (4.6). | Apply the locked initial response to the rest point as well. At a constant 6 m/s that asks the tip to sit 39 cm behind, which holds it at its 55 mm limit for as long as the figure runs. |
| R22 | Substeps for strands | Four per tick, so every row of the locked curve holds its authored response (3.3, 4.6). | Lower the root to 4.15 Hz and the upper-mid node to 5.62 Hz or less. That changes locked numbers. |
| R23 | Landing dip | A velocity impulse into a `(3.2, 1.0, 0)` response, one `dip` object per mode, at most 0.10 m in first person. | Keep `(8.0, 1.0, 1.0)` set in one tick, with two substeps. |
| R24 | Player field of view and head bob | The host settings and their functions ship in `V-09`. The shell's settings rows wait for mockups approved at real device sizes. | Ship the rows inside `V-09` once the mockups are approved. |
| R25 | A third-person view from first person | A change of mode through `switchFollowLookMode`, or a shot change under the rig. No pull-back flag or distance. | Keep a dedicated pull-back inside first person. |
| R26 | Foot plant and eye responses | The foot plant is re-authored at `(4.7, 1.0, 0)`. The eyes keep `(12.0, 0.95, 0.5)` and take four substeps. | Substep the whole pose solver and keep the foot plant at 6 Hz. |
| R27 | Ground anchor | An initial response of 2, with re-anchor jumps stripped of feed-forward. | An initial response of 1: a first-order follow with no overshoot and 4 cm of lag per m/s of climb. |
| R28 | Looking down in first person | The eye turns about a neck pivot and `pitchLow` defaults to -80 degrees. | Keep the eye fixed, and hide the neck region below -60 degrees. |
| R29 | Legacy exports | Plain-prose notes and no `@deprecated` tag, because `tests/no-shims.test.ts` fails on one. | Add the names to that test's expected list. Rejected: it weakens a gate to suit a comment. |
| R30 | Grounded start and air damping | `groundedInitialResponse = 0.3` and `airDampingMultiplier = 1.4`. | The first draft's 0 and 0.75, which start sluggishly and overshoot a mid-air reversal by 28 percent. |

### 13.2 Discrepancies between the audits or the brief and the base commit

Each was checked against `origin/main` at the base commit.

| # | Claim | Measured | Effect on this document |
| --- | --- | --- | --- |
| 1 | `3d/entries` is about 712 code lines and critical | 308 | Not treated as a hotspot |
| 2 | — | `3d/draw` is at 697, closer to failure than `shell/start` at 693 | `H-12` splits it |
| 3 | — | `create-automata/template-3d/public` is at 691 and was not listed | `H-16` runs before any starter change |
| 4 | `art/pixels` is about 1,619 lines behind a carve-out | The script reports `pixels` 654, `pixel-edges` 500, `pixel-maths` 467, total 1,621 | `H-01` replaces the carve-out and moves the files in one change |
| 5 | `packages/cloth` has a strict 400-line budget | Written rule only. The script ignores the package name | `H-01` makes it a failing check |
| 6 | `packages/characters/src/garment-sew/support.ts` | Does not exist. `support.ts` is in `garment-support/`, `collar.ts` in `garment-sew/` | Paths corrected throughout |
| 7 | `createFirstPersonCamera` as an existing wrapper | Does not exist. `camera-modes/index.ts` exports only shoulder functions | New in `V-05` and `V-09` |
| 8 | The lean spring uses a speed of 3 | It uses `floating.hoverFrequency`, whose default is 3 | Recorded in 3.9 |
| 9 | Stages can respect the shake-strength slider | `SimulationHost` has no such field | `D-03` adds it |
| 10 | The adapter is where 3D shake belongs | The starter and the sample draw shots without the rig or the adapter | Shake is applied in the stage, to the one shot it draws (3.7) |
| 11 | Core can slerp | Core has only `multiplyQuaternions` | `D-02` adds it |
| 12 | Grounded after 4 frames | 3D default is 4, 2D default is 2 | Note R14 |
| 13 | Hair frequency curve `lerp(14, 3, t^0.75)` | A fractional power is a forbidden operation | Replaced by a piecewise-linear table through the four given points |
| 14 | A Three.js listener regression exists to extend | `packages/cloth/tests` has no listener test | `C-04` adds the first one |
| 15 | The starter copies 11 fields | It lists 10 nested fields after spreading the root | Wording corrected. The copy is deleted either way |
| 16 | Capsule supports are wired into `packages/cloth` | Not on the base commit. It is an in-flight item | Track 2 is specified against the tree after it merges |
| 17 | The 2D camera can take a rolled shake | `Camera2D` is `{ position2D, zoom }` | Note R19 |
| 18 | `F19`'s container packer in `world-builder` is the only duplicate | `packGlb` is already used by three other writers | `H-17` is a one-site adoption |
| 19 | A shared `PoseFrame` exists or is named in a finding | Neither | Dropped (note R13) |
| 20 | `physics` cannot hand the rig a capsule target without a new dependency | `packages/physics` already depends on `packages/3d` | `capsuleCameraTarget` lives in `physics`. The rig asks registered sources |
| 21 | Legacy exports can be tagged `@deprecated` | `tests/no-shims.test.ts` fails on any such tag under `packages/*/src` | Plain-prose legacy notes (3.9) |
| 22 | A new 3D-only export should end in `3D` | `tests/dimension-names.test.ts` rejects a `3D` suffix with no pair and no collision | `capsuleCameraTarget`, `syncCapsuleFigure`, `followTarget` (5.13, 6.4) |
| 23 | The collider pool can have its own file | `tests/package-boundaries.test.ts` allows the spring-bone library in `springbone.ts` only | The pool stays in that file (4.6) |
| 24 | Shaking the matrices shakes the frame | `present()` also passes the shot to `graph.draw` | One drawn shot for both (3.7) |
| 25 | `yaw` and `pitch` of the camera state can become state objects | Callers read them as numbers in degrees | They stay numbers. The states sit beside them (6.4) |
| 26 | An initial response of 1 follows steady motion without lag | The lag is `dampingRatio * (2 - initialResponse) / (TAU * f)` per unit of speed | 2 where no lag is wanted (3.3) |
| 27 | The locked hair curve runs as authored at one step per tick | Its root and upper-mid rows are above their ceilings of 4.15 and 5.62 Hz | Four substeps (4.6) |
| 28 | Moving `pixels/unfake` touches only that folder | Four other files name the path | Listed in 7.1 |
| 29 | `figure-draw/deform` has room for the token | 693 lines after PR #711 | The overlays split is mandatory (4.7) |

### 13.3 Method note

Repository files were read from `origin/main` with `git show`, `git ls-tree` and `git grep`. Line counts and a small number of multi-file searches used a `git archive` extraction of the same commit in a temporary directory outside the repository, with the repository's own budget script run against it. The bytes are those of the base commit. The working checkout was not modified. Line numbers and file contents added in this revision were read from the same commit. Facts about PR #711 and PR #712 were not read from a merged tree. They come from the independent technical review of those branches and are marked "after PR #711" or "after PR #712".

### 13.4 Questions the gate should answer

1. Do the choices in 13.1 stand, in particular R3, R9, R11, R17, R21, R24 and R27?
2. Is the default jump arc of section 5.6 approved after the checklist in 11.5?
3. Is the hair motion of the Keeper and the Watchman approved, so the motion record and the retirement of the legacy solver can proceed?
4. Do the deferrals in 8.2 stand, or should any move ahead of the look-parity work after the gate?
5. Are the mockups for the field-of-view and head-bob settings rows approved, so the rows can follow `V-09` (note R24)?
6. Has every item of section 11.5 been signed off by the owner and by an independent design reviewer, from attached clips?

### 13.5 Review dispositions

Two independent reviews read the first draft: a technical and architecture audit, and a game-feel, camera and hair design review. Every finding was applied. None was declined.

**Technical review.**

| # | Finding | Where it landed |
| --- | --- | --- |
| A1 | `@deprecated` tags fail `tests/no-shims.test.ts` | Plain-prose legacy notes: 1.2 L4, 2.4 N16, 3.6, 3.9, 6.4 |
| A2 | Three unpaired `3D` exports fail `tests/dimension-names.test.ts` | `capsuleCameraTarget`, `syncCapsuleFigure`, `followTarget`: 2.4 N17, 5.13, 6.4, 6.6, 6.10 and every unit table |
| A3 | `FollowLookCamera.yaw` and `.pitch` must stay numbers in degrees | 6.4, with `yawState` and `pitchState` beside them |
| A4 | Shake wiring in the 3D stage | `cameraShake(renderer)` sampled in `display.prepare`: 3.5. One `drawnShot` for `matricesForShot` and `graph.draw`, unshaken listener and lights, card frames and photo mode skipped: 3.7 |
| A5 | Determinism and repeated-constant guards | `ticksPerSecond` in 6.2. Every `**` and the inverse trigonometric calls forbidden, core `clamp` required: 2.4 N3, 3.3, 9.1 |
| A6 | The `art` vendor move touches four more files | 7.1, 2.4 N10, 11.1 |
| A7 | Compatibility with PR #711 and PR #712 | 4.11 gathers it. `poseBodyColliders` in 4.6. Pool inside `springbone.ts` in 4.6. Mandatory overlays split in 4.7. `colliders` on the lattice in 4.7. Baselines in 2.2 and 2.3 |
| A8 | Verification artefacts | `CHANGELOG.md` digest, `docs/api/*.md`, `states.snap`, feature map: 11.1 |
| A9 | Static server without new surface | `tools` hardened in place, conformance test in `tests/`: 7.5, 8.1, 8.2, note R12 |
| A10 | Test migrations for the two format changes | `PHY-35` and `PHY-36` in 5.5. Shoulder camera tests, the saved-state fixture and `states.snap` in 6.3 |
| A11 | Drop the `PoseFrame` unit | 7.10, note R13. 65 units, `H-20` renumbered |
| A12 | A 13-pull-request plan over 7 waves | 10.2 to 10.5 |

**Design review.**

| # | Finding | Where it landed |
| --- | --- | --- |
| B1 | Hair substeps and the stability ceiling | 3.3 (ceiling, table, test), 4.6 (4 substeps), 2.4 N19 |
| B2 | Galilean-invariant hair stepping | 4.6, note R21 |
| B3 | Linear blend along a strand | 4.4 |
| B4 | Strand parameter normalised by guide length | 4.3 (`strandArc`), 4.4 |
| B5 | Roots slide on the scalp, hat and collar protection | 4.3 (`normal`, `cap`), 4.4, 4.6 |
| B6 | Bound on summed noise and kick, and the shell's covering scale | 3.5, 3.6, 3.7, risk K7 |
| B7 | An initial response of 2 for no steady lag | 3.2, 3.3, 3.9, 6.3, 6.5 stages 5 and 8 |
| B8 | Direct pointer look in first person | 6.3, 6.5, 6.7 |
| B9 | Noise speed of 18 | 3.5, 3.6, note R2, risk K6 |
| B10 | Rotational shake in first person, generic shot fields, pull-back as a mode change | 3.7, 6.4 (`switchFollowLookMode`), 6.6, 6.7, note R25 |
| B11 | Reduced-motion ladder test | 3.6, note R1 |
| B12 | Air damping and grounded start | 5.5, 5.7, note R30 |
| B13 | Braking reads instant support | 5.3, 5.7 |
| B14 | Facing finishes a flick turn | 5.8 |
| B15 | Stair descent | 5.5 (`landAirTicks = 4`), 5.9 |
| B16 | 2D keeps its jump | 5.5, 5.6, note R17 |
| B17 | Speed-scaled steps and a stride-locked bob | 5.5, 5.12, 5.13, 6.7, note R4 |
| B18 | Landing dip as an impulse, 0.10 m in first person, one source of truth | 6.3, 6.5, 6.7, note R23 |
| B19 | Eye height, neck pivot, headwear masking, distance-keyed visibility, field of view, turn roll | 6.7, 6.6 (`eyeHeight`), notes R24 and R28 |
| B20 | Sign-off matrix | 11.5 |
