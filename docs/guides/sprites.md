# Sprites

![Two readers in the night library](pictures/sprites.png)

Put a transparent picture in the manifest as `runner`. In the prepare step draw it at the player’s
feet. Set the pivot to the middle of the lower edge so a change of direction keeps the feet planted.

```ts
import type { Renderer, Vector2D } from '@automataframework/core'
import { drawSprite2D } from '@automataframework/2d'

function drawRunner(renderer: Renderer, feet: Vector2D, left: boolean) {
  drawSprite2D(renderer, 'runner', feet, { pivot: [0.5, 1], flipX: left, filter: 'nearest' })
}
```

In the night library, drag to move around the readers. Watch the shelves slide past the figures.
Try a different pivot and look for a jump as the sprite flips.

[Reproduce](../guides.md#reproduce-a-picture) state [`sprites`](states.json) from [`hd2d`](../../packages/3d/examples/hd2d/src/play.ts)
with `automata shot --tick 0 --size computer --file sprites.png`.
