# Your first 3D game

![The starter player faces the first gold cube](pictures/first-3d.png)

Choose 3D in `npm create automata@preview`. Start the game and use WASD or the left stick to walk
to each gold cube. Press L during the walk. The style changes while the player keeps their place.

Trace the player through `src/game.ts`. The game creates a figure once and uses its current pose to
draw each frame. The shoulder camera follows the player. Change its distance in `src/camera.ts` and
walk the same route. Check that the nearest cube stays visible when you turn.

[Reproduce](../guides.md#reproduce-a-picture) state [`first-3d`](states.json) from [`starter-3d`](../../packages/create-automata/template-3d/src/main.ts)
with `automata shot --tick 0 --size computer --file first-3d.png`.
