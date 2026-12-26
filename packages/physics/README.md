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

Both engines accept `static`, `rigidbody` and `kinematic`. Reading a 3D scene or prefab upgrades `fixed` to `static` and `dynamic` to `rigidbody`. Set a kinematic body's velocity each tick or choose `movedBy: 'position'` and call `moveBodyTo2D` or `moveBodyTo3D` with its next position. A moving platform then carries the bodies standing on it. Use `placeBody2D` or `placeBody3D` to teleport instead.

Set `linearDamping` or `angularDamping` on a 2D body to slow its motion or spin. Both rates are per second. The engine keeps Rapier’s defaults for any rate you omit.

A `oneWay` shape marks a ledge for a character controller. Saves and rollbacks preserve that mark. A crate collides with the ledge from either side.
