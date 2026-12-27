# Your first 2D game

![The starter’s flashing lights notice](pictures/first-2d.png)

Run `npm create automata@preview`, choose 2D and follow the printed install and start commands.
Read the flashing lights notice before playing. Use the arrows or a stick to walk the white square
to three yellow squares. The last pickup ends the run.

Open `public/content/yard.json`. Change the first coin’s x coordinate from 260 to 140. Reload the
yard and check that the first trip is shorter. The scene supplies positions, the tick moves the player,
and the renderer reads those positions. To change the pace of all three trips, change the player’s
speed in `src/things.ts` instead.

The starter uses Nano Stores to track the player and coin.
In `src/things.ts`, `sharedDeepMap` defines the `yard` store. Read the player's current speed
with `simulation.shared(yard).get().player.speed` during a tick.

[Reproduce](../guides.md#reproduce-a-picture) state [`first-2d`](states.json) from [`starter`](../../packages/create-automata/template/src/main.ts)
with `automata shot --tick 0 --size computer --file first-2d.png`.
