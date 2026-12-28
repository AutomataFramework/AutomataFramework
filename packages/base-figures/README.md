# @automataframework/base-figures

Choose `automata-boy` (1.76 m) or `automata-girl` (1.64 m). Each figure has 63 weighted joints,
a 2,048 × 2,048 texture and seven optional locomotion clips.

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

## Walk and run

The [100STYLE clips](clips/NOTICE.md) are separate from the meshes. Each rig has seven 60 Hz loops
in `clips/<figure-id>/`. The same seven `clips/content/*.json` definitions work with either rig.

1. Choose `idle`, `walk`, `run`, `walk-back`, `run-back`, `sidestep-walk` or `sidestep-run`.
   Copy the matching GLB for your rig and its `clip3D` JSON. For `walk`, list the model as
   `walk-motion` and the content as `walk`. Add `{"id":"walk","name":"walk","clip":"walk","model":"walk-motion"}`
   to the figure's `clips`. Repeat for the other gaits you need.
2. For a speed blend, list `clips/content/locomotion.json` with idle, walk and run.
   Call `playAnimation3D(simulation, actor, 'locomotion')` once. On each tick call
   `setAnimation3D(simulation, actor, 'speed', speed)` before `stepFigures(simulation.entities)`.
   Speed controls both blend and cadence. Zero holds idle, 1 walks, and 1.7 runs.
   For a breathing idle on its own use `playClip3D(world, actor, 'idle')`.
3. The 3D starter uses `clips/<figure-id>/stride.json` as its figure and
   `clips/content/stride.json` as its two-point blend. It returns to rest when movement stops.

The clips are in place. Move the actor along the route in your game. The [figure example](../examples-3d/figure/README.md)
binds the same gait names to two different sets of models. Keep the CC BY 4.0 credit when sharing clips.
The export command includes it automatically. See [SOURCE.md](SOURCE.md#100style-dataset) to reproduce the pack.
