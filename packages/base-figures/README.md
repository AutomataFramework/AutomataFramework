# @automataframework/base-figures

Choose `automata-boy` (1.76 m) or `automata-girl` (1.64 m). Each figure has 63 weighted joints,
a 2,048 × 2,048 texture and no animation clips.

```ts
import { automataBase } from '@automataframework/base-figures'

const [boy, girl] = automataBase
const content = [boy.content, girl.content]
const assets = [boy.asset, girl.asset]
```

Append these entries to the corresponding arrays in your game's `public/automata.json`.
Copy each chosen figure's `content.path` and `asset.path` from the package into `public/`,
keeping the same relative paths. Spawn the figure with its ID, for example `spawnFigure(world, boy.id)`.

For [character authoring](../characters/README.md#choose-a-base-figure), each entry also has a
`template` path. Copy that file and the GLB. List the JSON as `baseFigureTemplate3D` and use its id
in the appearance's `base`. The separate `figure3D` file is for spawning the undressed figure at runtime.

The default surface is a mesh. To draw splats, also copy the file at the entry's `splat` path
and change `surface` to `"splat"` in your copy of the figure JSON. Leave the bake out of the asset list.

Each entry records `origin: 'generated'`. See [SOURCE.md](SOURCE.md) for clearance and file hashes.
