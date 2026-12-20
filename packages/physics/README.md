# @automataframework/physics

Load the engine once before starting a game. Each game creates its own world in `init`.

```ts
import { addBody3D, loadPhysics3D, startPhysics3D } from '@automataframework/physics'

const engine = await loadPhysics3D()

export function init() {
  startPhysics3D(engine)
  addBody3D('ball', { type: 'dynamic', shapes: [{ shape: 'sphere', radius: 0.25 }] }, { x: 0, y: 2, z: 0 })
  return { ball: 'ball' }
}
```

Use metres, kilograms and seconds. Up is positive y. A box takes its full size and a capsule includes both caps in its height. The game steps physics after each update and includes the world in saves and replays. Keep string ids in game state. Release the game context when done.

Import schemas from `@automataframework/physics/kinds` to validate descriptions without loading Rapier. The runtime uses deterministic Rapier 0.21.0 (Apache-2.0).
