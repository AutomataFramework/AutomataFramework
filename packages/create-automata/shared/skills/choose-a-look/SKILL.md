---
name: choose-a-look
description: Use when choosing Plain, Vintage or Modern for a 3D game, setting the light or changing picture quality.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Choose a look

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

- Choose `plain` for flat colour and optional edges. Select this stage look with `stage.setLook('plain')`.
- Choose `vintage` for retro lighting and a 360-line grid. Set `gridLines` to 0 to turn off the grid.
- Choose `modern` for physical lighting, shiny materials, baked light and live shadows.

Set `look3D` in the manifest to a name or an object such as `{ "preset": "modern", "atmosphere": "night" }`.
Use `lookSettings` to make a `LookSettings` value from the frozen Vintage or Modern files in `lookPresets`.
Register the looks and filters you use.
Direct calls such as `createLook(vintage)` let the starter omit unused renderer chunks (RST-45).

```ts
import { module3D, plainLook, render } from '@automataframework/3d'
import { createLook, modern, vintage } from '@automataframework/3d/look'
import { gradeFilter, paletteSnapFilter, crtFilter } from '@automataframework/core/render'
const retro = createLook(vintage, { lightField, textures: source, palette })
const physical = createLook(modern, { scene, lightField, materials, palette })
const filters = [gradeFilter, paletteSnapFilter, crtFilter]
const modules = [module3D({ looks: [plainLook(), retro, physical], filters })]

const stage = renderer.shared(render)
stage.setLook('modern')
stage.looks?.setQuality('high')
const passes = structuredClone(stage.look().passes)
passes.high.contactShadows = 8
stage.setLook({ passes })
// Inspect the next frame after drawing.
const adjustments = stage.lowered()
const nodes = stage.trace3D()
```

Each level in `stage.look().passes` has its own `PassSettings`. Copy all four before editing one.
Use `tierBudgets` for budgets. With `stage.quality(1)`, 1 selects Low, 2 Medium and 3 High.
Use the named selector for Ultra. WebGL2 fits Modern passes to Low.

Each adjustment names the pass, requested value, applied value and reason. The renderer's internal `passNotes3D`
table explains each mix. The first trace row lists unread settings. Skipped nodes can give a reason.
Vintage reads the light count but omits contact shadows. Over Remote, use `render.look` for the look
and adjustments and `render.trace` for the nodes.

Replace old `moods3D` choices with atmosphere ids. Stock files include `day`, `day-outdoors`, `dusk`, `night`, `rain`,
`fog`, `vintage-day`, `vintage-dusk`, `vintage-night`, `vintage-rain` and `vintage-fog`.
Until Look Parity, pair `vintage-*` with `vintage` (retro) and other atmospheres with `modern` (physical).
`modern` overexposes `vintage-*` (`vintage-night` looks bright), `vintage` with Modern `rain` and `crt` crushes darks,
and `plain` ignores atmosphere and rain. Use `stage.setWeather('rain', 1, 1)` for full rain and fully grown puddles.

For palette textures, set `"palette": "resurrect64"` on a sectors plan and run `automata environment build`.
Pass the decoded `public/built/<id>/materials/<name>.palette.png` copies to both adapters by material name.
Missing copies use the source. Choose `nearest` for crisp texels or `bilinear` for smooth sampling.

For a screen palette, list the palette in the game manifest. Give each filter a unique id.
Start with a parametric grade alone, then add `paletteSnap` with its own dither strength as below.
For a tube display, replace the second entry with `{ id: 'tube', name: 'crt', on: true, settings: {} }`.
Less motion turns off grade grain and keeps the vignette.

```ts
stage.setLook({
  atmosphere: 'vintage-dusk',
  textures: 'palette',
  textureFilter: 'nearest',
  filters: [
    { id: 'sunset', name: 'grade', on: true, settings: { temperature: 0.2, exposure: -0.25 } },
    { id: 'ink', name: 'paletteSnap', on: true, settings: { palette: 'automata56', dither: 0.5 } },
  ],
})
```

Keep the look, tier, exposure and past frames out of saves. Replay a walk and compare every tick (RST-46).
Switch on the same stage. Check the next frame keeps the camera and actors and frees the old picture (RST-47).
