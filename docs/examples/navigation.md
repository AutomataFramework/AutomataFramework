# Walk to the tower roof

Bake [the tower plan](navigation3D.json). Read `navigation-mesh.json` and `world.json` from the same build. The mesh gives the walkable floors. The ladder in the hall connects them.

```ts
import { findPath, readNavigation, walkerFor } from '@automataframework/worlds'

const routes = readNavigation(meshFile, worldFile.navigationLinks3D ?? [])
const guide = { position3D: { x: 2, y: 0, z: 1 }, facing3D: { x: 0, y: 0, z: 1 } }
const roof = { x: 7, y: 5, z: 6 }
const onFoot = findPath(routes, guide.position3D, roof, { refuse: ['ladder'] })
// The stairs reach the landing. Only the ladder reaches the roof.
const walker = walkerFor(guide, routes, { version: 0, closed: {} }, 2)
walker.moveTo(roof)

function update() {
  return walker.tick(({ name, type }) => {
    if (name === 'link.started') playMove(type)
    if (name === 'link.ended') resumeWalking()
  })
}
```

The guide first walks five centimetres up to the baked floor, then approaches the ladder. Call `update` once per simulation tick until it returns `false`. At two metres per second the ladder's cost of five takes 2.5 seconds. Save the guide with the game state. After loading, call `walkerFor` on the restored guide and continue ticking.

`onFoot.status` is `partial`. Its last step stops on the nearest reachable polygon. A query fails if either endpoint lies more than half a metre from the mesh. Use `automata check` to find misplaced links.
