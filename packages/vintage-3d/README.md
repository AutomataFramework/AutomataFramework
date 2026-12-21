# @automataframework/vintage-3d

Render a built scene and the stage’s mesh or splat draws on a native grid with 360 pixels on the short side. The display uses bilinear reconstruction and a soft bloom.

```ts
import { openStage3D, readBuiltScene3D, readLightField3D } from '@automataframework/3d'
import { vintageCorePipeline3D } from '@automataframework/vintage-3d'

const lightField = readLightField3D(lightBytes)
const scene = readBuiltScene3D(shellBytes, { light: lightField })
const vintage = vintageCorePipeline3D({ lightField, atmosphere: 'day' })
const open = openStage3D({ scene, looks: [vintage] })
```

Set `look3D` to `vintage` in the game manifest. Select `surface: "splat"` in a figure recipe to use the splat bake. Supply RGBA8 images keyed by material in `textures` to replace procedural colour. Keep images and cloth bindings stable while a pipeline is open. Update cloth offsets in place.

Palette, silhouette edges and hybrid screen settings are reserved for the later presentation pass. They default to off.

For readback, `postSolid` sees opaque surfaces and `beforePresent` sees glass and faded draws. Transparent surfaces preserve the depth and owner behind them. Assign separate owners to adjacent opaque panels when comparing interior pixels across backends.
