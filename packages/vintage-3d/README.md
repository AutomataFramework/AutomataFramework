# @automataframework/vintage-3d

Render a built scene and the stage’s mesh or splat draws. True colour uses a native grid with 360 pixels on the short side. The display uses bilinear reconstruction and a soft bloom.

```ts
import { openStage3D, readBuiltScene3D, readLightField3D } from '@automataframework/3d'
import { vintageLook3D } from '@automataframework/vintage-3d'

const lightField = readLightField3D(lightBytes)
const scene = readBuiltScene3D(shellBytes, { light: lightField })
const feet = { x: 3.4, y: 0, z: 1.32 }
const vintage = vintageLook3D({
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

Change the look between frames with `vintage.update({ atmosphere: 'rain', lessMotion: true })`. The same call can replace the sun, lamps, light field and contact pools. Day has light haze, dusk has warm highlights and cool shadows, night has a navy sky, rain adds moving streaks and wet reflections, and fog reduces distant contrast. Less motion freezes the rain and turns off lamp and display flicker.

For a fixture, append a `vintageBox3D(material, position3D, size3D, owner)` mesh to the scene before opening it. Position is the centre and size is in metres. The courtyard uses the centres of its `glow` boxes as lamp positions.

The optional effects default to off. Set `edges: true` to darken the inside of a figure’s silhouette by one native pixel. Set `palette: 'resurrect64'` or supply 1 to 64 `#rrggbb` strings for ordered dithering and nearest scaling. Palette mode rounds the shorter display dimension divided by 360 to the nearest integer, with a minimum scale of one. It rounds the native dimensions up to cover the entire display. A 1280 × 580 canvas uses 640 × 290 native pixels and 2 × 2 display blocks. Set `hybridScreen: true` for scanlines and a colour mask. Native readback includes the weather, edges and palette. Bloom and the screen mask affect only the display.

Open `/looks/?atmosphere=dusk&palette=resurrect64&edges=1&crt=1&surface=splat` to try all four switches. Press A to cycle the weather, P for the palette, E for edges, T for the screen and V for splats. Drag, use the arrow keys or move the right stick to orbit. Click the canvas for mouse look and press Escape to release it. Press C to recenter.

For readback, `postSolid` sees opaque surfaces and `beforePresent` sees glass and faded draws. Transparent surfaces preserve the depth and owner behind them. Assign separate owners to adjacent opaque panels when comparing interior pixels across backends.

## Explore Lantern Hall

Open [the hall and terrace](../examples-3d/sectors/src/main.ts) at `/sectors/`. Choose Next view, press V or use gamepad button 4 to move between four hall stations and the terrace. Drag to look around, press A to change the atmosphere and P to toggle the palette. The two windows and doorway overlook a sloping terrace with an opening in the floor.

The example builds [the plan](../examples-3d/sectors/public/content/hall.json) into a shell and light field. The crate and the wood wall next to it share the lantern light. In daylight, luminous panels emit less light. Run `automata inspect --route /sectors/` to compare the five atmospheres and the indexed dusk view.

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
