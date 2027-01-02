# Shadows in the courtyard

At High or Ultra, open `/looks/?look=modern&areaLights=on&atmosphere=night`.
Change `areaLights=on` to `areaLights=off` to compare the light on the paving.
The panel is 3 metres wide and 0.6 metres high. Its `direction3D` points down and towards the wall.
Vintage uses a point at its centre and reports `area lowered` in the trace.

All presets start with `areaLights` at zero. Set the pass to at most 2 at High or 8 at Ultra.
The first panels in scene order fill those slots independently of point and spot lamps.

Open `/looks/?look=modern` and change the atmosphere. Compare the paving under the open sky with the sheltered walls. Repeat with `/looks/?look=vintage` and `/looks/?lighting=painted`. Each view uses the same baked sky shares and bent normals as the sky changes.

For baked daylight, place a `lightPortal3D` component at a window with `size2D: [2, 1]`.
Rotate the object's local XY plane to match the opening and rebuild the environment.
The baker aims sky rays through the rectangle first. Walls still block those rays.

Compare the courtyard paving at `/looks/?paving=parallax` with the same view at `/looks/`.
Look down and turn to see the mortar shift with the view. The example uses the red channel
of the cobble picture as height. Try `paving=detail` for fine grain, `paving=triplanar` for
world projection or `paving=broken` to vary the repeating pattern. Each option changes only
the cobbles. Use `&look=modern` or `&lighting=painted` to compare lighting.
For a close look at the grain, set `antiAliasing` to `'off'` on the active quality tier.
Physical lighting keeps it off on both WebGPU and WebGL2.

Open the courtyard at `/looks/?look=vintage`. Compare the shaded ground beside the walls at Medium and High.
High uses a half-resolution depth search. Ultra samples at full resolution. Both apply 60% of the
ambient darkening before the palette and screen effects. The marks under the watchmen are contact pools
placed by the game and stay visible at every level.

At Medium or above, compare `/looks/?look=vintage` with `/looks/?look=vintage&clouds=layer`.
The blue gradient should stay the same through gaps in the clouds.

Open `/looks/?look=vintage&sky=scattering&fog=height&clouds=layer` at Medium or above.
Add `&lighting=painted` to compare the same sky over painted surfaces. Try `fog=distance` or
`fog=froxel`. High and Ultra also accept `clouds=volume`. WebGL2 falls back to analytic height
fog and a cloud layer. Remove the parameters to return to the preset.

Use Sky to cycle through Day, Dusk, Night and Rain. Look for the cobble texture under the lamps at Night
and the sky reflected in puddles during Rain. The [lighting test](tests/lighting.spec.ts) checks the
floor in both conditions and compares Day lightness between Vintage and Modern. The cobbles should
be brightest in Day. At Dusk, compare the left lamp post and centre lantern hood with the paving.
Both should look like dark iron under the warm light.

Open `/looks/?gpuCulling=1` at Medium or higher to try indirect mesh draws. Pause the camera behind a crate, then walk around it. Objects should appear as soon as the crate clears them. WebGL2 keeps CPU culling and direct draws.

Switch to Modern on WebGPU and look at the foot of a crate in sunlight. High takes eight steps toward
the sun and Ultra takes sixteen. Set `contactShadows` to zero in the chosen quality level to isolate
the ambient contribution. Modern on WebGL2 keeps the Low preset.

The [room test](../../3d/tests/features/render-graph/occlusion.spec.ts) measures the two effects separately.
On the shadowed strip beside the box, the 60% setting lowered the average displayed channel by 12.97
out of 255. The test checks the colour before grading against the ambient multiplier to within one byte.
With Vintage's default screen pass, changing the contact step count from zero to sixteen left every pixel unchanged.

To see contact shadows with retro or painted lighting, apply this change in the courtyard's
`select` function after choosing the lighting, then view the scene at Medium.

```ts
const passes = structuredClone(stage.look3D().passes)
passes.medium = { ...passes.medium, post: 'film', hdr: true, exposure: 'reduction', contactShadows: 4 }
stage.setLook3D({ passes, toneMap: 'ACES' })
```

With the film settings above, open `/looks/?look=vintage&sky=scattering&fog=froxel` on WebGPU.
Pan slowly past the roofline and check that the fog continues into the sky. Add `&lighting=painted`
to check the same transition at night. The [atmosphere test](../../3d/tests/engine/atmosphere-board.spec.ts)
also isolates ambient light and checks that taking a photo clears the fog history.

Compare the paving at the base of a sunlit wall with `contactShadows: 0`. The
[render test](../../3d/tests/engine/post-board.spec.ts) also checks that the sky fades toward the horizon
and that the physical screen pass grades refracted water after mixing it with the light from the bottom.

## Light the courtyard with a panorama

Put a linear equirectangular HDR or EXR picture in the game files. In the active `atmosphere3D`
file, add an `environment` entry pointing to that picture. For example, use
`"environment": { "map": "assets/courtyard.hdr", "strength": 1, "turn": 0 }`.

Change `turn` to 180 to rotate the light half a turn about positive Y. Raise `strength` to 2.5
and compare the reflection on metal with the diffuse light on stone. The visible sky and the
baked lighting stay the same. Remove the entry to restore the preset light.

The [environment test](../../3d/tests/engine/environment-board.spec.ts) makes its own two-colour
panorama and compares both materials under physical, retro and painted lighting.

## Outlines

Open `/looks/?look=vintage&edges=1&seams=1` and compare it with `/looks/?look=vintage&edges=1`.
Look for single lines along the masonry and at clothing boundaries. The figures' eyes and lips
keep their painted detail. In `/looks/?look=modern&edges=1`, the ink goes on after bloom and temporal
anti-aliasing. Use the same quality level for both sides of a comparison. At night, Low lights
the courtyard with four of its five lanterns. Medium draws all five.

## Compare the sun and lamps separately

Set `sunShadow` to `'off'`, `'map'` or `'cascades'` on the same quality tier. A map follows the camera target.
Cascades use `shadowReach`, `shadowSize` and `shadowTaps`. Set `shadowCascades` to zero to disable either sun path.
A lamp with `shadow: true` can still cast a shadow when the sun is off.

With physical lighting, set `sunShadow: 'map'` and `localShadows: 2` to see the sun and two lamps cast shadows
together. On WebGL2, a fitted map leaves room for up to four shadow-casting lamps under the Low light limit.
The [courtyard test](../../3d/tests/engine/shadows-water-board.spec.ts) compares the floor behind each pillar
with and without the lamp shadows.

This example adds a shallow basin to a retro scene. Change `lighting` to `'painted'` for painted surfaces.
To compare the two post-processing paths, change `post` to `'film'` and set `hdr` to `true`.

```ts
const medium = {
  ...vintage.passes.medium,
  sunShadow: 'cascades' as const,
  localShadows: 2,
  refraction: true,
  caustics: true,
  waves: 4,
}
const look = createLook({ ...vintage, passes: { ...vintage.passes, medium } }, {
  water: { bounds: [-1.85, -1.15, 1.85, 2.7], height: 0.15, depth: 0.4 },
})
```

## Material recipes

Open [the material station](/looks/?station=material-recipes&recipe=outline-hull). The watchman stands
in front of the wall. The keeper stands behind it. Change `recipe` to compare the same scene.

| Recipe | Look for |
| --- | --- |
| `off` | The two figures with the extra pass disabled. |
| `outline-hull` | A dark line around the visible parts of both figures. |
| `outline-through-wall` | Orange where the wall hides the keeper. The visible surface writes stencil bit 1. |
| `hit-flash` | White light added to the visible surfaces. |
| `rim-highlight` | Cyan light strongest at grazing angles. |
| `x-ray` | A cyan silhouette behind the wall. |

Append `&lighting=physical`, `&lighting=retro` or `&lighting=painted`. Compare the flash and rim with
`&strength=0`. To use a recipe, copy its two JSON files into your game, list both as `material3D`
content and set `materialPasses` to at least 1 on the active tier. Pass the first material's id to
`drawFigure`. Set `instanceUniforms: { 0: 1 }` for a flash or `instanceUniforms: { 1: 1 }` for a rim.
A missing strength slot contributes no light. Choose Splat to compare the point clouds without the
mesh effect. Choose it again to restore the recipe.

## Compare consecutive frames

Register a filter with `module3D({ filters: [delay], looks })` and add a matching entry to the look.
This example holds each input for one frame. Changing `historySource` to `'self'` with full persistence
holds the first output until the next cut or resize.

```ts
import { lcdFilter, type ScreenFilter } from '@automataframework/core/render'

const delay: ScreenFilter = {
  ...lcdFilter,
  name: 'delay',
  space: 'upscale',
  filter: 'nearest',
  historySource: 'input',
}
const entry = { id: 'delay', name: 'delay', on: true, settings: { mask: 0, grid: 0, persistence: 1 } }
```

The photo pass runs before `delay`. Its uniforms receive the native scene size in `nativeWidth` and
`nativeHeight` and the display size in `width` and `height`. When `historyReset` is true, the shader
samples the current input for both images.
