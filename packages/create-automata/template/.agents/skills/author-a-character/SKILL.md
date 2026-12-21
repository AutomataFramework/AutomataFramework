---
name: author-a-character
description: Use when making a character from a base figure and an appearance recipe.
---

# Author a character

With @automataframework/3d and @automataframework/characters-3d installed, choose a base.
Run `automata figure limits --base automata-girl` or `automata figure limits --base automata-boy`.
From the game folder, start with a complete recipe at the neutral settings.

```sh
node --input-type=module <<'NODE'
import { writeFileSync } from 'node:fs'
import { defaultAppearance3D } from '@automataframework/characters-3d/author'
const recipe = defaultAppearance3D('automata-girl')
writeFileSync('public/content/keeper.json', JSON.stringify(recipe, null, 2) + '\n', { flag: 'wx' })
NODE
```

Add this entry to `content` in `public/automata.json`. Keep the id the same in both files.

```json
{ "id": "keeper", "kind": "appearance3D", "path": "content/keeper.json" }
```

## Shape and dress the figure

Keep `format` at 1 and give the recipe a fixed whole `seed`. Set `body.height` in centimetres from 140 to 210.
Set `body.headTilt` in degrees from −30 to 30. Keep other `body` and `face` controls between 0 and 1.
Try changing `shoulders` and `posture` first, then `jaw`, `eyeSize` and `browArch`.

In `garment`, choose `open` or `zip` for `closure` and `solid`, `stripe` or `sash` for `pattern`.
Use at least three `sections`. Start at pelvis, go up through spine_01 to spine_05 in order, skipping
levels as needed, and end at neck_01. Give each section a `landmark` and room to move in `ease`.
Measure `ease`, `hem` and `thickness` in metres. Keep the first two at least zero and thickness above zero.
Set `sleeve` from 0 at the upper arm to 1 at the hand.

In `hair`, set `part` from −1 to 1, `taper` from 0 to 1 and `locks` to a positive whole number.
Give `guide` at least two rows of `[angle, width, drop]`. Angle runs from 0 at the front to 1 at the back.
Keep width and drop nonnegative. Each extra piece needs a positive `width` and four head-space points in `guide`.

Set `skin` to `source` or `#rrggbb`. Set `garment.fabric` colours for `shell`, `lining`, `trim`, `legs` and `shoes`.
Set `hair.base` and `hair.highlight`. For `colours`, use `custom` (default), `resurrect64` (formerly `automata`)
or `{ "palette": "content/<name>.json" }` with 1 to 256 distinct `#rrggbb` colours under `public/`.
A palette applies to the whole atlas, including source skin.
Run `automata figure check keeper`. It suggests the nearest swatch without changing the recipe.

## Build and inspect

Run `automata figure author keeper`. It fits the clothes and hair and packs one shared texture into
public/built/keeper.glb. It lists the model as `keeper-body` and public/built/keeper.json as `keeper-figure`.
Run `automata figure record keeper` to check the base, hashes and mesh counts. Run `automata check`.

Use the mesh by default. For splats, run `automata bake keeper-figure`. Leave public/built/keeper.splat.glb
out of the asset list. Copy the figure file into `public/content/`. Give it a new id, keep `keeper-body` as
its model and set `"surface": "splat"`. List the copy as `figure3D` in `content` and run `automata check`.
Authoring again replaces the first figure file. Bake again after each change to the model or bake settings.
Keep both figure files at format 1. Only a model with cloth bindings gets a format 2 bake. It carries the
source triangle, weights on its corners and up to four particle influences per splat. Unbound models bake as format 1.

For light cloth and hair motion in Vintage, make one controller per stage.

```ts
import { clothDraw3D } from '@automataframework/characters-3d/draw'
import { vintageLook3D } from '@automataframework/vintage-3d'

let tick = 0
const motion = clothDraw3D(() => tick)
const look = vintageLook3D({ cloth: motion.cloth })
```

Use the look on the stage. Set `tick` to the tick being drawn and give each figure a distinct `owner`.
Keep the controller and all secondary motion outside `state.game`. Call the controller's `reset` method
after a load, seek or look change.

Follow `.agents/skills/direct-a-performance/SKILL.md` to pose the figure. With the build pack installed,
expose inspection stations as in the figure example. Run `npm run build`, then `automata inspect keeper`.
Check the outline, face, hands and moving hems in the native pictures under `shots/inspect/`.
Follow `.agents/skills/inspect-before-showing/SKILL.md` before sharing.
