# @automataframework/3d/look

Use `createLook()` for Modern, or pass a frozen preset and optional scene resources. `createLook(vintageLowPixel)` uses 240 lines and snaps vertices. `createLook(vintageHighPixel)` uses 480 lines without snapping. Both use the automata56 palette.

For a custom look, pass a complete `LookSettings` value. Its `id` names the look and its `lighting` selects the shading model. Await `controls.update(changes)` before the next draw. `controls.frameTime(milliseconds)` feeds resolution scaling for film and physical looks and has no effect on screen-only retro looks.

For a single-renderer build, use the starter's `automata()` Vite plugins and pass a named preset directly to `createLook`. The build can then omit the unused shaders. A game that chooses lighting at runtime keeps both stage chunks and loads the selected one when the look opens.

## One engine

Lighting sets the shading model. The preset supplies starting values. Pass both presets to `module3D` when players can switch between them. Change `lighting` to `retro`, `physical` or `painted` on either preset. Explicit pass settings stay in effect across shading changes.

| Starting setting | Vintage | Modern |
| --- | --- | --- |
| Lighting and post | Retro, screen | Physical, film |
| Sky and fog | Gradient, distance | Gradient, height |
| Clouds and volumetric fog | Off | Off |
| Sun shadows | Map | Cascades |
| Local shadows, Low to Ultra | 0, 0, 0, 0 | 0, 0, 4, 8 |
| Refraction | Off | Medium and above |
| Grid and textures | 360 lines, source | Native resolution, source |
| Bloom steps, Low to Ultra | 1, 1, 1, 1 | 0, 3, 4, 6 |

Open `/modern/?station=one-engine&look=vintage&lighting=physical&post=screen` or use Walk after Monitor. Walk again to return to Bay. Mood (M) selects a switch and Splat (V) cycles its value. In `/looks/?station=one-engine&look=modern&lighting=retro&post=film`, use Sky (A) and Splat (V). Edges and Textures jump to the edge and palette switches and toggle them. In both examples Style (L) changes the preset and keeps your overrides. The same actions work on touch and gamepad.

| Query parameter | Choices |
| --- | --- |
| `look`, `lighting`, `post` | `vintage` or `modern`, `retro` or `physical` or `painted`, `screen` or `film` |
| `sky`, `fog`, `clouds` | `gradient` or `scattering`, `distance` or `height` or `froxel`, `off` or `layer` or `volume` |
| `sunShadow`, `localShadows`, `contactShadows` | `off` or `map` or `cascades`, 0 or 2, 0 or 4 |
| `refraction`, `palette`, `ditherFades`, `edges` | `false` or `true` |
| `gridLines`, `vertexSnap`, `affineWarp` | 0 or 240, 0 or 120, 0 or 0.5 |
| `antiAliasing`, `ambientOcclusion`, `bloom` | `off` or `fast` or `temporal`, `off` or `half`, 0 or 2 |

The controls show the requested settings. The adapter fits them to the device and tier. Scattering, froxel fog and cloud layers start at Medium. Volume clouds start at High. WebGL2 uses analytic height fog and a cloud layer. Temporal anti-aliasing needs film velocity and contact shadows need the film sun term. Screen skips both. A single sun map uses only the on/off part of the cascade count. Refraction enables waves and caustics. Use the pool in the gallery to see water.

`lookNotes` reports unused settings and missing inputs. Its two rule columns cover plain rendering and the shared engine. All three shading modes use the engine column.

## Vintage

Render a built scene and the stage’s mesh or splat draws. True colour uses a native grid with 360 pixels on the short side. The display uses bilinear reconstruction and a soft bloom.

```ts
import { module3D } from '@automataframework/3d'
import { createLook, vintage } from '@automataframework/3d/look'

const feet = { x: 3.4, y: 0, z: 1.32 }
const hall = createLook(vintage, {
  sun: {
    sunKey: 'dusk',
    direction3D: { x: -1, y: 0.74, z: 0.49 },
    colour: [1, 0.9, 0.72],
    strength: 0.14,
    shadowRadius: 5,
  },
  lamps: [
    {
      id: 'door',
      position3D: { x: 4, y: 1.76, z: 0.73 },
      range: 2.05,
      colour: [1, 0.5, 0.18],
      power: { retro: 0.48, physical: 480 },
      lamp: 'none',
      axis3D: { x: 0, y: 0, z: 0 },
      cone: { inner: 0, outer: 0 },
      shadow: false,
      reserved: [0, 0],
    },
  ],
  contactPools: [{ position3D: feet, radius: 0.55, strength: 0.56 }],
})
const modules = [module3D({ scene: 'hall', looks: [hall] })]
```

To start at dusk from the manifest, set `"look3D": { "preset": "vintage", "atmosphere": "vintage-dusk" }`.
The stage passes retro `LookSettings` to the adapter's `configure` method.
Use [both presets](README.md#switch-presets) to switch lighting during play.

Select `surface: "splat"` in a figure recipe to use the splat bake. Supply RGBA8 images keyed by material in `textures` to replace procedural colour. Keep images and cloth bindings stable while a pipeline is open. Update cloth offsets in place.

Set `ambientStrength` in the atmosphere file to scale the sky and probe fill independently of the sun and lamps. It defaults to 1. Lower it for more contrast between sunlit and shaded surfaces.

The sun direction points from the surface toward the sun. Set `sunKey` to the baked probe key and update the direction when the sun moves. The 1024 × 1024 shadow map follows the camera target in whole texels. Its half-width defaults to 8 metres. Move each contact pool with its figure or prop. The first 16 active pools darken nearby upward-facing surfaces.

Vintage picks the 32 active lamps nearest the camera target. Equal distances use the lamp ID, then input order. Where lamps overlap, their combined light rolls off smoothly while preserving the colour ratios. A cone points out from the lamp. Set `cone.inner` above `cone.outer` for a soft boundary. For replayable flicker, supply `time: () => tick / ticksPerSecond` and a lamp's `flicker` with fractional `amount`, `speed` in cycles per second and `seed` in radians. Time defaults to zero. Less motion holds the original strength.

Use `stage.setLook3D({ atmosphere: 'vintage-rain' })` between frames. Use `controls.update` from the `ready(controls)` callback to replace the sun, lamps, light field and contact pools. Day has light haze, dusk has warm highlights and cool shadows, night has a navy sky, rain adds moving streaks and wet reflections, and fog reduces distant contrast. Less motion freezes the rain and turns off lamp flicker.

Solid shell walls block point lights. Windows and open doors transmit light. To close a doorway, pass `doors: () => [{ min3D, max3D }]` to the look. Return the current world-space bounds of each closed door every frame and omit open doors.

Pass `sectors` from the built world when opening the look. Rain and puddles stay outside the horizontal bounds of each `interior` or `roofed` sector below its ceiling. With only a shell, Vintage uses the bounds of downward-facing ceiling meshes. Split irregular shelters into rectangular bounds for a closer fit.

The [room helper](../examples-3d/shared/src/room.ts) builds box meshes for the examples. Each box has a centre, a size in metres and a picking ID. The courtyard uses the centres of its `glow` boxes as lamp positions.

Vintage draws in true colour and scales the native grid with bilinear filtering. The shorter side stays at 360 pixels. Call `stage.setLook3D({ edges: true })` to darken the foreground pixel at a depth step or a figure’s silhouette to 65% of its colour. Edges default to off. Native readback includes weather and edges. Bloom affects only the display.

[Prepare palette textures](../world-builder/README.md#prepare-a-picture) before opening either look.
Pass the copies as `palette` alongside the original `textures` in `createLook(vintage, options)`.
Call `stage.setLook3D({ textures: 'palette' })` to use the copies or choose `'source'` to return to the originals.
Vintage lights the selected art in true colour. Lighting and weather can change its colours on screen.

Open `/looks/?atmosphere=dusk&edges=1&crt=1&surface=splat` to try the effects. Press A to cycle the weather, E for edges, T for the screen, V for splats, P for textures and L for Style. Drag, use the arrow keys or move the right stick to orbit. Click the canvas for mouse look and press Escape to release it. Press C to recenter.

For readback, `postSolid` sees opaque surfaces and `beforePresent` sees glass and faded draws. Transparent surfaces preserve the depth and owner behind them. Assign separate owners to adjacent opaque panels when comparing interior pixels across backends.

## Explore Lantern Hall

Open [the hall and terrace](../examples-3d/sectors/src/main.ts) at `/sectors/`. Choose Next view, press V or use gamepad button 4 to move between four hall stations and the terrace. Drag to look around and press A to change the atmosphere. The two windows and doorway overlook a sloping terrace with an opening in the floor.

The example builds [the plan](../examples-3d/sectors/public/content/hall.json) into a shell and light field. The crate and the wood wall next to it share the lantern light. In daylight, luminous panels emit less light. Run `automata inspect --route /sectors/` to compare the five atmospheres and the terrace.

## Inspect a built plan

The [courtyard example](../examples-3d/looks/src/main.ts) exposes its
[inspection helper](../examples-3d/shared/src/inspection.ts) as `globalThis.__automata3D.inspect`.
Pass stage options with a separate canvas, the built scene, and a list of `{ station, settings }` pairs.
The game factory receives `true` for the background pass. Omit just the figure with owner ID `subject`
in that pass. Keep the camera fixed and draw the other figures in both passes.

Run `automata inspect --route /looks/` with the [build package](../world-builder/README.md) installed.
The inspection stage draws at tick zero with seed 7. It shifts the projection right by the requested
number of native pixels and reads 640 × 360 RGBA, 16-bit owners and linear depth. Counts cover the
active sun and up to 32 point lights, plus geometry draws and triangles in the colour pass.
The command releases the stage. Direct callers should call `release()` when finished.

## Painted light

Open `/looks/?lighting=painted` to see the courtyard at night. Compare `/looks/?vertexLight=both` for vertex lamps. Add `&atmosphere=day` to compare the two under the same sky.

Use `stage.setLook3D({ lighting: 'painted' })` to keep the current preset and change its shading. An unpainted vertex starts at linear RGB `[0.16, 0.16, 0.17]`. Stream bytes below 128 darken that base. Values above 128 add light. Lamps use a gain of 1.6 and a falloff exponent of 2.5. A full shadow multiplies light by `[0.46, 0.54, 0.68]`.

Override any of these values in `painted`. Set `vertexLamps: false` for per-pixel lamps on large triangles. With retro lighting, set `painted: { vertexLamps: true }` to keep daylight and sum lamps at vertices. Materials with `vertexColour: 'light'` use the imported stream in retro, physical and painted shading. Plain omits it.

When reading a file, retro and painted lighting fill omitted pass settings from Vintage. Physical lighting uses the quality presets. Explicit pass settings take precedence. Switching the lighting on a loaded look keeps its resolved settings.

Each stroke has a stable id. Append it with `sceneKind3D().ops.addPaintedLight(file, scene.paintedLight, stroke)` and remove it with `removePaintedLight(file, scene.paintedLight, stroke.id)`. Apply the returned operation through the editor like any other content change.

```json
{
  "id": "window",
  "position3D": [2, 1, 3],
  "radius": 4,
  "colour": [1.25, 0.82, 0.4],
  "strength": 0.75,
  "mode": "add",
  "sector": "hall"
}
```

The first stroke starts every vertex at dark grey (0.25 per channel, byte 32). Strokes run in file order with linear falloff over the radius in metres. Use `add` for pools of light, `multiply` to darken creases and `replace` to set a colour at full strength. Omit `sector` to paint across boundaries. Byte 128 preserves the base light and 255 adds nearly one unit of linear light. Scenes without strokes have no stream.

A single scene and plan pair automatically. For multiple files the build looks for the scene matching the plan id. You can also pass `paintedLight: scene.paintedLight` directly to `bakeLight`. For an imported mesh, set the material's `vertexColour` to `tint` to multiply its base colour by `COLOR_0`, or to `light` to use it as a light stream. Plain records the omission in its trace.

## Modern

Use `createLook(modern)` for physically based lighting on a [3D stage](README.md).
Open `/modern/` on the preview to compare the same gallery under five moods.
Press M for Mood, T for Tier, V for Splat and L for Style.

### Light a built scene

Read the shell and light field from the same [environment build](../world-builder/README.md#baked-light).
Add the module to your game definition.

```ts
import { module3D, readBuiltScene, readLightField } from '@automataframework/3d'
import { createLook, modern } from '@automataframework/3d/look'

const lightField = readLightField(lightBytes)
const scene = readBuiltScene(shellBytes, { light: lightField })
const gallery = createLook(modern, { scene, lightField })
const modules = [module3D({ looks: [gallery] })]
```

The adapter matches baked lightmaps to scene meshes by region. Supply `bakedMeshes` to override that
mapping. To replace the light field, use the `ready(controls)` callback and await
`controls.update({ lightField: nextField })` before drawing.

Pass source materials as `materials` and decoded [palette copies](../world-builder/README.md#prepare-a-picture)
as `palette`, both keyed by material name. Call `stage.setLook3D({ textures: 'palette' })` to replace
only the colour textures with available copies. Normal maps and other material settings stay in place.

### Adjust quality

On WebGPU, `stage.quality(1)`, `stage.quality(2)` and `stage.quality(3)` select Low, Medium and High.
WebGL2 uses Low. Low uses FXAA. Medium and High add temporal anti-aliasing and bloom.
High also uses ground-truth ambient occlusion to attenuate specular reflections in crevices.

The Modern preset uses dynamic resolution, the tier's shadow cascade count and ACES tone mapping.
For a fixed scale and a different tone curve, call
`stage.setLook3D({ resolutionScale: 0.8, toneMap: 'AgX' })`. The scale accepts 0.5 through 1.
Use `shadowCascades` to lower the tier's count or `'tier'` to restore it.
See [switching presets](README.md#switch-presets) to keep the same camera and actors in Vintage.
