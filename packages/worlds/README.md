# @automataframework/worlds

Use a paths graph and a map in a 3D game without installing physics.

Give `createPathMap3D(paths, positions3D)` one world position per graph place in file order.
Start a walk with `requestRoute` from `@automataframework/extensions/paths`.
Call `nextPlace(map, blockers, walk, position3D, reach)` each tick. While walking, steer the body toward the returned
`position3D`. Reach ignores height. Changing a blocker replans from the last reached place.

A map plane has an `origin3D` and a positive `scale` in map units per world unit.
`toMap2D` projects x and z. `fromMap2D` and `mapPlace` ask for ground downward from the origin's height
and return null when there is no hit within reach. Place the origin above the terrain.
`updateMap3D` and `pinMap3D` share the map's discovery flags and pin slots.

## Link two environments

In an `environment3D` portal, keep `from` as a local sector id. Use `to: 'yard'` for another sector in
the same environment. To name an arrival in another file, write the destination like this.

```json
{
  "environment": "port",
  "sector": "dock",
  "portal": "gate"
}
```

List both environments in `automata.json`. Run `automata check` to verify that the gate touches the dock
in the port. The local route ends at the departing portal.

When the player crosses, set the current sector to `crossPortal(simulation, portal)`. For a local
crossing it returns the sector immediately. For another environment it also asks the host to load
the destination. Keep the asset server in the host.

```ts
import { environmentLoader } from '@automataframework/worlds'
import { startGame } from '@automataframework/shell'
const prepareLoad = environmentLoader(assets, (next) => {
  current = next
})
startGame(game, { prepareLoad })
```

The host pauses at that tick. `loadEnvironment(assets, 'port')` reads the built shell, any anatomy
listed in the bake, and the light field. Its `world` includes bodies, navigation and sectors. Only a
complete group replaces the old one. For manual loads, call the returned `release()` after replacing it.
The [harbour example](../examples-3d/world/src/main.ts) uses the same loader.

## Detach a figure region

Give the pilot's glove the same region byte on the mesh or cloud and in the figure file.
List the sockets it carries. The first socket sets the loose body's starting transform.
An empty list uses the figure root.

```json
{
  "regions": [{ "id": "glove", "index": 37, "sockets": ["grip", "wrist"], "radius": 0.1 }]
}
```

Register the feature before building the engine. With the 3D and physics modules installed,
the glove falls against fixed scenery. Set `emitter` on the region to choose a burst.
For a cap, set `capFor: 37` on a separate mesh part or `automataCapFor` in its primitive extras.

```ts
import { createEngine, Events, observe } from '@automataframework/core'
import { detachPart3D } from '@automataframework/worlds'

const engine = createEngine()
detachPart3D(engine)
engine.observers(observe(Events.hit, (simulation, hit) => {
  if (hit.target === 'pilot') detachPart3D(simulation, 'pilot', 'glove')
}))
```

To start with the glove missing, call `detachPart3D(engine, 'pilot', 'glove')` instead.
The first tick that finds the pilot releases each held item. Observe `Events.unavailable`
on the figure and `Events.lostContact` on the item. Read `gameStore(simulation, 'worlds:detached')`
for saved regions. Give independently damaged actors distinct figure IDs.
