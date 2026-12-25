---
name: choose-a-look
description: Use when choosing Vintage or Modern for a 3D game, setting the light or changing picture quality.
---

# Choose a look

Choose Vintage for a low-resolution picture with optional silhouette edges.
Both looks can use palette art. Set `"palette": "resurrect64"` on a sectors plan and run
`automata environment build` to get `public/built/<id>/materials/<name>.palette.png`.
Give both adapters the decoded copies as a `palette` map keyed by material name.
Missing copies use the source. Choose Modern for shiny materials, baked light and live shadows.

`lookPresets3D` holds two frozen starting points, `"vintage"` and `"modern"`.
Make a `LookSettings3D` value with `lookSettings3D` or give the stage a preset name.

```ts
import { module3D, render3D } from '@automataframework/3d'
import { vintageLook3D } from '@automataframework/3d/vintage'
import { modernLook3D } from '@automataframework/3d/modern'
import { motionLevel } from '@automataframework/core'

const vintage = vintageLook3D({ lightField, textures: source, palette })
const modern = modernLook3D({ scene, lightField, materials, palette })
const modules = [module3D({ looks: [vintage, modern] })]

// In onPrepare, apply changes only when the player switches styles.
const stage = renderer.shared(render3D)
stage.setLook3D({ mood: 'dusk', textures: 'palette' })
stage.setLook3D('modern')
stage.quality(1)
stage.limitPixelRatio(1.5)
const adjustments = stage.lowered()
```

Read `modernTiers3D` for budgets. Change individual cells in `stage.look().passes` on a copy and pass it to
`stage.setLook({ passes })`. Each adjustment names the pass, original value, applied value and reason.

Set `look3D` to `"vintage"`, `"modern"` or an object such as `{ "preset": "modern", "mood": "night" }`
in the game manifest. Add `modules` to the game definition.
For one look, import only that look and list it alone. Check that the other stays out of the build (RST-45).
Modern matches the light field's baked maps to the scene by region. Supply `bakedMeshes` only to replace them.

The switch keeps the mood, pictures, texture filter, grade, filter and Less motion.
Read `stage.look3D().mood` for the current sky. Pick day, dusk, night, rain or fog. Modern adds the sun,
fog and grade from `moods3D`. For an outdoor scene, pass `film: { exterior: true }` to `modernLook3D`
to meter the light outdoors. Night already has cool sky light and warm lanterns. Its filter is neutral.
A filter adds a parametric grade. Your own controls win.

```ts
stage.setLook3D({ filter: 'warm', grade: { exposure: -0.25, vibrance: 0.2, vignette: 0.15 } })
stage.setLook3D({ textures: 'source', lessMotion: motionLevel(renderer) > 0 })
```

Use edges, bloom and the hybrid screen with retro lighting. Physical lighting offers
shadow cascades, resolution scale and a choice of tone curve. Less motion stops grain
in both looks and keeps the vignette.
Use quality 1 for Low, 2 for Medium and 3 for High. Modern uses Low on the fallback renderer.
Keep the look, tier, exposure and past frames out of `state.game`. Replay a walk and compare every tick (RST-46).
Switch on the same stage. Check the next frame keeps the camera and actors and frees the old picture (RST-47).
