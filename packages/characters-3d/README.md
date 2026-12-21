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
