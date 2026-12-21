# Character recipes

Use `@automataframework/characters-3d/author` in Node to prepare or check an appearance.
The play and draw entries expose the `Appearance3D` type without loading the authoring commands.

```ts
import { defaultAppearance3D, validateAppearance3D } from '@automataframework/characters-3d/author'

const keeper = defaultAppearance3D('automata-girl')
keeper.garment.fabric.shell = '#227788'
const result = validateAppearance3D(keeper)
if (!result.ok) console.error(result.problems)
```

The [example recipe](../../docs/examples/appearance3D.json) shows the required body and face controls.
Omitted extra controls use their neutral values. Height runs from 140 to 210 cm, with a neutral
height of 176 cm for the boy and 164 cm for the girl. Head tilt runs from −30 to 30 degrees.
Every other body and face control runs from 0 to 1. Values outside those limits fail validation.

Colours default to `custom`. Set `"colours": "automata"` to require Resurrect 64 and see the closest
swatch for each colour outside the palette. The checker leaves the recipe unchanged.

```sh
automata figure limits --base automata-girl
automata figure check public/content/keeper.json
automata figure check
```

Without a path, the last command checks every `appearance3D` file listed in `public/automata.json`.
You can also pass a listed id or a game folder. Pass JSON text and a filename to
`validateAppearance3D(text, file)` to get line numbers. For a recipe defined in code,
`appearance3D(data)` returns the checked appearance or throws an error with the same `problems`.

## Sculpt a skinned mesh in Node

```ts
import { defaultAppearance3D, shapeBody3D, shapeFace3D } from '@automataframework/characters-3d/author'

const { base, body, face } = defaultAppearance3D('automata-boy')
const figure = shapeBody3D(base, { ...body, height: 174, shoulders: 0.65 })
const mesh = shapeFace3D(figure, { ...face, jaw: 0.6, eyeTilt: 0.4 })
```

Each body edit starts from the packaged GLB and checks its published SHA-256. Reuse the body
for separate face edits. The result contains positions in metres, normals, triangle indices,
texture coordinates, the source material and a rig with four joint and weight slots per vertex.
Neutral controls preserve the prepared positions and joint transforms exactly.

## Fit clothing and hair in Node

Use the same checked recipe and sculpted mesh for all four calls.

```ts
import { bindCloth3D, buildAtlas3D, buildHair3D, fitGarment3D } from '@automataframework/characters-3d/author'

const recipe = defaultAppearance3D(base)
const garment = fitGarment3D(mesh, recipe.garment)
const hair = buildHair3D(mesh, recipe.hair)
const cloth = bindCloth3D(garment, hair)
const atlas = buildAtlas3D(mesh, garment, hair, recipe)
```

The shell follows the body normals at each section. Its lining closes around the hem, cuffs,
neck, front opening and underarm vents. The fit tests cover the two packaged bodies and ten
poses. Check other poses for clipping. Hair strips start at the part and end along the guide.
Optional pieces follow cubic curves in head space.

Use the four indices and weights in each of `cloth.garment` and `cloth.hair` with the shared
particle list. Each particle names its mesh and vertex. Use `atlas.coordinates.body`,
`atlas.coordinates.garment` and `atlas.coordinates.hair` with the same 2,048 × 2,048 `atlas.png`.
The builders leave the input UVs unchanged. Use `garmentColour3D(recipe.garment, u, v)`
to sample the fabric before the atlas remaps its coordinates.
