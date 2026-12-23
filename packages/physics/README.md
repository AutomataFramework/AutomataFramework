# @automataframework/physics

Load the engine once before starting a game. Each game owns its world through its simulation host.

```ts
import type { SimulationHost, Start, World } from '@automataframework/core'
import { addBody3D, loadPhysics3D, startPhysics3D } from '@automataframework/physics'

const engine = await loadPhysics3D()

export function init(_start: Start, _world: World, host: SimulationHost) {
  startPhysics3D(host, engine)
  addBody3D(host, 'ball', { type: 'dynamic', shapes: [{ shape: 'sphere', radius: 0.25 }] }, { x: 0, y: 2, z: 0 })
  return { ball: 'ball' }
}
```

Use metres, kilograms and seconds. Up is positive y. A box takes its full size and a capsule includes both caps in its height. The game steps physics after each update and includes the world in saves and replays. Keep string ids in game state. Pass the simulation or its host first to every body, query and capsule call. Call `host.destroy()` when done.

Import schemas from `@automataframework/physics/kinds` to validate descriptions without loading Rapier. The runtime uses deterministic Rapier 0.21.0 (Apache-2.0).
