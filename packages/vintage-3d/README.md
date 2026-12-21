# @automataframework/vintage-3d

Render a built scene and the stage’s mesh or splat draws on a native grid with 360 pixels on the short side. The display uses bilinear reconstruction and a soft bloom.

```ts
import { openStage3D, readBuiltScene3D, readLightField3D } from '@automataframework/3d'
import { vintageCorePipeline3D } from '@automataframework/vintage-3d'

const lightField = readLightField3D(lightBytes)
const scene = readBuiltScene3D(shellBytes, { light: lightField })
const feet = { x: 3.4, y: 0, z: 1.32 }
const vintage = vintageCorePipeline3D({
  lightField,
  atmosphere: 'dusk',
  ambientStrength: 0.78,
  sun: {
    sunKey: 'dusk',
    direction3D: { x: -1, y: 0.74, z: 0.49 },
    colour: [1, 0.9, 0.72],
    strength: 0.14,
    shadowRadius: 5,
  },
  pointLights: [
    { id: 'door', position3D: { x: 4, y: 1.76, z: 0.73 }, radius: 2.05, colour: [1, 0.5, 0.18], strength: 0.48 },
  ],
  contactPools: [{ position3D: feet, radius: 0.55, strength: 0.56 }],
})
const open = openStage3D({ scene, looks: [vintage] })
```

Set `look3D` to `vintage` in the game manifest. Select `surface: "splat"` in a figure recipe to use the splat bake. Supply RGBA8 images keyed by material in `textures` to replace procedural colour. Keep images and cloth bindings stable while a pipeline is open. Update cloth offsets in place.

Use `ambientStrength` to scale the sky and probe fill independently of the sun and lamps. It defaults to 1. Lower it for more contrast between sunlit and shaded surfaces.

The sun direction points from the surface toward the sun. Set `sunKey` to the baked probe key and update the direction when the sun moves. The 1024 × 1024 shadow map follows the camera target in whole texels. Its half-width defaults to 8 metres. Move each contact pool with its figure or prop. The first 16 active pools darken nearby upward-facing surfaces.

Vintage picks the 32 active lamps nearest the camera target. Equal distances use the lamp ID, then input order. Where lamps overlap, their combined light rolls off smoothly while preserving the colour ratios. A cone points out from the lamp. Set `innerCos` above `outerCos` for a soft boundary. For replayable flicker, supply `time: () => tick / ticksPerSecond` and a lamp's `flicker` with fractional `amplitude`, `rate` in cycles per second and `seed` in radians. Time defaults to zero. Set `lessMotion: true` to hold the original strength.

Palette, silhouette edges and hybrid screen settings are reserved for the later presentation pass. They default to off.

For readback, `postSolid` sees opaque surfaces and `beforePresent` sees glass and faded draws. Transparent surfaces preserve the depth and owner behind them. Assign separate owners to adjacent opaque panels when comparing interior pixels across backends.
