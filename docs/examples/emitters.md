# Replay a burst of sparks

Save [sparks.json](sparks.json) as `content/sparks.json`. List it in the manifest with id `sparks` and kind `emitter`. List a `material3D` file named `ember` for the sparks.

Record the tick and place where the burst started. In `onPrepare`, read the particles for this frame.

```ts
import { gameTick, emitter, particlesAt3D, type Renderer, type SimulationView } from '@automataframework/core'

function sparksAtFire(view: SimulationView, renderer: Renderer, startTick: number) {
  const sparks = view.content(emitter, 'sparks')
  return particlesAt3D(sparks, { startTick, tick: gameTick(view), tickProgress: renderer.tickProgress })
}
```

Add each `position3D` to the fire's position when drawing. In 2D, list an image named `ember`, keep the third direction number at zero and use `particlesAt2D`. Its `position2D` is in pixels. The 3D offsets are in metres.

Age, life and the optional repeat interval are in seconds. With `"repeat": 0.25`, a new burst starts every quarter second. At half a second, three bursts are still alive. Seeking straight to that tick gives the same particles in the same order, newest burst first.

For reduced motion, use the file's `lessMotion` choice. Show a still frame for `still` or omit the burst for `none`. The sampler never reads player settings or advances the game's random stream.
