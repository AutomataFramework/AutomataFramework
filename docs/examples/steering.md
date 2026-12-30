# Pass another walker on the way to the gate

Use a level stretch of [the navigation mesh](navigation.md). Give each walker a unique id and save its last velocity with its position and route.

```ts
import { secondsFromTicks } from '@automataframework/core'
import { steer, walkerFor, type NavigationRoutes } from '@automataframework/worlds'

export function crossing(routes: NavigationRoutes) {
  const blockers = { version: 0, closed: {} }
  const actors = ['guide', 'guest'].map((id, index) => ({
    id,
    position3D: { x: index ? 6 : 2, y: 0, z: 3 },
    velocity3D: { x: 0, y: 0, z: 0 },
    facing3D: { x: index ? -1 : 1, y: 0, z: 0 },
  }))
  const walkers = actors.map((actor) => walkerFor(actor, routes, blockers, 2))
  walkers[0]!.moveTo(actors[1]!.position3D)
  walkers[1]!.moveTo(actors[0]!.position3D)

  return function update() {
    const wishes = walkers.map((walker, index) => {
      const actor = actors[index]!
      return walker.wish(actor.id, 0.3, actor.velocity3D)
    })
    const velocities = steer(wishes, [], secondsFromTicks(1))
    for (const [index, walker] of walkers.entries()) {
      actors[index]!.velocity3D = velocities[index]!
      walker.tick(() => {}, velocities[index])
    }
    return actors
  }
}
```

Call `update` once per simulation tick. Collect every wish before moving anyone. Each result belongs to the walker at the same index. For a fixed post, pass its world `position3D` and its `navigationObstacle3D.radius` as a `Round` in the second argument to `steer`.

Steering works in the horizontal plane. Group walkers by floor and leave room beside the path to pass. The mesh walker follows height changes and links with its usual movement.
