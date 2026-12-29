# Give a hit weight

List `{ "kind": "feel", "id": "feel", "path": "config/feel.json" }` in the manifest's `content`. Save [this table](feel.json) at that path.

Add `createFeel()` beside `module2D()` or `module3D(...)`. Pass a table to `createFeel(table)` to keep the same data in code.

```ts
import { createFeel, defineGame, Events, shared } from '@automataframework/core'
import { module2D, drawSprite2D } from '@automataframework/2d'

const yard = shared('yard', { guard: { x: 200, y: 90 } })

export const game = defineGame({
  modules: [module2D(), createFeel()],
  shared: [yard],
  update({ yard }, simulation) {
    if (simulation.input.wasPressed('attack'))
      simulation.trigger(Events.hit, {
        position2D: yard.guard, direction2D: { x: 1, y: 0 }, strength: 0.8, target: 'yard.guard',
      })
  },
  systems: {
    onPrepare: [(view, renderer) => drawSprite2D(renderer, 'guard', view.shared(yard).guard)],
  },
})
```

List the `guard` image and bind `attack` in your game. The first matching row wins. An omitted strength means 1. In 3D, pass `position3D` and `direction3D`. Add `"particles": "sparks"` for [an emitter](emitters.md) or `"sound": { "id": "thud", "pitchSpread": 0.1 }` for a sound you have listed.

Each hit plays its own sound and burst. Both stages draw each particle in the colour sampled from its emitter. The strongest shake, kick, flash and vibration play once per tick, including requests from commands. A stronger online correction adds the extra kick to the movement still visible. Ten heavy hits still freeze only six ticks. Use `gameTick(simulation)` for deadlines and animation. In 3D, `cameraRig3D` holds the current pose during hitstop and continues the blend on the next active tick. During a freeze the input clock keeps recording, and the first active tick receives the waiting presses and commands.

Squashes shorter than ten ticks ring at the frequency ceiling for one step per tick. A second squash hit adds to the guard's current squash and keeps its velocity. To move a custom camera, sample the renderer once per frame and apply the result to the resting pose. The sample includes the player's gain. Less motion halves both offsets and kick and removes roll.

```ts
import { cameraShake, cameraShakeLimits, clamp, type Renderer } from '@automataframework/core'

function cameraOffset(renderer: Renderer) {
  const shake = cameraShake(renderer)
  if (!shake) return { x: 0, y: 0, roll: 0 }
  const { offsetPixels, kickPixels, rollRadians } = cameraShakeLimits
  const x = shake.across * offsetPixels.x + shake.kick2D.x * kickPixels
  const y = -(shake.up * offsetPixels.y + shake.kick2D.y * kickPixels)
  return {
    x: clamp(x, -2 * offsetPixels.x, 2 * offsetPixels.x),
    y: clamp(y, -2 * offsetPixels.y, 2 * offsetPixels.y),
    roll: shake.roll * rollRadians,
  }
}
```

Less motion reduces movement and skips slow motion. Hit flash and controller vibration use the player's settings. Online games ignore slow motion. Hitstop always lasts the same number of input ticks for everyone.

## Give a landing weight

For a floating 3D capsule, keep one `createLandingFeel()` result per character. Import it and `updateLandingFeel` from `@automataframework/worlds/play`. After moving the capsule each tick, call `updateLandingFeel(simulation, feel, capsule, tick, appearedAt)`. A stone floor uses `land-stone` and `step-stone`. The capsule counts fractional steps in `stepPhase`. Pass `{ stride: 0.8 }` as the last argument for a fixed 0.8 metre step.

With `createFeel()`, a landing at 9 metres per second adds 0.2 camera trauma and a downward kick. At twice that speed, trauma reaches 0.4. Any `land` row in your table replaces the stock feedback, even below that row's threshold. For example, this row keeps the surface sounds and gives hard landings a smaller shake without vibration.

```json
{ "id": "light-landing", "event": "land", "fromStrength": 0.5, "camera": { "trauma": 0.1 } }
```

For variable vibration, set `haptics.minimumStrength` to a fraction of `haptics.strength`. Vibration grows from the row's threshold to full impact, with that fraction as its floor. Omit it for fixed vibration.
