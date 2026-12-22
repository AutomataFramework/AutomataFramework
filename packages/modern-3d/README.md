# @automataframework/modern-3d

Use `modernLook3D` for physically based lighting on a [3D stage](../3d/README.md).
Open `/modern/` on the preview to compare the same gallery under five moods.
Press M for Mood, T for Tier, V for Splat and L for Style.

## Light a built scene

Read the shell and light field from the same [environment build](../build-3d/README.md#baked-light).
Pass the resulting opener to the game shell as `stage`.

```ts
import { openStage3D, readBuiltScene3D, readLightField3D } from '@automataframework/3d'
import { modernLook3D } from '@automataframework/modern-3d'

const lightField = readLightField3D(lightBytes)
const scene = readBuiltScene3D(shellBytes, { light: lightField })
const modern = modernLook3D({ lightField, film: { exterior: true } })
const open = openStage3D({ scene, looks: [modern], look: 'modern' })
```

The adapter matches baked lightmaps to scene meshes by region. Supply `bakedMeshes` to override that
mapping. Use `film.exterior` for outdoor exposure. If you replace the light field, await
`modern.update({ lightField: nextField })` before drawing.

Pass source materials as `materials` and decoded [palette copies](../build-3d/README.md#prepare-a-picture)
as `palette`, both keyed by material name. Call `stage.setLook3D({ textures: 'palette' })` to replace
only the colour textures with available copies. Normal maps and other material settings stay in place.

## Adjust quality

On WebGPU, `stage.quality(1)`, `stage.quality(2)` and `stage.quality(3)` select Low, Medium and High.
WebGL2 uses Low. Low uses FXAA. Medium and High add temporal anti-aliasing and bloom.
High also uses ground-truth ambient occlusion to attenuate specular reflections in crevices.

The Modern preset uses dynamic resolution, the tier's shadow cascade count and ACES tone mapping.
For a fixed scale and a different tone curve, call
`stage.setLook3D({ resolutionScale: 0.8, toneMap: 'AgX' })`. The scale accepts 0.5 through 1.
Use `shadowCascades` to lower the tier's count or `'tier'` to restore it.
See [switching presets](../3d/README.md#switch-presets) to keep the same camera and actors in Vintage.
