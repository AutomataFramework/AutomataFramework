# @automataframework/worlds

Use a paths graph and a map in a 3D game without installing physics.

Give `createPathMap3D(paths, positions3D)` one world position per graph place in file order.
Start a walk with `requestRoute` from `@automataframework/extensions/paths`.
Call `nextPlace3D(map, blockers, walk, position3D, reach)` each tick. While walking, steer the body toward the returned
`position3D`. Reach ignores height. Changing a blocker replans from the last reached place.

A map plane has an `origin3D` and a positive `scale` in map units per world unit.
`toMap2D` projects x and z. `fromMap2D` and `mapPlace3D` ask for ground downward from the origin's height
and return null when there is no hit within reach. Place the origin above the terrain.
`updateMap3D` and `pinMap3D` share the map's discovery flags and pin slots.
