# @automataframework/physics

Load the engine once and add the module to the game. Each running game owns its world.

```ts
import { defineGame } from '@automataframework/core'
import { addBody3D, loadPhysics3D, physicsModule3D } from '@automataframework/physics'

const engine = await loadPhysics3D()

export const game = defineGame({
  modules: [physicsModule3D(engine)],
  start(_options, simulation) {
    addBody3D(simulation, 'ball', { type: 'rigidbody', shapes: [{ shape: 'sphere', radius: 0.25 }] }, { x: 0, y: 2, z: 0 })
    return { ball: 'ball' }
  },
})
```

Use metres, kilograms and seconds. Up is positive y. A box takes its full size and a capsule includes both caps in its height. The game steps physics after each update and includes the world in saves and replays. Keep string ids in game state. Pass the simulation or its host first to every body, query and capsule call. Call `host.destroy()` when done.

Import schemas from `@automataframework/physics/kinds` to validate descriptions without loading Rapier. The runtime uses deterministic Rapier 0.21.0 (Apache-2.0).

## Connect two bodies

After adding a post and a gate, put the anchors at the same point in their local frames. A hinge accepts a minimum and maximum angle in degrees. A ball turns freely and a fixed joint preserves the relative orientation.

```ts
import { addJoint3D, removeJoint3D } from '@automataframework/physics'

const hinge = addJoint3D(simulation, {
  type: 'hinge',
  from: 'post',
  to: 'gate',
  anchorFrom3D: { x: 0, y: 0, z: 0 },
  anchorTo3D: { x: -1, y: 0, z: 0 },
  axis3D: { x: 0, y: 1, z: 0 },
  limits: { min: 0, max: 90 },
})
removeJoint3D(simulation, hinge)
```

## Drop a crate in 2D

Load the 2D engine once before starting the game. Positions and sizes are in pixels, angles in degrees and velocities in pixels per second. Down is positive y. At the default 16 pixels per metre, gravity adds 156.96 pixels per second to the downward speed each second.

```ts
import { defineGame } from '@automataframework/core'
import { addBody2D, loadPhysics2D, physicsModule2D } from '@automataframework/physics/2d'

const engine = await loadPhysics2D()
export const game = defineGame({
  modules: [physicsModule2D(engine)],
  start(_options, simulation) {
    const floor = { shape: 'box', size2D: { x: 320, y: 16 }, ground: 'stone' } as const
    const crate = { shape: 'box', size2D: { x: 16, y: 16 } } as const
    addBody2D(simulation, 'floor', { type: 'static', shapes: [floor] }, { x: 160, y: 160 })
    addBody2D(simulation, 'crate', { type: 'rigidbody', shapes: [crate] }, { x: 80, y: 32 })
    return { crate: 'crate' }
  },
})
```

With `module2D({ scene: 'yard' })`, physics reads each object's `components.body2D` and the scene's tilemaps. It merges adjacent solid tiles and skips planes whose parallax differs from 1. For a generated map, call `addTilemapColliders2D(simulation, map)` after each edit. Without a scene, a named plane does not exclude the layer from collisions. Use `worldQuery2D(simulation).ground(position, reach)` to find the first solid surface below a point.

## Walk and jump in 2D

Give the hero a `characterController2D` component. It supplies its own rigid body. This scene places the hero at the default ride height above a floor.

```ts
import { defineGame, isDown, takePress } from '@automataframework/core'
import { addSceneBodies2D, loadPhysics2D, moveCharacter2D, physicsModule2D } from '@automataframework/physics/2d'

const engine = await loadPhysics2D()
const game = defineGame({
  modules: [physicsModule2D(engine)],
  systems: {
    onStart: [
      simulation => addSceneBodies2D(simulation, {
        format: 1, id: 'yard', kind: 'scene2D',
        objects: [
          { id: 'hero', position2D: { x: 0, y: -17.6 }, components: { characterController2D: {} } },
          { id: 'floor', position2D: { x: 0, y: 4 }, components: {
            body2D: { type: 'static', shapes: [{ shape: 'box', size2D: { x: 320, y: 8 } }] },
          } },
        ],
      }),
    ],
    onTick: [
      simulation => {
        const x = Number(isDown(simulation, 'right')) - Number(isDown(simulation, 'left'))
        moveCharacter2D(simulation, 'hero', {
          direction2D: { x, y: 0 },
          jumpPressed: takePress(simulation, 'jump'),
          jumpHeld: isDown(simulation, 'jump'),
          dropDown: takePress(simulation, 'down'),
        })
      },
    ],
  },
})
```

For file settings, use `characterController2D: { movement: 'walk' }` and list [this file](../../docs/examples/movement2D.json) as `config/walk.json` in the manifest.

```json
{
  "format": 1,
  "kind": "movement2D",
  "id": "walk",
  "mode": "sideView",
  "movement": { "wallSlideSpeed": 32, "wallJump": { "away": 72, "up": 104 } }
}
```

Use `oneWay: true` on a floor shape to let the character jump through or drop down. Other bodies still collide with both sides. A squeeze returns `'crushed'` after `crushTicks` consecutive ticks. The game chooses how to respond.

At 16 pixels per metre the default controller settles without bouncing through 224 px/s. In the [10 metre drop](tests/features/characters/side.test.ts) the last free-fall speed is 222.36 px/s. The centre dips to y = -17.1635 above a floor at zero and settles at -17.5356, within 0.1 px of -17.6. Faster falls can dip further. At 20 metres the measured dip is 2.37 px. A sufficiently fast fall can hit the solid collider or pass through a one-way floor between probes.

For `"mode": "topDown"`, steer on both axes. Set `gravity2D` to `{ x: 0, y: 0 }` in the world's physics settings. The controller turns gravity off for itself only. Without floor friction, give a crate `linearDamping`. With a value of 6 the [test crate](tests/features/characters/crates.test.ts) stops within 240 ticks of the last push.

## Scene characters and saves

In 3D, register `physicsComponents3D` with the scene reader, add the resolved scene with `addSceneBodies3D`, then call `moveCharacter3D` with a direction, sprint, jump press and jump hold each tick. The component is `characterController3D` and its optional `movement` names a `movement3D` file.

Both scene controllers trigger `Events.jump`, `Events.land` with the drop as strength, and `Events.step` for every stride. A stride defaults to 1.4 metres or 22.4 pixels at 16 pixels per metre. The unused distance carries over. Choose a finite, positive `stepDistance`. A tick that would generate more than 65,536 steps throws a range error.

To follow a scene character, give the target entity the same name as the scene object. The rig reads the capsule's feet, facing, velocity, support, landing speed and stride. A registered figure still supplies its bind-pose eye height.

```ts
import { subjectName } from '@automataframework/core'
import { cameraRig3D, useCamera3D } from '@automataframework/3d/scene'

// At setup, match the scene object with characterController3D.
const actor = simulation.spawn(subjectName({ name: 'hero' }))
useCamera3D(simulation, { target: actor, mode: 'firstPerson' })

// Each tick, after moveCharacter3D, read the shot from the cameras3D file.
const shot = cameraRig3D(simulation, 'view')
```

The physics module saves scene characters. If you call `addFloatingCapsule2D` or `addFloatingCapsule3D` yourself, keep the returned capsule in game state and pass `gameTick(simulation)` to its move function. Call `updateFloatingCapsule` before moving a 3D capsule.

Both engines accept `static`, `rigidbody` and `kinematic`. Reading a 3D scene or prefab upgrades `fixed` to `static` and `dynamic` to `rigidbody`. Set a kinematic body's velocity each tick or choose `movedBy: 'position'` and call `moveBodyTo2D` or `moveBodyTo3D` with its next position. A moving platform then carries the bodies standing on it. Use `placeBody2D` or `placeBody3D` to teleport instead.

Set `linearDamping` or `angularDamping` on a 2D body to slow its motion or spin. Both rates are per second. The engine keeps Rapier’s defaults for any rate you omit.

A `oneWay` shape marks a ledge for a character controller. Saves and rollbacks preserve that mark. A crate collides with the ledge from either side.
