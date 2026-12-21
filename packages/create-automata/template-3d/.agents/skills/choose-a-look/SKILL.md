---
name: choose-a-look
description: Use when choosing Vintage or Modern for a 3D game, setting the light or changing picture quality.
---

# Choose a look

Choose Vintage for a low-resolution picture with optional silhouette edges.
Both looks can use palette art. Set `"palette": "resurrect64"` on a sectors plan and run
`automata environment build` to get `public/built/<id>/materials/<name>.palette.png`.
Pass decoded RGBA pictures by material name to `materialTextures3D({ textures: 'palette', source, palette })`
from the 3D package. Give its `textures` to Vintage and its `materials` to Modern.
Missing copies use the source. Choose `textures: 'source'` to use the originals.
Choose Modern for rough or shiny surfaces, baked light and live shadows.
Use the same built scene, light field and camera for both.

```ts
import { materialTextures3D, openStage3D } from '@automataframework/3d'
import { vintageLook3D } from '@automataframework/vintage-3d'
import { modernLook3D, modernTiers3D, moods3D } from '@automataframework/modern-3d'
import { motionLevel } from '@automataframework/core'

const art = materialTextures3D({ textures: 'palette', source, palette })
const vintage = vintageLook3D({ lightField, atmosphere: 'day', textures: art.textures })
const modern = modernLook3D({ lightField, materials: art.materials, mood: 'day', lessMotion: () => motionLevel() > 0 })
const open = openStage3D({ looks: [vintage, modern], scene })
const stage = await open(options)
stage.look('modern')
stage.quality(1)
stage.limitPixelRatio(modernTiers3D.low.pixelRatio)
```

Set `look3D` to `vintage` or `modern` in the game manifest. Pass the shell's stage options to the opener.
For one look, import only that look and list it alone. Check that the other stays out of the build (RST-45).
Modern matches the light field's baked maps to the scene by region. Supply `bakedMeshes` only to replace them.

Pick day, dusk, night, rain or fog from `moods3D`. Change both versions of the same place together.

```ts
vintage.update({ atmosphere: 'dusk', lessMotion: motionLevel() > 0 })
await modern.update({ mood: 'dusk' })
stage.look('vintage')
```

Read Less motion again when the player changes it. In Vintage it stops the screen flicker.
In Modern it stops grain and the small shifts between frames.
Use quality 1 for Low, 2 for Medium and 3 for High. Modern uses Low on the fallback renderer.
Keep the look, tier, exposure and past frames out of `state.game`. Replay a walk and compare every tick (RST-46).
Switch on the same stage. Check the next frame keeps the camera and actors and frees the old picture (RST-47).
