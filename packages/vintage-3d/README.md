# @automataframework/vintage-3d

Render a built scene and the stage’s mesh or splat draws. True colour uses a native grid with 360 pixels on the short side. The display uses bilinear reconstruction and a soft bloom.

```ts
import { lookSettings3D, openStage3D, readBuiltScene3D, readLightField3D } from '@automataframework/3d'
import { vintageLook3D } from '@automataframework/vintage-3d'

const lightField = readLightField3D(lightBytes)
const scene = readBuiltScene3D(shellBytes, { light: lightField })
const feet = { x: 3.4, y: 0, z: 1.32 }
const vintage = vintageLook3D({
  lightField,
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
const look = lookSettings3D('vintage', { mood: 'dusk' })
const open = openStage3D({ scene, looks: [vintage], look })
```

To start at dusk from the manifest, omit `look` and set `"look3D": { "preset": "vintage", "mood": "dusk" }`.
The stage passes retro `LookSettings3D` to the adapter's `configure` method.
Use [both adapters](../3d/README.md#switch-presets) to switch lighting during play.

Select `surface: "splat"` in a figure recipe to use the splat bake. Supply RGBA8 images keyed by material in `textures` to replace procedural colour. Keep images and cloth bindings stable while a pipeline is open. Update cloth offsets in place.

Use `ambientStrength` to scale the sky and probe fill independently of the sun and lamps. It defaults to 1. Lower it for more contrast between sunlit and shaded surfaces.

The sun direction points from the surface toward the sun. Set `sunKey` to the baked probe key and update the direction when the sun moves. The 1024 × 1024 shadow map follows the camera target in whole texels. Its half-width defaults to 8 metres. Move each contact pool with its figure or prop. The first 16 active pools darken nearby upward-facing surfaces.

Vintage picks the 32 active lamps nearest the camera target. Equal distances use the lamp ID, then input order. Where lamps overlap, their combined light rolls off smoothly while preserving the colour ratios. A cone points out from the lamp. Set `innerCos` above `outerCos` for a soft boundary. For replayable flicker, supply `time: () => tick / ticksPerSecond` and a lamp's `flicker` with fractional `amplitude`, `rate` in cycles per second and `seed` in radians. Time defaults to zero. Call `stage.setLook3D({ lessMotion: true })` to hold the original strength.

Use `stage.setLook3D({ mood: 'rain', lessMotion: true })` between frames. Use `vintage.update` to replace the sun, lamps, light field and contact pools. Day has light haze, dusk has warm highlights and cool shadows, night has a navy sky, rain adds moving streaks and wet reflections, and fog reduces distant contrast. Less motion freezes the rain and turns off lamp flicker.

Solid shell walls block point lights. Windows and open doors transmit light. To close a doorway, pass `doors: () => [{ min3D, max3D }]` to the look. Return the current world-space bounds of each closed door every frame and omit open doors.

Pass `sectors` from the built world when opening the look. Rain and puddles stay outside the horizontal bounds of each `interior` or `roofed` sector below its ceiling. With only a shell, Vintage uses the bounds of downward-facing ceiling meshes. Split irregular shelters into rectangular bounds for a closer fit.

For a fixture, append a `vintageBox3D(material, position3D, size3D, owner)` mesh to the scene before opening it. Position is the centre and size is in metres. The courtyard uses the centres of its `glow` boxes as lamp positions.

Vintage draws in true colour and scales the native grid with bilinear filtering. The shorter side stays at 360 pixels. Call `stage.setLook3D({ edges: true })` to darken the foreground pixel at a depth step or a figure’s silhouette to 65% of its colour. Call `stage.setLook3D({ hybridScreen: true })` for sharper scaling and a colour mask. Scanline harmonics fade out when the display has too few pixels to show them. Both switches default to off. Native readback includes weather and edges. Bloom and the screen mask affect only the display.

[Prepare palette textures](../build-3d/README.md#prepare-a-picture) before opening either look.
Pass the copies as `palette` alongside the original `textures` in `vintageLook3D`.
Call `stage.setLook3D({ textures: 'palette' })` to use the copies or choose `'source'` to return to the originals.
Vintage lights the selected art in true colour. Lighting and weather can change its colours on screen.

Open `/looks/?atmosphere=dusk&edges=1&crt=1&surface=splat` to try the effects. Press A to cycle the weather, E for edges, T for the screen, V for splats, P for textures and L for Style. Drag, use the arrow keys or move the right stick to orbit. Click the canvas for mouse look and press Escape to release it. Press C to recenter.

For readback, `postSolid` sees opaque surfaces and `beforePresent` sees glass and faded draws. Transparent surfaces preserve the depth and owner behind them. Assign separate owners to adjacent opaque panels when comparing interior pixels across backends.

## Explore Lantern Hall

Open [the hall and terrace](../examples-3d/sectors/src/main.ts) at `/sectors/`. Choose Next view, press V or use gamepad button 4 to move between four hall stations and the terrace. Drag to look around and press A to change the atmosphere. The two windows and doorway overlook a sloping terrace with an opening in the floor.

The example builds [the plan](../examples-3d/sectors/public/content/hall.json) into a shell and light field. The crate and the wood wall next to it share the lantern light. In daylight, luminous panels emit less light. Run `automata inspect --route /sectors/` to compare the five atmospheres and the terrace.

## Inspect a built plan

The [courtyard example](../examples-3d/looks/src/main.ts) exposes
`vintageInspection3D(options, scene, views, game, subject)` as `globalThis.__automata3D.inspect`.
Pass stage options with a separate canvas, the built scene, and a list of `{ station, settings }` pairs.
The game factory receives `true` for the background pass. Omit just the figure with owner ID `subject`
in that pass. Keep the camera fixed and draw the other figures in both passes.

Run `automata inspect --route /looks/` with the [build package](../build-3d/README.md) installed.
The inspection stage draws at tick zero with seed 7. It shifts the projection right by the requested
number of native pixels and reads 640 × 360 RGBA, 16-bit owners and linear depth. Counts cover the
active sun and up to 32 point lights, plus geometry draws and triangles in the colour pass.
The command releases the stage. Direct callers should call `release()` when finished.
