# Muffle a sound behind a wall

This wall runs along `x = 0`. A sound on the other side reaches the listener at half volume with a lower low-pass cutoff.

```ts
import { createEngine, setSoundOcclusion } from '@automataframework/core'

const engine = createEngine()
setSoundOcclusion(engine, (ear, sound) => ((ear.x < 0) === (sound.x < 0) ? 1 : 0.5))
```

Use the same engine to build the game. Position the listener and play a sound with a 2D or 3D position. Move either across the wall. The preview lists a `wall` factor only while the sound is muffled. The product of all factors gives the reported loudness.

The callback affects playback only. The simulation's `hears()` rule still uses its own sight query. Call `setSoundOcclusion(engine, null)` to remove the filter from active voices.
