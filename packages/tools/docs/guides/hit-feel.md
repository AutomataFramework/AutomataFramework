# How a hit feels

![Crates and barrels in the physics example](pictures/hit-feel.png)

Start with a single collision, such as the first crate touching the floor. In the collision handler
emit one event when contact begins. A resting crate must stay quiet.

```ts
import { Events, type Simulation } from '@automataframework/core'

function impact(simulation: Simulation, x: number, y: number) {
  simulation.trigger(Events.hit, { position2D: { x, y } })
}
```

Pair the event with a short sound in `config/feel.json`. Play the same input with the sound muted.
Then add a small camera response and try reduced motion. Keep damage in the tick so both runs end
with the same health.

[Reproduce](../guides.md#reproduce-a-picture) state [`hit-feel`](states.json) from [`physics`](../../packages/examples-3d/physics/src/main.ts)
with `automata shot --tick 0 --size computer --file hit-feel.png`.
