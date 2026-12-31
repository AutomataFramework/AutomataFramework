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

## Check sector visibility

Pass the original `world.sceneFile` from `readBuiltWorld` or `loadEnvironment` to
`createSectorOcclusionIndex`. The loader associates the sector loops and portals with that object.
A standalone scene or a copy of the file has no sector geometry.

```ts
import { createSectorOcclusionIndex, type BuiltWorld } from '@automataframework/worlds'

declare const built: BuiltWorld
const ear3D = { x: 2, y: 1, z: 2 }
const source3D = { x: 2, y: 1, z: 8 }
const index = createSectorOcclusionIndex(built.sceneFile)
index.setBox('door', true)
const clear = index.visible(ear3D, source3D)
const walls = index.wallsBetween(ear3D, source3D)
```

A ray can pass above an open yard. A ceiling blocks it in a roofed sector.
A shared wall counts once. A closed door or intact partition blocks the opening.
`setBox(id, true)` opens a door or removes a partition. `sectorsSeenFrom(id)` returns the sector
and all sectors connected through unblocked portals. Use `visible` for an exact line of sight.

For live play, register one presentation system. This example reads a saved door map and the
IDs of broken partitions. Let gameplay update those stores. Keep the index out of game state.

```ts
import { createEngine, sharedAtom, sharedMap, type Vector3D } from '@automataframework/core'
import type { BuiltWorld } from '@automataframework/worlds'

declare const built: BuiltWorld
declare const lamp3D: Vector3D, target3D: Vector3D
declare function showLight(visible: boolean): void

const engine = createEngine()
const doors = sharedMap('doors', built.blockers.closed)
const pieces = sharedAtom('pieces', [] as string[])
engine.shared(doors, pieces).systems({
  onPrepare: [
    built.prepareOcclusion(
      (view) => ({ closed: view.shared(doors).get(), broken: view.shared(pieces).get() }),
      (index) => showLight(index.visible(lamp3D, target3D)),
      engine,
    ),
  ],
})
```

Frame preparation applies the latest facts after simulation ticks, including before drawing
the first frame of a loaded game. Each new run starts from the scene's door and partition states.

## Muffle sound through sector walls

Pass the engine as the third argument to `prepareOcclusion` as above. Light and sound then use
the same index. Pass `undefined` for the second argument for sound alone. Opening a door or breaking
a partition changes the sound of an active loop on the next frame.

For a fixed layout, connect the index directly when you create the engine.

```ts
import { createEngine, setSoundOcclusion } from '@automataframework/core'
import { createSectorOcclusionIndex, sectorSoundOcclusion, type BuiltWorld } from '@automataframework/worlds'

export function roomEngine(world: BuiltWorld) {
  const engine = createEngine()
  const index = createSectorOcclusionIndex(world.sceneFile)
  setSoundOcclusion(engine, sectorSoundOcclusion(index))
  return engine
}
```

Each wall halves the volume down to 6% and filters out more high frequencies.
A 2D position uses `z = 0`. Simulation hearing stays unchanged.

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

## Break a panel

Give the scene object, its physics body and its sector partition the same ID. Set
`components.fracture3D` on the object or on a sector plan's asset placement. Choose
4 to 64 cells, a seed from 0 to 2147483647 and a material for the cut faces.

```json
{
  "fracture3D": { "cells": 24, "seed": 17, "inside": "chalk" }
}
```

Run `automata environment build` to cut the convex model into shards. A single box collider
supplies the cutting surface when present, so decorative trim can stay on the intact model. With one scene and one sector
plan, the build pairs them automatically. Otherwise give them the same ID.

```ts
import { createEngine, Events, observe } from '@automataframework/core'
import { breakPiece3D } from '@automataframework/worlds'

const engine = createEngine()
breakPiece3D(engine)
engine.observers(observe(Events.hit, (simulation, hit) => {
  if (hit.target === 'panel') breakPiece3D(simulation, 'panel')
}))
```

Use `breakPiece3D(engine, 'panel')` to break it on the first tick. With the physics
module installed, the body disappears from queries immediately. The 3D scene hides
the panel and `world.prepareOcclusion` opens the partition using `worlds:broken`.
Low, Medium, High and Ultra allow 8, 16, 32 and 64 loose bodies respectively.
Overflow becomes debris. Loading the save restores the opening without spawning shards.
