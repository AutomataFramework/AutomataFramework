# Step 16, M3: physics, the floating capsule, the pose solver and worlds

This spec covers the third 3D milestone, **M3**: roadmap rows `16`, `16a`, `16a-t`, `16-t1`, `16b` and `16c`
([roadmap, 3D](../roadmap-details.md#3d)). It is ready for an independent spec audit. Cameras (`17` to `19`),
cutscenes (`20`) and Beautify are out of scope and are named only where M3 leaves them a hook.

Base: `main` at `da7f9074203eb11bd3f405c51fabe9a1152b2763`, which holds the audited
[M1 spec](2026-12-20-step-15-3d-stage-surfaces-look-scene-design.md). Reference: the saved implementation of #72 at
`8218c93f3fddd8d3fdbbc646a47f296210af27b7`, read with `git show`, never checked out. M3 ports only what each row needs.

The owner's standing rule is that design questions are asked before a spec is written. This spec was written under
the overnight approval, so its questions are answered here and listed for the owner in
[Decisions taken under overnight auto-approval](#decisions-taken-under-overnight-auto-approval). Five are for the
owner to confirm: D1 before M3-1 merges, D8 before M3-4's numbers are called final, D12 and D13 before M3-7, and D16
with M3-9. None of them stops a unit from being built on the decision as written.

## Outcome

A 3D game can have a physical world. It loads Rapier only when it asks for physics, describes bodies, shapes, layers
and sensors in code or in the scene file, and gets the same result from both. The world steps with the game's tick and
is saved, replayed, rolled back and released with the game. A floating capsule walks, jumps and lands on it. World
play pieces (checkpoints, doors, danger, weak gravity, falling off, footsteps, dust, rumble) run on its areas. A
procedural pose solver plants feet, reaches, looks and grips, over a clip or alone. A world is one `environment3D`
description compiled into drawn pieces, colliders, regions, routes and the full map. A game without physics loads no
Rapier, and a 2D game downloads none of it.

## What was checked

Checked on 2026-12-20 against the repository at the base commit, the saved #72 commit, the npm registry and the
public repository `wheresryan22/anatomy` read through the GitHub API. Nothing was installed or run from either.

### This repository

| Fact | Where |
|---|---|
| A context has `parts: Map<symbol, unknown>` and `partOf(key, make, target)`; `release` clears it. There is no `step`, `save`, `load` or `stop` list yet: that is M0's | `core/src/features/context/context.ts` |
| `State` already has a slot for physics: `physics: unknown`, `null` in a new game | `core/src/features/game/game.ts` |
| Core has no sine, cosine or arctangent of its own. `Math.sin` and its kin are used seven times under `core`, `extensions` and `2d` | a search of `packages/*/src` |
| Core has `clamp`, `lerp`, `ticksFromSeconds`, `ticksPerSecond`, `moveToward2D`, `checkpoint`, `rumble`, `playSound(id, { volume, position2D, ... })`, `setFlag`, `setQuality` | `core/src/index.ts`, `audio/queue.ts`, `haptics/feedback.ts` |
| `findRoute(from, to, neighbours, { estimate, limit })` is a whole-number search; costs are whole numbers of 1 or more; the limit is 4,096 opened places | `extensions/src/features/paths/search.ts`, 86 lines |
| `Blockers` is `{ version, closed }`, with `createBlockers`, `setBlocker`, `createPathMap(file): PathMap` (`places`, `positions2D`, `route`) | `extensions/src/features/paths/map.ts` |
| The `paths` entry exports `findRoute`, `graphNeighbours`, `createPathMap`, `createBlockers`, `setBlocker`, `createWalk`, `requestRoute`, `followRoute2D` and the types `Blockers`, `PathMap`, `Route`, `Walk`, `PathsFile` | `extensions/src/entries/paths.ts` |
| A `paths` file is a grid or a graph of at most 4,096 places; a graph place is `{ id, position2D }` and an edge `{ from, to, cost, blocker?, oneWay? }` | `extensions/src/features/paths-schema/schema.ts` |
| A `map` file names a `picture` or a `paths` file. With a graph, every map place id must be a graph place id. A place may carry `travel` | `extensions/src/features/maps/schema.ts` |
| `Life.respawn` is `{ level, position2D }`; `hurt`, `kill`, `reachCheckpoint`, `useDoor`, `completeGoal` and `finalDone` are exported; a door waits `doorWaitTicks`, one second | `extensions/src/features/{life,levels,goals}/` |
| A brain reads facts in the rule memory named `brain.<id>.<fact>` | `extensions/src/features/brains/brains.ts` |
| Line budgets today: `extensions/paths` 299 of 300, `extensions/maps` 242 of 250, `extensions/rest` 247 of 250, `core/helpers` 392 of 450, `core/input` 745 of 750, `core/rest` 1,751 of 2,100, `tools` 2,558 of 3,000 | `bun scripts/check-line-budgets.ts` |
| The tools find the extensions catalog only in `@automataframework/extensions` | `tools/src/features/check/extensions.ts` |
| The layer test knows the entry files `index.ts`, `bin.ts`, `browser.ts`, `vite.ts`, `kinds.ts`, `kit.ts` and `live.ts` | `tests/lib/layers.ts` |
| A cross-file check is a `LinkCheck`: `{ kind, locate(file, lineOf), problems(content) }` | `core/src/features/extensions/extensions.ts` |
| The starter ships agent skills under `.agents/skills/` | `create-automata/template/.agents/skills/` |

### The saved implementation (#72)

`packages/physics` was two features, `world` and `query`, 164 lines in all, with
`@dimforge/rapier3d-deterministic-compat` at exactly `0.21.0` as a runtime dependency. It made one Rapier world a
context, stepped it after `update` through core's parts list, and wrote the world's snapshot into `state.physics` as
base64 text. It had boxes only, no layers, no sensors, no scene data and no capsule. M3 keeps its idea and drops
every rule it broke:

| In #72 | In M3 | Rule |
|---|---|---|
| `let loaded` and `let ready` at module level | `loadPhysics3D()` returns the engine and the game hands it to `startPhysics3D`. No file under `packages/physics/src` or `packages/worlds/src` has a module-level `let` or `var`, or a module-level `Map`, `Set` or array that is written to | per-context parts, no singletons |
| A `pieces` map of collider numbers to ids, kept outside the state, so it was empty after a load | the id tables are saved with the snapshot | saves and replays stay exact |
| `loadPhysics`, `startPhysics`, `physicsWorld`, `addBox`, `bodyAt`, `bodySpeed`, `sceneQuery` | `loadPhysics3D`, `startPhysics3D`, `addBody3D`, `bodyPosition3D`, `bodyVelocity3D`, `worldQuery3D`. The raw Rapier world is not handed out | a name with a 2D and a 3D form says which |
| `Point = readonly [number, number, number]`, `at`, `size`, `rise` | `Vector3D`, `position3D`, `size3D`, `rotation3D` | full words, `3D` |
| `Hit`, `SceneQuery`, `castRay`, `castShape` in core | `WorldHit3D`, `WorldQuery3D` with `ground`, `sweep`, `sight`, `areasAt` | the same |
| `core/src/lib/trig.ts` with `sin`, `cos`, `atan2` and locals `x`, `r`, `n`, `y`, `x2` | `core/src/features/angles/` with `sine`, `cosine`, `arcCosine`, `angleOf` and whole-word locals | full words |
| locals `w`, `h`, `d`, `dx`, `dy`, `dz`, `desc`, `own` | `width`, `height`, `depth`, `offset`, `description`, `live` | full words |
| one package, no parts | features with their own budgets from the first commit | feature-level budgets, never one package number |
| `packages/3d` depended on `@automataframework/physics` | `packages/3d` never imports it; cameras and the solver ask through a type in core | a game without physics loads no Rapier |

Nothing in M3 reads TOML or uses `defineKind`. Content is JSON checked by a Zod schema, or the same data in code.

### The Rapier package

| Fact | Evidence |
|---|---|
| Package and version | `@dimforge/rapier3d-deterministic-compat` `0.21.0`, the version #72 pinned and the registry's `latest` on 2026-12-20 |
| Licence | Apache-2.0, from the registry |
| Size | 15,125,817 bytes unpacked. The `-compat` build carries its WebAssembly inside its JavaScript, so it needs no bundler plugin |
| What #72 proves works at this version in `bun test` | `RAPIER.init()`, `new World(gravity)`, `world.timestep`, `world.step()`, `world.takeSnapshot()`, `World.restoreSnapshot(bytes)`, `world.free()`, `castRay` and `castShape` with a filter |
| What M3 uses beyond that | collision groups, sensors, `gravityScale`, locked rotations, kinematic bodies, a collider switched off and on, pairs that overlap a sensor, and the colliders that hold a point. M3-1 reads each name from the package's own type file at `0.21.0` before use, and takes the package's name where it differs. The names are not quoted here because they were not checked |

### Anatomy

`wheresryan22/anatomy` is MIT, at `1482e8469b0a9e0d8cc18ea2740a01423d29ae80` on 2026-12-20. It is an agent skill
(`SKILL.md`, example build scripts and their outputs) for drawing a machine from many small named parts. It is not a
mesh library and has no npm package. So M3 takes its way of working, not its code: a hard-surface piece is a short
list of small solid parts an agent can write from a plain request (D12).

## What M3 builds on

Three earlier milestones own the seams M3 uses. M3 changes none of their meaning. If one lands a seam under another
name, the first M3 unit that uses it takes that name and nothing else in this spec changes.

**M0 (Pre-15), not on `main` at the base commit.**

- **The parts registry in core, per context.** A part is `{ step(state), save(state), load(state), stop() }` added
  under a name with `addPart(name, part)`. Core calls `step` after the game's `update` in `tick`, `save` in
  `serialize` before the state becomes JSON, `load` in `restoreState` (a save, a replay's start and a rollback),
  and `stop` in `reset` and `release`. Adding a name again stops the old part first.
- `Stage`, `OpenStage` (both in the `dimensionFree` list), `FrameStats` and the one `toPage` are used by M1, not by
  M3. They are named so the audit can see M3 adds no stage member.

**M1 (step 15), specified and not built at the base commit.**

| From M1 | Unit | Used by |
|---|---|---|
| `Vector3D` and its sums in core | M1-1 | everything |
| `Matrix4`, `Quaternion3D` and their sums in `@automataframework/3d/scene` | M1-1 | physics, the solver, worlds |
| `drawBox3D`, `drawPlane3D`, `drawCapsule3D`, the `owner` option | M1-1 | the fixtures, `effects` |
| `Model3D`, the `model3D` asset, `drawModel3D` | M1-2 | crafted pieces, mesh colliders |
| `surface3D`: `"surface": "mesh"` or `"splat"`, solid splats in the shared colour, depth and owner targets | M1-3 | soft pieces and figures in a world |
| `readTargets3D()`, depth packed into `RGBA8` | M1-1 | the depth-order tests of a world |
| `automataLook3D` | M1-4 | the pictures shown in pull requests |
| a place is `Vector2D` or `Vector3D` for hints, marks and sounds | M1-5 | footsteps and checkpoint sounds at a `position3D` |
| `scene3D`, `sceneKind3D({ components })`, `resolveScene3D`, `ResolvedScene3D`, `SceneState3D`, `changeObject3D`, `writeScene3D`, `region`, `tags` | M1-6 | scene bodies, areas, a compiled world |

M3 hands M1 the components its D11 left a door for: `body3D`, `region3D`, `area3D` and `start3D`.

**M2 (`15a` and `15-bake`), specified in pull request #353 and not merged at the base commit.** M3 uses these,
by the names that spec gives them:

| From M2 | Unit | Used by |
|---|---|---|
| `PoseLayer3D = (local: LocalPose3D, rig: Rig3D, root: Matrix4) => void`, `LocalPose3D`, `Rig3D`, `poseFigure3D`, `jointWorld3D` | M2-2 | the pose solver, which is one more layer |
| `stepFigures3D(world, more)`, whose `more` hands in layers after the clips | M2-3 | how a game runs the solver |
| the trait `pose3D` (`root` and `matrices`), `placeFigure3D` | M2-2, M2-3 | the capsule's place becomes a figure's `root` |
| the 22 landmark joint names of `humanoidBoneNames3D` | M2-1 | the chains the solver looks for |
| bendy and `bendyFull`, the figures written in code by `tests/lib/figure-fixture.ts`; a figure drawn on both backends | M2-1, M2-4 | the solver's tests and its fixture |

Only M3-12 uses them. It waits on M2-2 (which waits on M2-1) and on M2-4 (which waits on M2-3), and never on M2-8,
the owner-gated final figures. It adds no field to `pose3D` and writes none of its matrices itself.

## Design

Patterns are named from Game Programming Patterns and the Gang of Four where one fits. The owner's rule asks each
step to name its patterns of all three kinds:

| Kind | Pattern | Where |
|---|---|---|
| Software design | Adapter, Memento, Builder, Strategy | `worldQuery3D` onto Rapier; the snapshot in the state; `compileEnvironment3D`; M1's `surface3D` choosing how a piece draws |
| Software architecture | Ports and Adapters, Layered, Plugin | `WorldQuery3D` in core with its adapter in physics; the parts tables; components and kinds handed in by the packages a game uses |
| Game programming | Update Method, Dirty Flag, Service Locator, Type Object | the part's `step`; one snapshot a tick; the world found through the context; an area's `kind` |

### Packages and what a game pays

Two packages are new, both MIT.

| Package | Entries | Runtime `dependencies` | `peerDependencies` | `devDependencies` |
|---|---|---|---|---|
| `@automataframework/physics` | `.` (Rapier), `./kinds` (Node-safe, no Rapier) | `@automataframework/core`, `@automataframework/3d`, `zod`, `@dimforge/rapier3d-deterministic-compat` at exactly `0.21.0` | none | the workspace's `typescript` pins only |
| `@automataframework/worlds` | `.` (Node-safe, no Rapier), `./play` (uses physics) | `@automataframework/core`, `@automataframework/3d`, `@automataframework/extensions`, `zod` | `@automataframework/physics`, optional | `@automataframework/physics` from the workspace, for its own tests, and the same `typescript` pins |

`zod` is at the pin the other packages use. No other package gains a dependency of any kind. Rapier is the one new
third-party package in M3 (D1).

Physics is an optional peer of worlds, as the shell is of `extensions`. A game that only routes, maps or compiles a
world installs no Rapier, which is 15 MB unpacked. A game that imports `@automataframework/worlds/play` installs
physics itself, and `automata check` says so when it does not. The main entry of worlds takes only types from
`@automataframework/physics/kinds`, with `import type`, so it runs with physics absent.

**Why two packages and not folders in the ones that exist** (D2, D10). The dependency arrows decide it.
`extensions` depends on core alone, and must not come to depend on the 3D package or on physics, or every 2D game
that uses a step 14 piece would install both. The 3D package must not depend on physics (PHY-4), or every 3D game
would load Rapier. World play needs step 14's pieces, the scene file and physics at once, so it can sit in none of
the three. It sits above them. Budgets point the same way: `extensions/rest` has three lines left.

What each import costs, held by tests (PHY-3 to PHY-7):

- `@automataframework/physics` is the only package that lists or imports Rapier. Its `./kinds` entry reaches the
  schemas and plain types and no file that imports Rapier.
- From `@automataframework/3d`, physics and worlds import only `@automataframework/3d/scene`, M1's Node-safe entry.
- `@automataframework/3d`, core, the shell, `2d`, `extensions`, `rooms` and `art` never import physics or worlds.
- `@automataframework/worlds` reaches physics only as types from `./kinds`. `@automataframework/worlds/play` may
  import physics itself, because world play and doors move bodies.
- The tools import `@automataframework/physics/kinds` and `@automataframework/worlds`, found beside the game as M1's
  3D check file finds `@automataframework/3d/scene`.

So a 3D game with no physics, a 3D game that only routes and maps, and every 2D game load no Rapier.

Core gains three Node-safe things:

- **`features/angles/`**: `sine`, `cosine`, `arcCosine` and `angleOf(y, x)` from `+`, `-`, `*`, `/` and
  `Math.sqrt` only, with `Math.round` to fold an angle into one turn and the constant `Math.PI`: #72's series with
  whole-word names. Those operations give the same bits in every engine, and
  `Math.sin` may not, so every angle that moves play comes from here (D3).
- **`features/maths/spring.ts`**: the one smooth-follow spring (part 39), below.
- **`features/world-query/`**: the type every asker of the world uses (Ports and Adapters). Core holds the port,
  physics holds the one adapter, and cameras, the solver and world play take a `WorldQuery3D` as a parameter.

```ts
export type WorldHit3D = {
  distance: number
  position3D: Vector3D
  normal3D: Vector3D
  /** The id of the body that was hit, and the ground name of the shape that was hit. */
  body: string
  ground: string
}
export type WorldAsk3D = { mask?: readonly string[]; skip?: readonly string[] }
export type WorldQuery3D = {
  /** Straight down from a place, at most `reach` far. */
  ground(position3D: Vector3D, reach: number, ask?: WorldAsk3D): WorldHit3D | null
  /** A ball of `radius` moved from one place to another. */
  sweep(from3D: Vector3D, to3D: Vector3D, radius: number, ask?: WorldAsk3D): WorldHit3D | null
  /** The first thing between two places, or null when one sees the other. */
  sight(from3D: Vector3D, to3D: Vector3D, ask?: WorldAsk3D): WorldHit3D | null
  /** The ids of the sensors that hold a place, sorted. */
  areasAt(position3D: Vector3D): string[]
}
```

### Physics (`16`)

#### Units

Lengths are metres, masses kilograms, times seconds, and y is up. Gravity is 9.81 down unless the game says
otherwise. The world steps once a tick with a step of `1 / ticksPerSecond`. A rotation is a `Quaternion3D`. Settings
that a person writes take degrees and degrees a second; code turns them into a sine and a cosine with core's
`angles`. A speed is metres a second and an impulse changes a speed directly, so no setting depends on a body's mass.

#### Loading and starting, with no module state

```ts
loadPhysics3D(): Promise<PhysicsEngine3D>
startPhysics3D(engine: PhysicsEngine3D, settings?: PhysicsSettings3D): void
```

`loadPhysics3D` waits for Rapier's own start and returns an opaque engine. The game awaits it once before it starts
and hands it to `startPhysics3D` from `init`. `startPhysics3D` makes this context's world, keeps it with
`partOf(key, ...)` under a symbol physics owns, and adds the part `physics3D`. A call with no world says: "Physics
has not started. Call startPhysics3D(engine) in the game's init." Two games on a page may share one engine. Each has
its own world.

#### The part (Update Method, Memento)

| M0 calls | The part does |
|---|---|
| `step`, after `update` in `tick` | steps the world once, then calls the touches feature, which works out the touches |
| `save`, in `serialize` | writes `state.physics` |
| `load`, in `restoreState` | frees the live world, then restores the snapshot and the tables from `state.physics` |
| `stop`, in `reset` and `release` | frees the world and forgets it. Calling it twice is safe |

```ts
type SavedPhysics3D = {
  format: 1
  /** The Rapier snapshot as base64 text. */
  snapshot: string
  /** Body id to Rapier's number, and collider id to Rapier's number. */
  bodies: Record<string, number>
  colliders: Record<string, number>
  /** Sensor and body pairs that overlapped after the last step, sorted, and this step's changes. */
  inside: [string, string][]
  touches: PhysicsTouch3D[]
}
```

The M0 part and `startPhysics3D` are a feature of their own, `part`, above `world`, `bodies` and `touches`, so the
layers hold: `world` owns the live Rapier world and the id tables and knows nothing of touches, `touches` reads the
world, and `part` calls both in order. The lists `inside` and `touches` are the touches feature's, kept on the live
world's record, and `part` writes them into `SavedPhysics3D` beside the snapshot.

The codec is #72's, in `snapshot`: bytes to text in chunks of 32,768 through `btoa`, and back through `atob`, the
same in browsers, Node and Bun. `save` writes nothing new when the world has not stepped or changed since the last
`save` (Dirty Flag), so a state serialised twice in one tick takes one snapshot.

`load` given a state whose `physics` is `null` (a save from before physics started) leaves the world as `init` made
it. `load` given another `format` refuses the save with core's plain-words sentence for a save it cannot read.

Every Rapier object that owns WebAssembly memory is freed in exactly one of three places: `load`, `stop`, and a
second `startPhysics3D` in the same context. The engine counts live worlds on itself, and
`physicsStats3D(engine)` returns `{ worlds }` for tests and the debug window.

#### Bodies, shapes, layers, masks and sensors

One shape of data, in code and in the scene file:

```ts
export type BodyDescription3D = {
  type: 'fixed' | 'dynamic' | 'kinematic'
  shapes: ShapeDescription3D[]
  velocity3D?: Vector3D
  lockRotation?: boolean
  gravityScale?: number
}
export type ShapeDescription3D = (
  | { shape: 'box'; size3D: Vector3D }
  | { shape: 'sphere'; radius: number }
  | { shape: 'capsule'; radius: number; height: number }
  | { shape: 'cylinder'; radius: number; height: number }
  | { shape: 'hull'; points3D: Vector3D[] }
  | { shape: 'mesh'; model: string }
) & {
  position3D?: Vector3D
  rotation3D?: Quaternion3D
  layer?: string
  mask?: string[]
  sensor?: boolean
  friction?: number
  bounce?: number
  density?: number
  ground?: string
}
```

- A body has a string id. The game keeps ids in its state and never a Rapier number.
- `capsule` and `cylinder` stand along y; `height` is the whole height. `hull` is the convex shape round 4 to 64
  points. `mesh` is the triangles of a `model3D` asset, for fixed bodies only. It joins the union in M3-7 and is
  refused before that.
- **Layers.** A game names up to 16 layers. A shape is in one `layer` and meets the layers in its `mask`. Two shapes
  meet when each one's layer is in the other's mask. Left out, `layer` is `world` and `mask` is every layer.
- **Sensors.** A shape with `sensor: true` stops nothing and reports what overlaps it. `ground` names what a shape
  is made of, for footsteps: any name, `default` when left out.
- Defaults: friction 0.5, bounce 0, density 1,000 for a dynamic body.

```ts
addBody3D(id: string, description: BodyDescription3D, position3D: Vector3D, rotation3D?: Quaternion3D): void
removeBody3D(id: string): void
bodyPosition3D(id: string, into?: Vector3D): Vector3D
bodyRotation3D(id: string, into?: Quaternion3D): Quaternion3D
bodyVelocity3D(id: string, into?: Vector3D): Vector3D
setBodyVelocity3D(id: string, velocity3D: Vector3D): void
placeBody3D(id: string, position3D: Vector3D, rotation3D?: Quaternion3D): void
setBodyGravityScale3D(id: string, scale: number): void
setShapeEnabled3D(body: string, shape: number, enabled: boolean): void
touches3D(): readonly PhysicsTouch3D[]
worldQuery3D(): WorldQuery3D
```

An id used twice, an unknown id, an unknown layer and a seventeenth layer each throw one plain sentence with the fix.

**Touches.** After each step the part lists, for each sensor in the order it was added, the bodies whose solid
shapes overlap it and pass its mask. It sorts the pairs by sensor id then body id and compares them with the last
list. `touches3D()` gives `{ area, body, phase }` with `phase` one of `enter`, `stay` or `leave`. Both lists are in
`state.physics`, so a load in the middle of an overlap gives `stay` next, never a second `enter`.

**Queries.** `worldQuery3D()` is the adapter onto Rapier. `ground` and `sight` are rays and `sweep` is a ball.
None of them sees a sensor. `areasAt` sees only sensors. `mask` limits the layers asked and `skip` leaves bodies out
by id. A hit's `normal3D` has length 1 and its `ground` is the hit shape's.

#### Settings, in code and in JSON

```json
{
  "format": 1,
  "id": "physics",
  "kind": "physics3D",
  "gravity3D": { "x": 0, "y": -9.81, "z": 0 },
  "layers": ["world", "characters", "things", "areas", "sectors"]
}
```

It is a config file (`public/config/`). In code the same object goes through `physics3D(data)`, which checks it with
the same schema and returns it, as M1's `scene3D(data)` does. `world` is always a layer and is added when left out.

#### Bodies in the scene file

M1's scene objects take components. Physics hands in two, `physicsComponents3D = { body3D, region3D }`. Two
objects of a scene:

```json
[
  {
    "id": "wall",
    "model": "wall-slab",
    "components": {
      "body3D": { "type": "fixed", "shapes": [{ "shape": "box", "size3D": { "x": 4, "y": 3, "z": 0.4 } }] }
    }
  },
  {
    "id": "tripwire",
    "region": { "shape": "box", "size3D": { "x": 4, "y": 3, "z": 0.4 } },
    "components": { "region3D": { "layer": "areas", "mask": ["characters"] } }
  }
]
```

- `body3D` is a `BodyDescription3D`. The body's id is the object's path, and its place and turn are the object's
  world matrix. The object's scale multiplies each shape's sizes. A scale that is not the same on all three axes is
  refused for a `sphere`, a `capsule` and a `cylinder`, with the object's id and the fix.
- An object with M1's `region` becomes a fixed sensor whose id is the object's path: the passable trigger. `region3D`
  is optional and sets its `layer` and `mask`. Left out, the layer is `areas` when the game has one, else `world`.
- `addSceneBodies3D(resolved, options?: { grow?(object): number })` adds them. It is safe to call again (Make
  Operations Idempotent): an object already added is moved when its world matrix changed and left alone otherwise,
  and one that is gone is removed. So "move a parent, reload" moves its colliders too. `grow` scales a region, for
  fair shapes.

The same wall and tripwire written with `addBody3D` in code and read from the scene file give the same world: the
same body numbers, the same snapshot and the same state hash (PHY-15).

### The floating capsule (`16a`)

A character is a dynamic capsule that never touches the ground. A spring holds it a set height over what rays find
under it, so steps, kerbs and slopes need no special case. It is the old template's floating system
(`s_floating_system.gd`, `c_floating_component.gd`, `rs_floating_settings.gd`) on Rapier.

```ts
addFloatingCapsule3D(id: string, position3D: Vector3D, settings?: FloatingSettings3D): FloatingCapsule3D
updateFloatingCapsule3D(capsule: FloatingCapsule3D, settings?: FloatingSettings3D): void
capsuleFeet3D(capsule: FloatingCapsule3D, into?: Vector3D): Vector3D
```

`FloatingCapsule3D` is plain JSON in the game's own state (the body's id, `grounded`, `steadyFrames`,
`slopeNormal3D`, and the movement fields below), so core saves, hashes and replays it. The game calls
`updateFloatingCapsule3D` from `update`, before the part steps the world.

**The rule, each tick.** It is the template's, with its names turned into whole words:

1. **Rays.** Five rays go straight down from the capsule's centre: one in the middle and four on a ring of
   `rayRing` round it, along world x and z. Each is `rideHeight + reach` long, with
   `rideHeight = height / 2 + hoverHeight`, and asks the layers in `groundMask`.
2. **No hit.** The capsule is in the air. Nothing is added, `steadyFrames` becomes 0 and `grounded` false.
3. **The nearest hit sets the height, the hits' average the slope.** `error = rideHeight - nearest distance`.
   `slopeNormal3D` is the hits' normals added and brought to length 1, and `along` is the body's speed along it.
4. **A ledge.** With `share = 1 - hits / 5`, the two tolerances grow when few rays hit:
   `heightRoom = heightTolerance + edgeSlop * share` and `speedRoom = settleSpeed + edgeSpeedBonus * share`. The
   capsule is held when `error >= -heightRoom` and `along <= speedRoom`. With a hit and `error >= -heightRoom` it is
   also held up to `edgeExtraSpeed` faster. So one ray still on a ledge keeps the capsule up.
5. **The spring.** While `along > settleSpeed` the capsule is rising, as in a jump, and nothing is added. Otherwise,
   when `|error| <= heightRoom` and `|along| <= speedRoom`, the speed along the normal is removed: the capsule is
   settled and does not move at all. Otherwise the speed along the normal changes by
   `(rate * rate * error - 2 * dampingRatio * rate * along) * step`, with
   `rate = 6.283185307179586 * hoverFrequency`. That is `springToward`'s own sum, with `bounce = 1 - dampingRatio`.
6. **Limits.** The speed along the normal is kept between `-maxDownSpeed` and `maxUpSpeed`.
7. **Gravity.** While the capsule is held, the world's pull on it is cancelled in the same tick, so it rests at
   `hoverHeight` and not below it. This line is M3's: the template's body was moved by hand and ours is dynamic.
8. **On the ground.** A tick is steady when the capsule is held. `steadyFrames` counts steady ticks in a row, and
   `grounded` becomes true at `groundedFrames`, 4, and not before.
9. **Leaning.** The lean (below) follows the slope only when `leanRays`, 2, or more rays hit.

| Setting | Default | From | Meaning |
|---|---|---|---|
| `hoverFrequency`, `dampingRatio` | 3, 1 | the template | the spring: cycles a second, and 1 for no bounce |
| `heightTolerance`, `settleSpeed` | 0.12, 0.6 | the template | settling |
| `edgeSlop`, `edgeSpeedBonus`, `edgeExtraSpeed` | 0.25, 0.4, 0.25 | the template | the ledge hold |
| `maxUpSpeed`, `maxDownSpeed` | 20, 30 | the template | limits along the normal |
| `leanRays` | 2 | the template | hits before a lean |
| `groundedFrames` | 4 | the template | steady ticks before `grounded` |
| `radius`, `height` | 0.3, 1.2 | M3 | the capsule |
| `hoverHeight` | 0.5 | M3 | the gap under it |
| `rayRing`, `reach` | 0.2, 0.35 | M3 | the ring's radius, and how far past the ride height a ray looks |
| `groundMask` | `["world"]` | M3 | what counts as ground |

The template's numbers were read from its settings file on 2026-12-20 (D8). Its `hover_height` is not taken: it
measures from its own ray nodes, which M3 does not have. Its `fall_gravity` is not taken either: gravity is the
world's, in `physics3D`.

**The capsule places a figure.** M2 says step 16's controller sets `pose3D.root`. `capsuleFeet3D` is the point on
the ground line under the capsule, and a game hands it and `capsuleRotation3D` (below) to M2's
`placeFigure3D(entity, { position3D, rotation3D })` each tick. Physics imports nothing from M2 to do it.

### Movement, jumps and landings (`16a-t`, with `13a-t` and `13a-q`)

```ts
moveFloatingCapsule3D(
  capsule: FloatingCapsule3D,
  input: { direction3D: Vector3D; jumpHeld: boolean; jumpPressed: boolean; sprint: boolean },
  tick: number,
  settings?: MovementSettings3D,
): void
capsuleRotation3D(capsule: FloatingCapsule3D, into?: Quaternion3D): Quaternion3D
landingMark3D(capsule: FloatingCapsule3D, query: WorldQuery3D): WorldHit3D | null
```

`direction3D` is where the player pushes, already turned by the camera, flat and at most length 1. The game reads its
own controls; M3 adds none.

- **Turning (part 40).** The capsule keeps `facing3D`, a flat direction of length 1. While `direction3D` is longer
  than 0.1 it turns toward it by at most `turnRate`, 720 degrees a second, which is 12 degrees a tick, the shorter
  way round, and lands on it exactly when it is nearer than one tick's turn. It turns by a sine and a cosine from
  core's `angles`, never `Math.sin`.
- **Moving (part 38).** The flat speed moves toward `direction3D * speed` by `acceleration` when pushed and toward 0
  by `deceleration` when not. In the air both are multiplied by `airSteer`. `groundFriction` and `airFriction` slow
  a speed above the target. On a slope steeper than `slopeLimit` the push uphill is dropped. `sprint` multiplies
  `speed` by 1.5.
- **The lean and the landing marker (part 41).** `capsuleRotation3D` is the facing, tilted toward `slopeNormal3D` by
  `leanShare` of the slope's angle and at most `leanMost`. The tilt follows through `springToward` and is for drawing
  only. `landingMark3D` is the ground straight under an airborne capsule within `markReach`, or null on the ground.
  `drawLandingMark3D(hit)` in the 3D package draws it as a flat ring on the ground.
- **A forgiving jump (part 36).** A jump starts when jump was pressed within `jumpBufferTicks` and the capsule is
  grounded or left the ground within `coyoteTicks`. Both are `ticksFromSeconds(0.28)`. `airJumps`, 0 by default,
  allows that many more in the air.
- **A real landing (part 37).** A landing is recorded only after `landAirTicks` in the air and a drop of `landDrop`
  or more, and never within `appearTicks` of the capsule appearing. It sets
  `capsule.landed = { tick, drop, speed, ground, position3D }` for that tick and null on the next.
- **A short hop (13a-q a).** Letting go of jump while rising multiplies the speed along y by `hopCut` once.
- **A light top (13a-q b).** While jump is held and `|rise| < apexSpeed`, gravity on the body is `apexGravity`.
- **Corners give way (13a-q c).** While rising, when a sweep of the capsule's top is blocked and the same sweep moved
  sideways by up to `cornerNudge` is not, the capsule moves over by that much. Feet that miss a ledge's top by up to
  `reach` are lifted onto it by the hover itself.
- **The newest direction wins (13a-q d)** is not in M3 (D9).

Every number is in `MovementSettings3D` and can be set to 0 to switch its rule off.

| Setting | Default | Setting | Default |
|---|---|---|---|
| `speed` | 5 | `jumpSpeed` | 6.5 |
| `acceleration`, `deceleration` | 40, 50 | `coyoteTicks`, `jumpBufferTicks` | `ticksFromSeconds(0.28)` |
| `airSteer` | 0.35 | `airJumps` | 0 |
| `groundFriction`, `airFriction` | 8, 0.5 | `landAirTicks`, `landDrop` | 6, 0.3 |
| `slopeLimit` | 45 degrees | `appearTicks` | 30 |
| `sprint` | 1.5 | `hopCut` | 0.5 |
| `turnRate` | 720 degrees a second | `apexSpeed`, `apexGravity` | 1, 0.5 |
| `leanShare`, `leanMost` | 0.5, 20 degrees | `cornerNudge` | 0.12 |
| `markReach` | 30 | | |

Both settings objects are one config kind, `movement3D` (`{ format, id, kind, floating, movement }`), or the same
data through `movement3D(data)` in code. A field left out takes its default.

**The spring helper (part 39).** One helper in core for moving, cameras and turning:

```ts
export type Spring = { value: number; velocity: number }
springToward(spring: Spring, target: number, settings: { speed: number; bounce: number }, seconds: number): Spring
```

`speed` is how fast, in cycles a second from 0 to 10, and `bounce` how bouncy, from 0 (none) to 1. With
`rate = 6.283185307179586 * speed` and `damping = 1 - bounce`:
`velocity += (rate * rate * (target - value) - 2 * damping * rate * velocity) * seconds`, then
`value += velocity * seconds`. It writes into `spring` and returns it. It uses `+`, `-` and `*` only, so a replay
is exact. A vector follows by calling it once an axis. Steps 17 to 19 use the same helper for cameras.

### World play (`16-t1`)

The picks that step 14 left for physics run on sensors and the capsule. They live in `@automataframework/worlds/play`
and call step 14's own functions for health, levels and goals, so the rules are written once.

An area is a scene object with a `region` and the component `area3D`. A start place is an object with `start3D`.
Worlds hands both in as `worldComponents3D`.

| `area3D` | Pick | What it does |
|---|---|---|
| `{ "kind": "gravity", "scale": 0.3 }` | 44 | While the capsule is inside, `capsule.gravityScale` is `scale`, and 1 again on leaving. In two at once, the smaller wins. Movement multiplies it with the light top's share and sets the body's gravity |
| `{ "kind": "danger", "amount": 1 }` | 45 | Each tick inside calls `hurt`. Life's own one second of safety spaces the hits |
| `{ "kind": "death" }` | 45 | Entering calls `kill` |
| `{ "kind": "checkpoint", "sound": "checkpoint" }` | 47 | Entering sets the respawn place, plays the sound at the area and calls core's `checkpoint()`, which autosaves. Entering the checkpoint that is already the respawn place does nothing |
| `{ "kind": "door", "to": "cellar", "arrive": "stairs" }` | 48 | Entering calls `useDoor`. Its `doorWaitTicks`, one second, is the wait between uses |
| `{ "kind": "win", "goal": "reach-the-roof" }` | 52 | Entering calls `completeGoal` |
| `{ "kind": "final", "goal": "escape" }` | 52 | The same, and `finalDone` then reads true when that goal is the last |

```ts
createWorldPlay3D(): WorldPlay3D
updateWorldPlay3D(play, state, pieces: { capsule, life, levels, goals, memory, scene }, settings?): void
appearAt3D(play, capsule, scene, name: string, query: WorldQuery3D, tick: number, cameraPosition3D?: Vector3D): boolean
```

`WorldPlay3D` is plain JSON in the game's state: the 3D respawn place, the tick a fall began and `appearedAt`, the
tick of the last appearance. `updateWorldPlay3D` reads `touches3D()`.

Footsteps, dust and rumble are a feature of their own with their own state, so neither feature imports the other:

```ts
createLandingFeel3D(): LandingFeel3D
updateLandingFeel3D(feel: LandingFeel3D, capsule: FloatingCapsule3D, tick: number, appearedAt: number, settings?): void
```

`LandingFeel3D` is plain JSON too: the footstep distance and the dust puffs. The game calls it after
`updateWorldPlay3D` and hands it `play.appearedAt`. It reads `capsule.landed`.

**What a game lists.** World play calls step 14's pieces, so under the 2026-12-19 rule its game lists `life`,
`levels` and `goals` under `"extensions"` in `automata.json` and hands them to `loadGame`. A game with `brains-3d`
lists `paths` and `brains` too, and one with a compiled map lists `maps`. `automata check` names the missing one
for each `area3D` kind and each world piece that needs it.

- **Falling off the world (42).** Below `fallBelow` the fall is timed. After 0.6 s, 36 ticks, the capsule is put back
  at the respawn place with no speed. It is not a death. For 1 s, 60 ticks, after any appearance nothing hurts it
  (`life.health.safeUntil`) and no landing is recorded.
- **Start places (51).** `appearAt3D` finds the `start3D` named `name`, asks `ground` under it and puts the capsule
  at `hoverHeight` over the hit. It faces `cameraPosition3D` when one is given and the start's own turn otherwise.
  With no ground under the start it returns false and moves nothing.
- **The respawn place** is kept in 3D by `WorldPlay3D`. `life.respawn.position2D` is set to its place on the map
  plane (below), so step 14's saves, map and Retry read what they always did. Nothing in `extensions` changes.
- **Footsteps (34).** While grounded and faster than 0.5, the flat distance walked is added up. Every `stride`, 0.8,
  it plays `step-<ground>` at the capsule's place with volume `clamp(speed / (speed setting * sprint), 0.3, 1)`. A
  landing plays `land-<ground>` with volume `clamp(drop / 4, 0.3, 1)`, louder by fall.
- **Dust puffs (58).** A landing and an appearance each add `{ position3D, tick }` to `feel.puffs`, at most 8, each
  for `ticksFromSeconds(0.4)`. `drawPuff3D(position3D, age)` in the 3D package draws one as a few small solid
  shapes that spread and shrink.
- **Hard-landing rumble (56).** A landing at `hardLanding`, 9, or faster calls core's `rumble` with strength
  `clamp((speed - 9) / 9, 0.2, 1)` for 200 ms, under the player's Buzz setting as today.
- **Fair shapes (14-q c).** What hurts is a little smaller than it is drawn and what helps a little bigger.
  `fairGrow3D` gives `addSceneBodies3D` a region's scale: `fair` on the area when set, else `hurtGrow`, 0.9, for
  `danger` and `death`, `helpGrow`, 1.1, for `checkpoint`, `win` and `final`, and 1 for `gravity` and `door`.
- **Sight and hearing (68).** `sees3D(query, eye3D, facing3D, target3D, { range, halfAngle })` is true when the
  target is within `range`, inside the cone and `query.sight` is clear. `hears3D(query, ear3D, sound3D, loudness)`
  is true within `loudness`, and within half of it when `query.sight` is blocked. `senseFacts3D` writes
  `brain.<id>.sees` and `brain.<id>.hears` into the rule memory, where step 14's brains already read
  `brain.<id>.near`. `registerWalkAction3D` gives a brain the action `walk-to-3d` over a world's routes. It
  is not named `walk-to`: step 14's `paths-check` checks every `walk-to` against the places of the listed `paths`
  files, and a compiled world's places are in no listed file. Worlds' own link check does the same for
  `walk-to-3d` against the sectors and portals of the listed `environment3D` files. The action moves a plain
  `position3D` toward `nextPlace3D`'s place by `speed * step`. A townsperson needs no floating capsule: the game
  copies that place onto a kinematic body with `placeBody3D`.

Each pick keeps the test its step 14 row had, rewritten for 3D, and each has a save and a replay check
(PHY-42 to PHY-56). Sounds, rumble and puff drawing are presentation: they are asked for from `update` through core's
queues and never read back, so they change no hash.

### The pose solver (`16b`)

The solver turns what a figure means to do into joint turns. It is pure and Node-safe, lives in
`@automataframework/3d/scene` right above M2's `pose` part, and asks the world only through a `WorldQuery3D` it is
handed. It never imports physics.

**It is one of M2's layers.** M2 built the layering for it: `poseFigure3D` starts `local` as the rig at rest, runs
each `PoseLayer3D` in order, and only then writes `pose3D.matrices`. The solver is the layer after the clips.

```ts
export type PoseIntent3D = {
  stance: 'stand' | 'walk'
  velocity3D?: Vector3D
  lookAt3D?: Vector3D
  reach?: { hand: 'left' | 'right'; target3D: Vector3D; grip3D?: Quaternion3D }
}
createPoseSolver3D(): PoseSolverState3D
poseSolverLayer3D(intent: PoseIntent3D, query: WorldQuery3D, solver: PoseSolverState3D, settings?): PoseLayer3D
```

A game hands it to M2's own step, and nothing else about its figures changes:

```ts
stepFigures3D(world, (entity, figure) => [poseSolverLayer3D(intentOf(entity), query, solverOf(entity))])
```

- **Over a clip:** the clip layer has already changed `local` this tick, and the solver corrects what it left.
- **Alone:** with no clip playing, `local` is still the rig at rest when the solver gets it. `walk` then swings the
  legs by a stride cycle whose phase moves with the distance `root` moved since the last tick.
- **What it reads and writes.** The layer changes `local.rotations`, and `local.positions` for `hips` only. It never
  reads or writes `pose3D.matrices`: they are last tick's until `poseFigure3D` finishes. Where a joint is in the
  world this tick is `root` times the joint's chain of local matrices, the sum of `poseFigure3D`'s step 3, done
  for the chains below only. A game or a test that wants a finished joint reads it with M2's `jointWorld3D`.

**The chains** are found once a rig, by M2's landmark names:

| Chain | Joints |
|---|---|
| a leg | `upperLegLeft`, `lowerLegLeft`, `footLeft`, and the same three ending `Right` |
| an arm | `upperArmLeft`, `lowerArmLeft`, `handLeft`, and the same three ending `Right` |
| the look | `head`, and `neck` when the rig has it |
| the hips | `hips` |

**A rig that lacks them.** A rig read with `names: "own"`, or a simple figure, may have some of these joints or
none. A chain with any joint missing is skipped whole: the layer changes none of its joints, keeps no state for it
and reports nothing. Without `neck` the head takes the whole turn. Without `hips` the legs are still solved and the
hips do not drop. With no chain at all the layer leaves `local` exactly as it got it. M2's bendy has `head`,
`hips`, two upper arms and two hands, so on bendy only the look runs.

The steps run in a fixed order, each with a weight from 0 to 1 that eases in and out through `springToward`:

1. **Feet on the ground.** For each leg, `query.ground` is asked from hip height above where `local` puts the foot.
   The foot goes to the hit plus the ankle's height, tilted to the ground's normal by at most 30 degrees. The hips
   drop by the larger shortfall, at most `hipDropMost`. Upper and lower leg are then solved as two bones.
2. **Two-bone reach.** Upper and lower arm are solved so the hand meets `target3D`, or points at it at full
   stretch when it is too far. The elbow bends toward the rig's own elbow direction at rest.
3. **Look-at.** The head takes 0.6 and the neck 0.4 of the turn toward `lookAt3D`, at most 70 degrees to a side and
   40 up or down.
4. **Grip.** With `grip3D`, the hand takes that turn at the reach's weight.

`twoBone3D(root3D, joint3D, tip3D, target3D, pole3D)` is the one two-bone sum, by the law of cosines with core's
`arcCosine`, and returns two rotations. It is used for legs and arms and is tested alone (M3-11). The solver's own
state (planted feet, the stride phase, each step's weight as a `Spring`) is plain JSON the game keeps, so saves and
replays are exact. M2 keeps `Math.sin` and its kin out of its `pose` part for the same reason; the solver's parts
use core's `angles` and are held to PHY-28.

M3-11 builds `twoBone3D` and waits on nothing from M2. M3-12 builds the layer and **waits on M2-2 and M2-4**: the
layering and `jointWorld3D`, and a figure drawn for its fixture. It is tested on `bendyFull`, which has all 22
landmarks, and on bendy for the missing chains. It never waits on M2-8's final figures.

### Worlds (`16c`)

A world is one description. In JSON it is a content file of kind `environment3D`. In code it is the same object
passed to `environment3D(data)`.

```json
{
  "format": 1,
  "id": "harbour",
  "kind": "environment3D",
  "map": { "origin3D": { "x": -20, "y": 0, "z": -20 }, "scale": 8, "legend": [{ "id": "place", "label": "place", "icon": "pin" }] },
  "pieces": {
    "bench": {
      "parts": [
        { "shape": "box", "size3D": { "x": 1.6, "y": 0.08, "z": 0.4 }, "position3D": { "x": 0, "y": 0.45, "z": 0 }, "color": "#8a5a3c" },
        { "shape": "cylinder", "radius": 0.04, "height": 0.45, "position3D": { "x": -0.7, "y": 0.22, "z": 0 }, "color": "#3b3f46" }
      ]
    },
    "oak": { "model": "tree-oak", "surface": "splat", "collider": [{ "shape": "cylinder", "radius": 0.3, "height": 3 }] }
  },
  "sectors": [
    {
      "id": "quay",
      "name": "quay-name",
      "legend": "place",
      "position3D": { "x": 0, "y": 0, "z": 0 },
      "size3D": { "x": 12, "y": 4, "z": 8 },
      "floor": "stone",
      "pieces": [{ "id": "bench-north", "piece": "bench", "position3D": { "x": 2, "y": 0, "z": -3 } }]
    },
    { "id": "yard", "position3D": { "x": 14, "y": 0, "z": 0 }, "size3D": { "x": 10, "y": 4, "z": 8 }, "floor": "gravel" }
  ],
  "portals": [
    { "id": "gate", "from": "quay", "to": "yard", "position3D": { "x": 7, "y": 0, "z": 0 }, "size3D": { "x": 1.2, "y": 2.2, "z": 0.3 }, "door": { "closed": true } }
  ]
}
```

- **A sector** is a box of floor with a height, named by its id. `floor` is the ground name of its floor. `name` and
  `legend` put it on the full map.
- **A portal** joins two sectors through an opening. With `door` it is a blocker that can close. `oneWay` and a
  whole-number `cost` are optional.
- **A piece** is placed in a sector with its own `position3D`, `rotation3D` and, when it wants, its own `"surface"`.

**Hard things are crafted solids (D12).** A piece with `parts` is built from small solid parts, the way Anatomy
builds a machine from named parts: each part is a closed `box`, `cylinder` (12 sides) or `wedge` with a size, a
place, a turn and a colour, at most 256 a piece. `craftPiece3D(piece)` merges them into one `Model3D` with flat
normals and vertex colours and no texture, and gives the matching collider shapes (`box`, `cylinder`, and a `hull`
for a wedge). One piece is one model, so M1's outline draws round the bench and not round each plank. A part with
`"solid": false` is drawn and has no collider. The 3D starter gains one agent skill, `build-a-piece`, that says how
to write a piece from a plain request.

**Soft things and figures are splats.** A piece with `model` names a `model3D` asset and draws through M1's
`surface3D`: its own `"surface"`, else the asset's, else the default for its role. Trees, a sky dome and damage
marks are splat pieces, and figures are M2's. All of them go into M1's one colour, depth and owner picture, so a
tree hides a wall and a wall hides a tree with no extra pass. M3 adds no draw mode (D13).

**Compiling** (Builder). `compileEnvironment3D(file)` is pure and gives:

| Output | What it is |
|---|---|
| `scene` | a format 1 `scene3D`: one object a sector with a `region` on layer `sectors`; under it a floor slab with a fixed `body3D` and the sector's `floor` as its ground; an object for each piece with its `model`, `surface` and a fixed `body3D`; an object for each portal with a `region`, and for a door a fixed `body3D` for the closed leaf |
| `models` | the crafted models by id, `<environment>/<piece>`, handed to the 3D package with `addModel3D` |
| `paths` | a `PathsFile` graph that passes step 14's `pathsSchema`: a place for each sector's centre and each portal's middle, an edge from each portal to its two sectors with cost `max(1, round(10 * distance))`, and a blocker for each door |
| `positions3D` | the same places in 3D, in the graph's order |
| `map` | a `MapFile` that passes step 14's `mapSchema` and names `paths`, with a place for each sector that has a `name`; null when the description has no `map` |

The compiled scene is an ordinary scene: `drawScene3D` draws it, `addSceneBodies3D` makes its colliders and
regions, and `changeObject3D` moves a piece. Rapier is the one physics engine. Nothing in worlds tests a shape
against a shape.

**The world's questions.** `worldQuestions3D(query, pathMap, blockers)` answers the four the owner's builder asks,
each a thin layer:

| Question | Answer |
|---|---|
| `ground`, `sweep`, `sight` | the `WorldQuery3D` it was handed, which is Rapier's |
| `sectorAt(position3D)` | the first sector id among `query.areasAt(position3D)` |
| `route(from3D, to3D)` | the sectors of both ends by `sectorAt`, then `pathMap.route(blockers, from, to)`, which is step 14's `findRoute`; the places come back as `position3D`s |

`setPortal3D(blockers, id, closed)` calls step 14's `setBlocker` and switches the door's collider with
`setShapeEnabled3D`, so a closed gate stops a body, a ray and a route in the same tick.

**Routes and maps without touching step 14's files.** `extensions/paths` is at 299 of 300 lines, `extensions/maps`
at 242 of 250 and `extensions/rest` at 247 of 250, so nothing can be added there. The adapters are new features in
`@automataframework/worlds` that import the public entries `@automataframework/extensions/paths` and `/maps`, and
no file under `packages/extensions` changes (D10).

- **`paths-3d`.** `createPathMap3D(paths, positions3D)` is step 14's `createPathMap(paths)` with `positions3D`
  beside it: the search, the tie order, the blockers and their version are step 14's, used as they are.
  `nextPlace3D(map, blockers, walk, position3D, reach)` is the 3D follower. It returns `idle`, `walking`, `arrived`
  or `blocked` like `followRoute2D`, with the place to walk toward. It does not move anything: a body is moved by
  physics, so it counts a place as reached within `reach` on the flat, and asks for a new route when the blockers'
  version changed, as step 14's follower does.
- **`maps-3d`.** The map plane turns a place in the world into a place on the map and back:
  `x = (position3D.x - origin3D.x) * scale`, `y = (position3D.z - origin3D.z) * scale`. `toMap2D` and `fromMap2D`
  are that sum and its inverse, with the height from `query.ground`. `updateMap3D` and `pinMap3D` call step 14's
  `updateMap` and `pinMap` with the map place. The minimap, the Map tab, pins and fast travel are step 14a's,
  unchanged, reading the compiled `MapFile`.

**Round trips.** Three, each a test:

- **With `15-scene`:** `writeScene3D(compiled.scene)` read back as a scene resolves to the same objects and world
  matrices. Moving a parent through `changeObject3D` and reloading moves its pieces, colliders and regions together.
- **With `S2-world`:** the harbour written in code and read from JSON compiles to the same scene byte for byte, the
  same colliders and the same replay hash. This is the framework half of `S2-world`'s "geometry and collision from
  a floor plan"; its rig and event checks stay with their own steps.
- **With `14-map`:** the compiled `PathsFile` and `MapFile` pass step 14's schemas and `mapsProblems`. Every map
  place id is a graph place and a sector, and `fromMap2D(toMap2D(place))` gives the place back on the flat.

### Parts, budgets and layers

Every new line sits in a feature with its own budget in `scripts/check-line-budgets.ts`. No package gets one number,
and no budget that exists today is raised. Each table is also the layer order for that package's
`tests/architecture.test.ts`, lowest first: a feature imports only features above it in its table. The "Imports"
column lists every feature a part may reach, and each one is above it.

**`packages/physics`**, new and parted from its first commit:

| # | Part and folder | Budget | Holds | Imports | Entry |
|---|---|---|---|---|---|
| 1 | `units` | 60 | gravity, the step, turning core's vectors into Rapier's | | main |
| 2 | `layers` | 60 | layer names to bits, the 16-layer rule | | kinds |
| 3 | `shapes` | 150 | `ShapeDescription3D`, `BodyDescription3D`, `body3D` and `region3D` schemas | `layers` | kinds |
| 4 | `settings` | 80 | `physics3D`, its schema and kind | `layers` | kinds |
| 5 | `movement-settings` | 120 | `movement3D`, both settings objects, `FloatingCapsule3D` as a type | | kinds |
| 6 | `snapshot` | 60 | the base64 codec | | main |
| 7 | `engine` | 60 | `loadPhysics3D`, the live-world count | | main |
| 8 | `world` | 200 | the live world a context, the id tables, making and restoring it | `units`, `layers`, `snapshot`, `engine` | main |
| 9 | `bodies` | 250 | adding, removing, reading and moving bodies and shapes | `units`, `layers`, `shapes`, `world` | main |
| 10 | `touches` | 120 | sensor overlaps and their phases | `world`, `bodies` | main |
| 11 | `part` | 100 | `startPhysics3D`, the M0 part, `SavedPhysics3D` | `settings`, `snapshot`, `engine`, `world`, `touches` | main |
| 12 | `queries` | 200 | `worldQuery3D` | `units`, `layers`, `world`, `bodies` | main |
| 13 | `scene-bodies` | 150 | `addSceneBodies3D` | `shapes`, `bodies` | main |
| 14 | `floating-capsule` | 250 | the hover, the ground, the slope | `units`, `movement-settings`, `bodies`, `queries` | main |
| 15 | `movement` | 300 | moving, turning, jumps, landings, the lean, the landing mark | `movement-settings`, `bodies`, `queries`, `floating-capsule` | main |
| 16 | `rest` | 60 | `index.ts`, `kinds.ts` | | |

That is 2,220 lines over 16 parts. Rapier is imported in parts 7 to 10 and 12 only.

**`packages/worlds`**, new and parted from its first commit:

| # | Part and folder | Budget | Holds | Imports | Entry |
|---|---|---|---|---|---|
| 1 | `map-plane` | 60 | `toMap2D`, `fromMap2D` | | main |
| 2 | `paths-3d` | 150 | `createPathMap3D`, `nextPlace3D` | | main |
| 3 | `maps-3d` | 120 | `updateMap3D`, `pinMap3D`, a map place's `position3D` | `map-plane` | main |
| 4 | `solid-parts` | 250 | the part schema, `craftPiece3D`, the collider shapes | | main |
| 5 | `environment-schema` | 200 | `environment3D`, its schema and kind | `solid-parts` | main |
| 6 | `environment-compile` | 300 | `compileEnvironment3D` | `map-plane`, `solid-parts`, `environment-schema` | main |
| 7 | `environment-check` | 120 | the cross-file checks, one `LinkCheck` | `environment-schema`, `environment-compile` | main |
| 8 | `world-questions` | 100 | `worldQuestions3D`, `sectorAt`, `route` | `paths-3d` | main |
| 9 | `brains-3d` | 150 | `sees3D`, `hears3D`, `senseFacts3D`, `registerWalkAction3D` (`walk-to-3d`) | `paths-3d` | main |
| 10 | `area-schema` | 120 | `area3D`, `start3D`, `fairGrow3D` | | main |
| 11 | `portals` | 60 | `setPortal3D` | | play |
| 12 | `world-play` | 300 | areas, falling off, start places, the respawn place | `map-plane`, `area-schema` | play |
| 13 | `landing-feel` | 150 | footsteps, dust puffs, rumble, and their own state | | play |
| 14 | `rest` | 80 | `index.ts`, `play.ts` | | |

That is 2,160 lines over 14 parts. Parts 1 to 10 import physics only as types from `@automataframework/physics/kinds`.

**`packages/3d`**, seven new parts beside M1's 25. None of M1's budgets changes:

| Part and folder | Budget | Holds | Imports | Sits | Entry |
|---|---|---|---|---|---|
| `two-bone` | 120 | `twoBone3D` | `maths` | right after `maths` | scene |
| `pose-intent` | 80 | `PoseIntent3D`, the solver's settings and state | `maths` | right after M2's `pose` part | scene |
| `pose-feet` | 200 | feet on the ground, the hips | `maths`, `two-bone`, `rig`, `pose`, `pose-intent` | after `pose-intent` | scene |
| `pose-reach` | 150 | the arm's reach and the grip | `maths`, `two-bone`, `rig`, `pose`, `pose-intent` | after `pose-feet` | scene |
| `pose-look` | 100 | look-at | `maths`, `rig`, `pose`, `pose-intent` | after `pose-reach` | scene |
| `pose-solver` | 150 | `poseSolverLayer3D`: the chains, the steps, their weights, stand and walk | `rig`, `pose`, `pose-intent`, `pose-feet`, `pose-reach`, `pose-look` | after `pose-look` | scene |
| `effects` | 80 | `drawPuff3D`, `drawLandingMark3D` | `draw` | right after `draw` | main |

That is 880 lines. `rig` and `pose` are M2's parts 11 and 13, and M2's `figure-schema` and the parts after it sit
above the five pose parts and import none of them. `addModel3D` goes in M1's `assets` part inside its 150; if it does
not fit, `assets` is split.

**`packages/core`**, one new part:

| Part and folder | Budget | Holds | Sits in core's layer list |
|---|---|---|---|
| `angles` | 80 | `sine`, `cosine`, `arcCosine`, `angleOf` | right after `maths` |

`spring.ts` joins `maths`, inside the `helpers` part (392 of 450 today). `world-query` is a new folder in core's
`rest` part (1,751 of 2,100 today), right after `maths` and `angles` in the layer list. `angles` gets its own part
because `helpers` cannot hold it and the spring together.

**In all:** 2,220 + 2,160 + 880 + 80 = 5,340 new budget lines over 38 new parts, the largest 300. A part that
outgrows its budget is split, never raised. The sums and the import columns of this section were checked by a script
before this spec was committed (see the commit's `Checked:` line).

**`tools` gains two check files**, and stays inside its one budget of 3,000. It is at 2,558 today, so 442 lines are
left. M1 adds its 3D check file and M2 says it adds at most 170 lines. M3 adds at most 120:
`check/physics.ts` in M3-2 (about 60: find the package, hand its two kinds and two components to the 3D check) and
`check/worlds.ts` in M3-6 (about 60: find the package, hand over its kinds, components and link checks). Every rule
itself lives in physics or worlds. If the room left when either unit starts is less than its file needs, that unit
first moves `tools` from a whole budget to parts that add up to exactly 3,000, the rule M2 set for itself.

## Units

Each unit is one pull request that can be checked alone. A unit starts when every unit in its "Waits on" cell is
merged. Two units may be built at the same time exactly when neither waits on the other, directly or through
another unit. There is no other rule.

| Unit | Rows | Waits on | Result |
|---|---|---|---|
| M3-1 | `16` | M0, M1-1 | Core's angles and world port; the physics package: engine, world, part, bodies, shapes, layers in code |
| M3-2 | `16` | M3-1, M1-6 | Sensors and touches; `physics3D`, `body3D` and `region3D` in the scene file; wall and trigger in code and JSON |
| M3-3 | `16` | M3-1 | `worldQuery3D`; the physics fixture as a preview route; the feature map |
| M3-4 | `16a`, `16a-t` (part 39) | M3-2, M3-3 | `springToward`; `movement3D`; the floating capsule's hover |
| M3-5 | `16a-t` | M3-4 | Moving, turning, jumps, landings, the lean, the landing mark; the capsule fixture |
| M3-6 | `16c` | M3-2 | The worlds package: `map-plane`, `paths-3d`, `maps-3d`, and its check file in the tools |
| M3-7 | `16c` | M3-2, M3-6, M1-7 | Crafted pieces, `environment3D`, the compiler, its checks, `addModel3D`, mesh colliders |
| M3-8 | `16c` | M3-3, M3-5, M3-7, M1-4 | The world's questions, doors, the three round trips, the world fixture |
| M3-9 | `16-t1` | M3-2, M3-5, M3-6 | Areas, falling off, start places, footsteps, dust, rumble, fair shapes |
| M3-10 | `16-t1` | M3-8 | The brains' sight and hearing, and `walk-to-3d` in a world |
| M3-11 | `16b` | M3-1 | `twoBone3D` |
| M3-12 | `16b` | M3-3, M3-11, **M2-2**, **M2-4** | The pose solver as one of M2's pose layers |

Read from that table: once M3-1 is merged, M3-2, M3-3 and M3-11 wait on nothing else in M3 and are free of each
other, and M3-6 starts when M3-2 is merged. M3-12 is the only unit that waits on M2, on M2-2 and M2-4 and never on
the owner-gated M2-8, and no unit waits on M3-12. Where a unit names an M1 unit, that is the last M1 unit it needs:
M1-7 brings the 3D starter's folder, and M1-4 brings splats (M1-3) and the look. M3-6 waits on M3-2 because its
check file hands components to the 3D check the way M3-2 set up, and M3-2 brings M1-6's scene components. M3-8
waits on M3-5 because its fixture walks the capsule from the quay to the gate (PHY-79).

The roadmap's own waits hold: `16a` on `16` (M3-4 on M3-2 and M3-3), `16-t1` on `16a` (M3-9 on M3-5) and on `16c` for
the brains (M3-10 on M3-8), and `16c` on `16` and `15-scene` (M3-7 on M3-2, which waits on M1-6). One differs: the
roadmap has `16b` wait on `16a` and `15a`, and M3-12 waits on the world port of M3-3 instead of the capsule (D15)
and on the two M2 units that bring the layering and a drawn figure.

In the lists below, "physics:", "worlds:", "3d:", "core:", "tools:" and "create-automata:" name the package a group
of paths is under (`packages/<name>/`), and "repository:" names paths from the repository's root.

### M3-1: the engine, the world and bodies in code

Adds. physics: `package.json`, `tsconfig.build.json`, `README.md`, `src/index.ts`, `src/kinds.ts`,
`src/features/{units,layers,shapes,settings,snapshot,engine,world,bodies,part}/**`, `tests/architecture.test.ts`,
`tests/features/{world,bodies,layers,snapshot,part}/**`, `tests/lib/physics.ts` (starts a game with a world in a context
of its own). core: `src/features/angles/angles.ts`, `src/features/world-query/world-query.ts`,
`tests/features/angles/angles.test.ts`.

Changes. core: `src/index.ts` (the angles and the world types), `tests/architecture.test.ts` (`angles` and
`world-query` after `maths`). repository: `scripts/check-line-budgets.ts` (the `physics` parts and core's `angles`
part), `tests/scripts/check-line-budgets.test.ts` (a planted file over `physics/world` and one over `core/angles`),
`tests/dimension-names.test.ts` (`area`, `capsule`, `physics`, `pose` and `region` join `bothForms`; the test reads
a package's `kinds.ts` and `play.ts` as well as its `index.ts`; one more planted case), `tsconfig.json` (the paths
`@automataframework/physics` and `@automataframework/physics/kinds`), `knip.json` (the package's two entries),
`pnpm-lock.yaml` (Rapier and the workspace links).

Verify: PHY-1 to PHY-14.

### M3-2: sensors, touches and bodies in the scene file

Adds. physics: `src/features/{touches,scene-bodies}/**`, `tests/features/{touches,scene-bodies}/**`,
`tests/fixtures/wall-and-trigger/{scene.json,scene.ts,physics.json}` (the same room twice). tools:
`src/features/check/physics.ts` (finds `@automataframework/physics/kinds` beside the game and hands its kinds and
components to the 3D check), `tests/features/check/physics.test.ts`.

Changes. physics: `src/features/{shapes,settings}/**` (the schemas as kinds and components),
`src/features/part/**` (it calls the touches feature after each step and saves its two lists), `src/kinds.ts`,
`src/index.ts`. tools: M1-2's 3D check file under `src/features/check/` (it takes the components the found packages
hand it).

Verify: PHY-15 to PHY-21.

### M3-3: the world's port and the physics fixture

Adds. physics: `src/features/queries/**`, `tests/features/queries/**`, `tests/fixtures/falling-boxes/**` (boxes, a
ramp and a trigger drawn with M1's shapes), `tests/journeys/physics.spec.ts`.

Changes. physics: `src/index.ts`. repository: `playwright.config.ts` (the package's specs),
`scripts/select-browser-tests.ts` (physics' tests follow core, 3d and physics),
`tests/scripts/select-browser-tests.test.ts`, `scripts/preview.ts` (build the fixture into `<folder>/physics` and
link it), `tests/scripts/preview.test.ts`, `docs/superpowers/features.md` (rows for physics, bodies and layers,
sensors, the world's questions).

Verify: PHY-22 to PHY-26.

### M3-4: the spring and the hover

Adds. core: `src/features/maths/spring.ts`, `tests/features/maths/spring.test.ts`. physics:
`src/features/{movement-settings,floating-capsule}/**`, `tests/features/floating-capsule/**`,
`tests/fixtures/capsule-ground/**` (flat ground, a ramp, a ledge and steps, in code).

Changes. core: `src/index.ts` (`springToward`, `Spring`). physics: `src/index.ts`, `src/kinds.ts`. tools:
`src/features/check/physics.ts` (the `movement3D` kind).

Verify: PHY-27 to PHY-34.

### M3-5: movement and the capsule fixture

Adds. physics: `src/features/movement/**`, `tests/features/movement/**`, `tests/fixtures/capsule-course/**` (the
ground fixture as a game: a floor, a ramp, a ledge, steps and a gap, walked by the stick),
`tests/journeys/capsule.spec.ts`. 3d:
`src/features/effects/**` (`drawLandingMark3D`), `tests/features/effects/**`.

Changes. physics: `src/index.ts`. 3d: `src/index.ts`, `tests/architecture.test.ts` (`effects` after `draw`).
repository: `scripts/check-line-budgets.ts` (3d's `effects` part), `tests/scripts/check-line-budgets.test.ts`,
`scripts/preview.ts` and `tests/scripts/preview.test.ts` (`<folder>/capsule`), `docs/superpowers/features.md` (the
capsule, movement, the spring).

Verify: PHY-35 to PHY-41.

### M3-6: routes and maps in 3D

Adds. worlds: `package.json`, `tsconfig.build.json`, `README.md`, `src/index.ts`, `src/play.ts` (empty in this unit),
`src/features/{map-plane,paths-3d,maps-3d}/**`, `tests/architecture.test.ts`,
`tests/features/{map-plane,paths-3d,maps-3d}/**`. tools: `src/features/check/worlds.ts` (finds
`@automataframework/worlds` beside the game and takes `worldKinds3D`, `worldComponents3D` and `worldLinks3D` from
it; all three are empty in this unit), `tests/features/check/worlds.test.ts`.

Changes. repository: `tests/lib/layers.ts` (`play.ts` joins the entry files), `scripts/check-line-budgets.ts` (the
`worlds` parts), `tests/scripts/check-line-budgets.test.ts`, `tsconfig.json` (the paths `@automataframework/worlds`
and `@automataframework/worlds/play`), `knip.json` (the two entries, and the optional peer in `ignoreIssues`, as
`extensions` has), `playwright.config.ts`, `scripts/select-browser-tests.ts` and
`tests/scripts/select-browser-tests.test.ts` (worlds' tests follow core, 3d, extensions, physics and worlds),
`pnpm-lock.yaml` (workspace links only).

Verify: PHY-57 to PHY-62.

### M3-7: crafted pieces and the compiler

Adds. worlds: `src/features/{solid-parts,environment-schema,environment-compile,environment-check}/**`,
`tests/features/{solid-parts,environment}/**`, `tests/fixtures/harbour/{harbour.json,harbour.ts}` (the same world
twice). create-automata: `template-3d/.agents/skills/build-a-piece/SKILL.md`.

Changes. worlds: `src/index.ts` (the kind in `worldKinds3D`, the link check in `worldLinks3D`). 3d:
`src/features/assets/**` and `src/index.ts` (`addModel3D`). physics: `src/features/shapes/**` and
`src/features/bodies/**` (the `mesh` shape: `addBody3D` and `addSceneBodies3D` take the game's read models,
`Record<string, Model3D>`, and a model that is not there is refused by name). create-automata: `tests/` (the 3D
template lists the skill).

Verify: PHY-63 to PHY-71.

### M3-8: the world's questions, doors and the round trips

Adds. worlds: `src/features/{world-questions,portals}/**`, `tests/features/{world-questions,portals}/**`,
`tests/features/round-trips/{scene,code-and-json,map}.test.ts`, `tests/journeys/world.spec.ts`.

Changes. worlds: `src/index.ts`, `src/play.ts` (`setPortal3D`). repository: `scripts/preview.ts` and
`tests/scripts/preview.test.ts` (`<folder>/world`), `docs/superpowers/features.md` (worlds, crafted pieces, routes and
maps in 3D).

Verify: PHY-72 to PHY-80.

### M3-9: world play

Adds. worlds: `src/features/{area-schema,world-play,landing-feel}/**`,
`tests/features/{world-play,landing-feel}/**`, `tests/fixtures/play-room/**` (one room with every area kind, in JSON
and in code), `tests/journeys/play.spec.ts`. 3d: `src/features/effects/puff.ts` (`drawPuff3D`),
`tests/features/effects/puff.test.ts`.

Changes. worlds: `src/index.ts` (`area3D` and `start3D` in `worldComponents3D`, `fairGrow3D`, and in
`worldLinks3D` a check for a `door`, `win` or `final` area that names a missing level, door or goal), `src/play.ts`.
3d: `src/index.ts`. repository: `docs/superpowers/features.md` (world play in 3D).

Verify: PHY-42 to PHY-53.

### M3-10: the brains' senses

Adds. worlds: `src/features/brains-3d/**`, `tests/features/brains-3d/**`.

Changes. worlds: `src/index.ts`, `tests/journeys/world.spec.ts` (a townsperson walks round the closed gate).
repository: `docs/superpowers/features.md` (brains in 3D).

Verify: PHY-54 to PHY-56.

### M3-11: two bones

Adds. 3d: `src/features/two-bone/**`, `tests/features/two-bone/**`.

Changes. 3d: `src/scene.ts`, `tests/architecture.test.ts` (`two-bone` after `maths`). repository:
`scripts/check-line-budgets.ts` (3d's `two-bone` part), `tests/scripts/check-line-budgets.test.ts`.

Verify: PHY-81 to PHY-83.

### M3-12: the pose solver (waits on M2-2 and M2-4)

Adds. 3d: `src/features/{pose-intent,pose-feet,pose-reach,pose-look,pose-solver}/**`,
`tests/features/pose-solver/**`, `tests/fixtures/pose/**` (`bendyFull` on a slope with a box to reach, as a game),
`tests/journeys/pose.spec.ts`. physics: `tests/features/queries/feet.test.ts` (the
solver's feet on the ramp of M3-3's `falling-boxes` fixture).

Changes. 3d: `src/scene.ts`, `tests/architecture.test.ts` (the five parts after M2's `pose` part). repository:
`scripts/check-line-budgets.ts` (the five parts), `tests/scripts/check-line-budgets.test.ts`, `scripts/preview.ts`
and `tests/scripts/preview.test.ts` (`<folder>/pose`), `docs/superpowers/features.md` (the pose solver).

Verify: PHY-84 to PHY-91.

The public examples for `16`, `16a`, `16b` and `16c` land in the Examples repository after each package's first
publish, one example a thing. They are not units of this repository. An example with new on-screen UI gets a mockup
first; the fixtures here have none.

## Acceptance criteria

Each is a test or a measured number. "Node" is `bun test`; "browser" is Playwright on software WebGL2. "Hash" is
core's state hash. "Twice" means two runs from the same seed and inputs.

**M3-1, the engine, the world and bodies**

- **PHY-1.** Node: `packages/physics` builds, and `bun scripts/check-line-budgets.ts` prints one row for each of its
  16 parts and for `core/angles`, none over its budget, with every budget that existed before unchanged.
- **PHY-2.** Node: `packages/physics/tests/architecture.test.ts` passes with the layer order of the parts table. In
  M3-1 `part` is below where `touches` will sit and imports nothing above itself; M3-2 keeps that true.
- **PHY-3.** Node: Rapier is in `dependencies` of `packages/physics/package.json` at exactly `0.21.0`, and in no
  other `package.json` in the repository under any heading.
- **PHY-4.** Node: no file under `packages/{core,2d,3d,shell,extensions,rooms,art}/src` imports
  `@automataframework/physics` or `@automataframework/worlds`, and no file outside `packages/physics/src` imports
  Rapier.
- **PHY-5.** Node: every file reachable from `packages/physics/src/kinds.ts` is in parts 2 to 5, none imports Rapier,
  and importing `@automataframework/physics/kinds` in plain Node loads no WebAssembly.
- **PHY-6.** Node: every import of the 3D package under `packages/physics` and `packages/worlds` is of
  `@automataframework/3d/scene`.
- **PHY-7.** Node: a bundle of `packages/3d/src/index.ts` made in the test with the repository's `rolldown`, and the
  built 2D test game, hold no module from Rapier, physics or worlds, read from each module list.
- **PHY-8.** Node: no file under `packages/physics/src` has a module-level `let` or `var`, or a module-level
  collection that any function writes to. The test reads the source and names the line.
- **PHY-9.** Node: every exported name passes `tests/dimension-names.test.ts`, and the full-words lint passes. The
  planted case refuses `addBody` and `startPhysics` from a package named `physics` and lets `addBody3D` through.
- **PHY-10.** Node: a box dropped on a floor comes to rest on it; twice gives the same hash at every tick.
- **PHY-11.** Node: a save made in the middle of the fall loads, and the fall ends at the same place and hash as the
  run that was not interrupted. Gravity, the step and every body id survive the load. So does a replay from the
  first tick, and a rollback of 8 ticks played forward again.
- **PHY-12.** Node: two contexts each start a world from one engine. Stepping one changes neither the other's hash
  nor its bodies. `physicsStats3D(engine).worlds` is 2, then 1 after one `release`, then 0 after the other. A new
  game in the same context (`reset`) leaves it at 1. Calling `stop` twice does not throw.
- **PHY-13.** Node: 500 rounds of start, 60 steps, save, load and release leave `worlds` at 0 and the WebAssembly
  memory no larger than it was after the first 50 rounds.

- **PHY-14.** Node: `sine`, `cosine`, `arcCosine` and `angleOf` are within `1e-12` of `Math`'s at 1,000 fixed
  angles, and twice gives the same bits.

**M3-2, sensors and the scene file**

- **PHY-15.** Node: the wall-and-trigger room written with `addBody3D` and read from `scene.json` give the same
  snapshot text, the same id tables and the same hash after 120 ticks.
- **PHY-16.** Node, for both forms of the room: a ball thrown at the wall stops at it, and a ball thrown at the
  trigger passes through with one `enter`, then `stay`, then one `leave`. A save and load while the ball is inside
  the trigger gives `stay` on the next tick and no second `enter`, and the run ends at the same hash.
- **PHY-17.** Node: a shape in layer `things` with mask `["world"]` meets the floor and passes through a shape in
  layer `characters`; adding `characters` to both masks makes them meet. A seventeenth layer and an unknown layer
  name are each refused in one sentence.
- **PHY-18.** Node: `addSceneBodies3D` called twice changes nothing the second time. After a parent is moved through
  `changeObject3D` it moves that parent's bodies and regions and no others, and a ball now stops at the new place.
- **PHY-19.** Node: `physics3D(data)` in code and the same `physics.json` start the same world. `automata check`
  refuses, each with its file, line and fix: a body with no shapes, a capsule on an object scaled unevenly, an
  unknown layer in a `mask`, a `mesh` shape on a dynamic body, and a `body3D` in a game without the physics package.
- **PHY-20.** Node: `sceneKind3D({ components: physicsComponents3D })` accepts the room, and with no components
  handed in the same file is refused, as M1's 3D-44 says.
- **PHY-21.** Node: `touches3D()` is the same list in the same order twice, with twenty bodies crossing three
  sensors.

**M3-3, the world's port**

- **PHY-22.** Node: `ground`, `sweep` and `sight` return the nearest solid shape with its distance, place, normal of
  length 1, body id and ground name; none returns a sensor; `mask` and `skip` each leave out what they name.
- **PHY-23.** Node: `areasAt` returns the sorted ids of the sensors that hold a place, and nothing solid.
- **PHY-24.** Node: no file under `packages/{core,3d}/src` imports physics, and `worldQuery3D()` is assignable to
  core's `WorldQuery3D` (a type test).
- **PHY-25.** Browser: the falling-boxes fixture, shot at 0.5 s and at 3 s, shows the boxes lower in the second
  picture and at rest; `readTargets3D()` gives a box's owner under its projected centre at both times.
- **PHY-26.** Measured and reported, not gated: the snapshot's size in bytes and the time of one `save` and one
  `load` for the fixture with 20 and with 200 bodies, on the machine named in the report.

**M3-4, the spring and the hover**

- **PHY-27.** Node: `springToward` with `bounce` 0 reaches within 0.001 of a target 1 away in under a second at
  `speed` 2 and never passes it; with `bounce` 0.5 it passes it once; twice gives the same bits. A `speed` over 10 is
  refused.
- **PHY-28.** Node: no file under `packages/{physics,worlds}/src` or under 3D's `two-bone` and `pose-*` parts calls
  `Math.sin`, `Math.cos`, `Math.tan`, `Math.atan2`, `Math.acos`, `Math.exp` or `Math.pow`. The test reads the source
  and names the line, and it runs in every later unit.
- **PHY-29.** Node: a capsule dropped from 2 m on flat ground settles with its bottom within `heightTolerance` of
  `hoverHeight` over the ground in under 60 ticks, and for the next 300 ticks its place does not change by one bit.
- **PHY-30.** Node: `grounded` is false on the first three steady ticks and true on the fourth; one tick in the air
  sets it false and the count to 0.
- **PHY-31.** Node: on a 20 degree ramp with two or more rays hitting, `slopeNormal3D` is the ramp's normal within
  0.001. The height follows the nearest hit: on a step edge the capsule rides at the upper step's height.
- **PHY-32.** Node: walked off a ledge until one ray is left on it, the capsule holds: it keeps its height within
  `heightTolerance + edgeSlop`, does not lean, and stays `grounded` for 120 ticks. With no ray on, it falls. With
  `edgeSlop`, `edgeSpeedBonus` and `edgeExtraSpeed` at 0 the same walk lets go sooner.
- **PHY-33.** Node: `movement3D(data)` in code and the same JSON give the same settings; a field left out takes its
  default; `automata check` refuses an unknown field with its line.
- **PHY-34.** Node: a recorded 600-tick run over the ground fixture replays to the same hash, and a save at tick 300
  loaded and played on ends at the same hash.

**M3-5, movement**

- **PHY-35.** Node: facing turns 12 degrees a tick toward a push at right angles and lands on it exactly on the tick
  it would pass it; a push straight behind turns the same way twice.
- **PHY-36.** Node: from rest the flat speed reaches `speed` in `speed / acceleration` seconds within one tick and
  stops in `speed / deceleration`; in the air the same push changes it by `airSteer` as much; `sprint` gives 1.5
  times; a push up a 50 degree slope gains no height.
- **PHY-37.** Node: a jump pressed up to `coyoteTicks` after walking off a ledge jumps and one tick later does not;
  a jump pressed up to `jumpBufferTicks` before landing jumps on landing; with `airJumps` 1 one more jump works in
  the air and a second does not.
- **PHY-38.** Node: a hop off a 0.1 m kerb records no landing; a fall of 1 m records one with its drop within 0.02
  and its speed; none is recorded within `appearTicks` of appearing.
- **PHY-39.** Node: letting go of jump at the fifth tick reaches less than 0.6 of the full jump's height; with
  `apexGravity` 0.5 the time spent above 0.9 of the top height is longer than with 1; a head that clips a corner by
  0.1 m slides round it and one that clips by 0.2 m is stopped. Each of these rules set to 0 is off.
- **PHY-40.** Node: on the ramp `capsuleRotation3D` tilts by `leanShare` of the slope within 1 degree and never
  past `leanMost`; with one ray hitting it is upright. `landingMark3D` is null on the ground and the ground under
  the capsule in the air.
- **PHY-41.** Browser, on the phone, tablet and computer profiles: the capsule fixture walks by the stick and jumps;
  shots at 0.5 s and 3 s show it moved; the landing mark is under it in the air. A recorded play of the fixture
  replays to the same hash.

**M3-9, world play**

- **PHY-42.** Node (34): walking 8 m at `speed` on stone asks for `step-stone` ten times, and at sprint speed the
  same distance takes fewer ticks between steps; a 3 m fall asks for `land-stone` louder than a 1 m fall.
- **PHY-43.** Node (42): below `fallBelow` for 35 ticks nothing happens; on the 36th the capsule is at the respawn
  place with no speed and `deaths` has not changed. For 60 ticks after, a danger area does not hurt it and no
  landing is recorded; on the 61st it does.
- **PHY-44.** Node (44): inside a gravity area with `scale` 0.3 a jump goes more than twice as high; in two areas the
  smaller scale applies; after leaving, a jump is its usual height.
- **PHY-45.** Node (45): standing in a danger area takes `amount` once a second by life's own safety; a death area
  kills on the tick of entry; both are step 14's `hurt` and `kill`, called and not copied (the test spies the
  import).
- **PHY-46.** Node (47): entering a checkpoint sets the respawn place, asks for its sound once and sets core's
  checkpoint mark once; standing in it and entering it again do neither; a second checkpoint replaces it.
- **PHY-47.** Node (48): touching a door asks for the level change once; leaving and touching it again within one
  second does nothing, and after one second works.
- **PHY-48.** Node (51): `appearAt3D` puts the capsule at `hoverHeight` over the ground under the named start, facing
  the camera place given, grounded within 4 ticks and with no landing recorded. A start over nothing returns false.
- **PHY-49.** Node (52): entering a win area completes its goal once, and the final area makes `finalDone` true;
  after a load the goals read as before and neither fires again.
- **PHY-50.** Node (58, 56): a landing and an appearance each add one puff that is gone after
  `ticksFromSeconds(0.4)`; a landing at 12 m/s asks for a rumble of strength within 0.01 of 0.33 for 200 ms and one
  at 5 m/s asks for none. Neither changes the hash.
- **PHY-51.** Node (14-q c): a danger area's sensor is 0.9 of its region and a checkpoint's 1.1; `fair` on an area
  wins; a capsule that brushes the drawn edge of a danger region is not hurt.
- **PHY-52.** Node: the play room in code and in JSON, with every pick used once in a recorded play, replays to the
  same hash from both, and a save at each area's entry tick loads to the same end. `automata check` refuses the play
  room when `automata.json` does not list `life`, `levels` and `goals`, naming the one that is missing. No file of
  `world-play` imports `landing-feel`, and none of `landing-feel` imports `world-play`.
- **PHY-53.** Browser, three profiles: in the play-room fixture the capsule reaches the checkpoint, falls off, comes
  back there, and walks through the door; shots at 0.5 s and 3 s differ. `life.respawn.position2D` is the respawn
  place on the map plane.

**M3-10, the brains' senses**

- **PHY-54.** Node (68): `sees3D` is true in range, in the cone and in the open; false behind a wall, outside the
  cone and past `range`. `hears3D` is true at `loudness` in the open and false at the same distance behind a wall.
- **PHY-55.** Node: `senseFacts3D` sets `brain.<id>.sees` and `brain.<id>.hears`, and a step 14 brain whose want
  reads them changes what it does. A recorded play replays to the same hash. `automata check` passes a brain whose
  `walk-to-3d` names a sector, refuses one that names no sector or portal with its line and the fix, and step 14's
  `paths-check` reports nothing for either.
- **PHY-56.** Browser and Node: a townsperson with `walk-to-3d` in the harbour, a kinematic body with no floating
  capsule, walks round the closed gate, and takes the shorter way once `setPortal3D` opens it. Both routes are the
  same places twice.

**M3-6, routes and maps in 3D**

- **PHY-57.** Node: `packages/worlds` builds, its 14 parts each print a row inside their budgets, and its
  architecture test passes with the parts table's order.
- **PHY-58.** Node: every file reachable from `packages/worlds/src/index.ts` imports physics only with `import type`
  from `@automataframework/physics/kinds`. Importing `@automataframework/worlds` in plain Node loads no WebAssembly,
  and still works with the physics package's folder hidden from the resolver. `package.json` lists physics under
  `peerDependencies`, marked optional, and not under `dependencies`.
- **PHY-59.** Node: every import of extensions under `packages/worlds` is of a public entry,
  `@automataframework/extensions/<name>`, never a path into the package. Reported by each M3 unit:
  `git diff --stat <the unit's base> -- packages/extensions` is empty, and the budget rows `extensions/paths`,
  `extensions/maps` and `extensions/rest` print the counts the base had.
- **PHY-60.** Node: `createPathMap3D` over a graph gives, for the same blockers, the route step 14's
  `createPathMap` gives, place for place and cost for cost. No file under `packages/worlds/src` holds a search of
  its own (the test looks for a heap or an open list and for a second `findRoute`).
- **PHY-61.** Node: `nextPlace3D` returns `walking` with the next place until the walker is within `reach`, then the
  place after, then `arrived`; with a blocker closed on the way it returns the new route's next place on the next
  call; with no way it returns `blocked` and takes the route when a way opens.
- **PHY-62.** Node: `fromMap2D(toMap2D(place))` gives `x` and `z` back within `1e-9`; `updateMap3D` finds the place
  step 14's `updateMap` finds for the same point; `pinMap3D` pins at the map point of a world place.

**M3-7, crafted pieces and the compiler**

- **PHY-63.** Node: `craftPiece3D` of the bench gives one model whose triangles are closed (every edge shared by two
  triangles of one part), with flat normals of length 1, and one collider shape for each solid part.
- **PHY-64.** Node: a piece with 257 parts, a part with a size of 0, an unknown shape and an unknown field are each
  refused with the piece's name and the fix.
- **PHY-65.** Node: the harbour in code and read from JSON compile to the same scene (`writeScene3D` byte for byte),
  the same `PathsFile`, the same `MapFile` and the same `positions3D`.
- **PHY-66.** Node: the compiled scene is accepted by `sceneKind3D` with physics' components handed in, which are
  the only ones a compiled scene uses (worlds' own `area3D` and `start3D` come in M3-9), and resolves with every
  piece under its sector.
- **PHY-67.** Node: the compiled `PathsFile` passes `pathsSchema`: every cost a whole number of 1 or more, each door
  a blocker, at most 4,096 places. A world over that is refused with the count and the fix.
- **PHY-68.** Node: `automata check` refuses, each with file, line and fix: a portal that names a missing sector, a
  placed piece that names a missing piece, a `model` that is not a `model3D` asset, a surface the model's file
  cannot draw, two sectors with one id, and an `environment3D` file in a game without the worlds package.
- **PHY-69.** Node: a piece with `"surface": "splat"` compiles to an object with that surface, a piece without one
  leaves it out, and a crafted piece is `mesh`. M1's rule then chooses (3D-25).
- **PHY-70.** Node: a `mesh` shape reads the triangles of a fixture `.glb` through M1's reader; a ball rests on it;
  on a dynamic body it is refused.
- **PHY-71.** Node: the 3D starter lists the `build-a-piece` skill, and the piece its example writes passes PHY-63.

**M3-8, the world's questions, doors and round trips**

- **PHY-72.** Node: in the harbour, `ground` under a bench is the bench and beside it the floor with ground `stone`;
  `sight` across the closed gate is blocked and across the open gate is clear; `sectorAt` names the sector of a
  place and null outside every sector.
- **PHY-73.** Node: `route` from the quay to the yard goes through the gate when it is open and is null when it is
  closed and there is no other way. The answer is step 14's `findRoute` (the test spies the import).
- **PHY-74.** Node: `setPortal3D` closes the blocker, raises its version and enables the leaf's collider in the same
  tick: a body, a ray and a route are all stopped on that tick and all pass on the tick it opens. A save between the
  two loads with the gate as it was.
- **PHY-75.** Node, with `15-scene`: `writeScene3D(compiled.scene)` read back resolves to the same objects and world
  matrices; after a sector is moved through `changeObject3D` and the game reloads, its pieces, colliders and regions
  are all at the new place and one overridden piece keeps its own value.
- **PHY-76.** Node, with `S2-world`: the code harbour and the JSON harbour give the same colliders (the same
  snapshot text) and a recorded play replays to the same hash from both.
- **PHY-77.** Node, with `14-map`: the compiled `MapFile` passes `mapSchema` and `mapsProblems` with the compiled
  paths as its reference; every map place id is a graph place and a sector; `canTravel` reads a sector's `travel`.
- **PHY-78.** Browser, both of M1's backends: in the harbour a splat tree in front of a crafted wall has the tree's
  owner where they overlap, and the wall's with the wall in front, read with `readTargets3D()` through the packed
  depth; the two backends agree on every pixel that is not an edge.
- **PHY-79.** Browser, three profiles: the world fixture draws under `automataLook3D`, the capsule walks from the
  quay to the gate, and the full map's Map tab shows both sectors from the compiled map. Shots at 0.5 s and 3 s
  differ.
- **PHY-80.** Node: no file under `packages/worlds/src` tests a shape against a shape or a ray against a shape: the
  test finds no intersection sum outside calls on `WorldQuery3D`.

**M3-11, two bones**

- **PHY-81.** Node: `twoBone3D` puts the tip on a target in reach within `1e-6` for 200 fixed targets, keeps both
  bone lengths, and bends toward the pole.
- **PHY-82.** Node: for a target past full stretch the chain is straight and points at it; for a target on the root
  it folds and does not return a number that is not finite.
- **PHY-83.** Node: twice gives the same bits, and the part imports only `maths` and core.

**M3-12, the pose solver**

- **PHY-84.** Node: `poseSolverLayer3D(...)` is assignable to M2's `PoseLayer3D` (a type test), and runs through
  `stepFigures3D(world, more)` with no other change to a game. The layer writes only `local`: a test hands
  `poseFigure3D` a frozen `pose3D.matrices` from the tick before and the solver neither reads nor changes it. The
  unit's report names the commits of M2-2 and M2-4 it was built on.
- **PHY-85.** Node, on `bendyFull`: on a 15 degree ramp, with a fake `WorldQuery3D`, both feet sit on the ground
  within 0.01 read with `jointWorld3D`, the lower foot's leg is longer, and the hips dropped by the shortfall and no
  more than `hipDropMost`.
- **PHY-86.** Node, on `bendyFull`: a reach in range puts the hand on the target within 0.01; out of range the arm is
  straight toward it; with `grip3D` the hand has that turn.
- **PHY-87.** Node: the head and neck turn toward `lookAt3D` in the 0.6 and 0.4 shares and stop at 70 and 40
  degrees.
- **PHY-88.** Node: over a playing clip, joints outside the solver's chains are exactly the clip's; alone, `stand`
  is the rest pose with feet planted and `walk` moves the stride phase by the distance `root` moved. On bendy, which
  has no legs and no lower arms, only the look runs and every other joint is bit for bit what it was. On a rig with
  none of the landmark names the layer leaves `local` bit for bit as it got it and throws nothing.
- **PHY-89.** Node: a layer's weight eases in and out through `springToward` with no jump between ticks larger than
  the spring allows; a 300-tick run with every layer on replays to the same `pose3D` bits and the same hash, and a
  save in the middle loads to the same end.
- **PHY-90.** Node, in `packages/physics`: with Rapier's `worldQuery3D()` on the ramp of M3-3's `falling-boxes`
  fixture, `bendyFull`'s feet land where PHY-85's fake put them, within 0.01.
- **PHY-91.** Browser: the pose fixture shows M2's procedural test figure `bendyFull`, drawn as M2-4 draws it,
  standing on a slope with both feet down, reaching for a box and looking at it; shots at 0.5 s and 3 s are shown
  in the pull request. No final base figure is used.

**Every unit**

- **PHY-92.** `pnpm lint`, `pnpm knip`, `pnpm typecheck`, `pnpm test`, `pnpm build`, the line budgets and the
  reached browser tests pass. A walk on a real phone is run and shown in the report, or written "not tested".

## Decisions taken under overnight auto-approval

For the owner to keep or overrule on waking. Each is reversible before its unit is built.

| # | Decision | Why | To overrule |
|---|---|---|---|
| D1 | `@dimforge/rapier3d-deterministic-compat` at exactly `0.21.0`, Apache-2.0, is a runtime dependency of `@automataframework/physics` only | The owner chose Rapier (2026-12-02 04:29 UTC: it joins "with the step that needs" it; 2026-12-16: "Yes, Rapier underneath"). `0.21.0` is what #72 ran and the registry's latest. The deterministic build is what makes replays and rollback exact | **Owner, before M3-1 merges:** a new package dependency is the owner's to approve. Say another version or build. One line in one `package.json` |
| D2 | Two new packages, `physics` and `worlds`, not one, and not folders in `extensions` or `3d` | `extensions` must not depend on the 3D package or physics, or 2D games would install them. The 3D package must not depend on physics, or every 3D game would load Rapier (PHY-4). World play needs step 14's pieces, the scene file and physics together, so it sits above all three. Physics is an optional peer of worlds, so routes, maps and the compiler install no Rapier | Fold `worlds` into `physics`: every world then installs and loads Rapier, and physics comes to depend on `extensions` |
| D3 | Core gets its own `sine`, `cosine`, `arcCosine` and `angleOf`, ported from #72's `trig.ts` with whole-word names | `Math.sin` may differ in the last bit between engines, which breaks a replay and online rollback. Core has none today | Use `Math` and accept that a replay is exact only in the engine that recorded it |
| D4 | The world port (`WorldQuery3D`) is a type in core, and its one adapter is in physics | Cameras (17 to 19) and the pose solver sit in the 3D package, which must never import physics | Put the port in the 3D package: core then cannot name it for step 14's pieces |
| D5 | A body has a string id and the game never sees a Rapier number; the id tables are saved with the snapshot | #72's map of numbers to ids was lost on load | Hand out Rapier's numbers |
| D6 | Touches are worked out by listing overlaps after each step and kept in the state, not read from Rapier's event queue | An event read in one tick and used in the next is lost by a save between them | Use the event queue and accept one lost event after a load |
| D7 | `physics3D` and `movement3D` are config kinds, and the same data in code through `physics3D(data)` and `movement3D(data)` | One shape, two ways to write it, as M1's D9 | Code only |
| D8 | The hover's spring, tolerances, ledge numbers, speed limits, lean rays and steady frames are the old template's, read from its settings file on 2026-12-20. The capsule's sizes, hover height and rays, and every movement and jump number, are this spec's starting values | The owner asked for the capsule to be ported (2026-12-02 14:03 UTC). The template is a private repository, so only those numbers and the three file names the roadmap already cites are here, and none of its code | **Owner, before M3-4's numbers are called final:** say the numbers may be public and the M3 values stand. M3-5's report lists each movement and jump value beside the template's. Only defaults change |
| D9 | 13a-q (d), the newest direction wins, is not in M3 | It is a rule of core's input reader, the same in 2D and 3D, and `core/input` is at 745 of 750 lines and must be split first | Add a unit that splits `input` and builds it |
| D10 | `paths-3d` and `maps-3d` live in `@automataframework/worlds` and import step 14's public entries. No file under `packages/extensions` changes | They take 3D places and a world port, and `extensions` must not depend on the 3D package or physics (D2). The budgets agree: `extensions/paths` is at 299 of 300, `extensions/maps` at 242 of 250 and `extensions/rest` at 247 of 250, and the rule is to split, never raise | Put them in `extensions` after splitting its `rest` part, with the 3D package as an optional peer |
| D11 | The compiler emits a real `PathsFile` and `MapFile`, so step 14's search, blockers, minimap, Map tab and fast travel run unchanged | It is what "reuse" and "round-trips" mean with no second implementation | A 3D-only graph type and a second map |
| D12 | A hard piece is a list of at most 256 small solid parts (box, 12-sided cylinder, wedge) merged into one model. Nothing is copied from Anatomy, and it is not a dependency | Anatomy is an agent skill for drawings, not a mesh library. Its way of working is what fits | **Owner, before M3-7:** say if Anatomy's own code or more part shapes are wanted |
| D13 | Soft things draw as M1's solid splats. M3 adds no blended splat mode | M1's D3 keeps Ink Studio's blended renderers for later; one depth and owner picture is what the outline needs | **Owner, before M3-7:** say soft splats must blend. That is a draw mode in `splatSurface3D`, after M1's D3 is answered |
| D14 | The 3D respawn place lives in `WorldPlay3D`, and `life.respawn.position2D` is set to its map point | Step 14's `Life` is 2D and at its place in `extensions`; widening it would change that package | Widen `Respawn` to a place in step 14 |
| D15 | The pose solver waits on the world port (M3-3), not on the capsule, though the roadmap says `16b` waits on `16a` | It needs the ground under a foot, which is a query. Nothing in it reads a capsule | Hold M3-12 until M3-5 as well. Nothing else moves |
| D16 | Falling off the world is not a death: no death moment and `deaths` is not counted | The roadmap says "come back at the last checkpoint", and counts deaths under part 46, a different pick | **Owner, with M3-9:** say a fall counts as a death. One call to `kill` |
| D17 | Dust puffs and the landing mark are drawn with M1's solid shapes in a new `effects` part | M1 has no blending, and both are small | Wait for Beautify |
| D18 | `area`, `capsule`, `physics`, `pose` and `region` join `bothForms` in `tests/dimension-names.test.ts` | 2D physics (13a) will have each of them. No export uses those words today, so nothing fails | Leave the list as it is |
| D19 | The fixtures are preview routes; the public examples follow each package's first publish. That is two first publishes for the owner, `@automataframework/physics` and `@automataframework/worlds`, each with its own npm Trusted Publisher, beside M1's `@automataframework/3d` | As M1. A package is not on npm until the owner's first publish, and `publish.yml` is not changed here | Build the examples from the workspace, or fold the packages (D2) to have one publish |
| D20 | The brains' 3D walk is the action `walk-to-3d`, not `walk-to` | Step 14's `paths-check` checks every `walk-to` against listed `paths` files and would refuse a world's places. `extensions` does not change (D10) | Teach `paths-check` about compiled worlds, in `extensions` |

## Boundaries

- Not in M3: cameras (`17` to `19`), cutscenes (`20`), baking (`15-bake`), the base figure and clips (`15a`), 2D
  physics (`13a`), Beautify, joints, vehicles, ragdolls, cloth and online play of a physics game beyond the
  determinism this spec proves.
- One new runtime dependency (D1). No new `devDependencies`.
- No file under `packages/extensions` changes. No budget that exists today is raised.
- No `.svelte` file, mockup-approved screen, workflow or protection changes. `publish.yml` is not touched: the two
  packages' first publish and trusted publishers are the owner's.
- Only the files each unit lists. `docs/queue.md`, the roadmap and the owner rules are updated outside feature
  branches, as the 2026-12-19 rule says.
- Nothing from the owner's own figure and world builders is in this spec or in M3's code. From the old template
  there are the three file names the roadmap already cites and the hover's numbers (D8), and no code.

## Risks

- **M0 and M1 are not built yet.** Their seams are assumed from M1's audited spec. Each M3 unit takes the names that
  land, and the lists in [What M3 builds on](#what-m3-builds-on) are what to compare.
- **M2's spec is in review, not merged.** M3-12 is written against pull request #353 at
  `c2c0eb5b0e5c0b5e8bcc36a5f1b381e537a3c007`. If its pose seam changes before it merges, the
  [pose solver](#the-pose-solver-16b) section and PHY-84 to PHY-91 follow it. Nothing else in M3 waits on M2.
- **A snapshot every serialise costs time and bytes.** The dirty flag takes one a tick at most. PHY-26 measures it.
  If rollback at 200 bodies is too slow, the fix is a smaller world a room, not a second save format.
- **Rapier names beyond #72's were not checked.** M3-1 reads them from the package's type file first. A missing
  feature stops the unit with the evidence.
- **The capsule's feel depends on numbers** (D8): the hover's are the template's and the rest this spec's. They are
  defaults in one file.
- **Rapier's WebAssembly is large.** It loads only in a game that imports physics. M3-3's report gives the built
  size of the fixture with and without it.
- **A whole-number route cost rounds distance to a tenth of a metre.** Two routes within that of each other tie,
  and step 14's fixed tie order picks the same one every time.
- **Software rendering in CI never proves speed.** The reports say "not measured" for frame time, as today.
