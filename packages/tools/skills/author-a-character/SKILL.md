---
name: author-a-character
description: Use when making a character from a base figure and an appearance recipe.
---

# Author a character

With @automataframework/3d and @automataframework/characters-3d installed, choose a base.
Run `automata figure limits --base automata-girl` or `automata figure limits --base automata-boy`.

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

Set `format` to 2 and give the recipe a fixed whole `seed`. Set `body.height` in centimetres from 140 to 210.
Set `body.headTilt` in degrees from −30 to 30. Keep other `body` and `face` controls between 0 and 1.

List 1 to 30 garments in `outfit`, from the skin out. Give each a unique `id`, lowercase `slot`, boolean
`worn`, positive `thickness` in metres and a `pattern` of `solid`, `stripe` or `sash`. Only one garment
in a slot can be worn. Use the same slot for alternatives.

Cut 1 to 16 `panels` per garment. Give each an `id` and set `on` to `torso`, `head`, or `arm`, `hand`,
`leg` or `foot` with `-left` or `-right`. Set `around` to two turns, with 0 at the front.
For a front panel use `[-0.25, 0.25]`. Choose 2 to 32 vertices across (`nu`) and along (`nv`).
Use at least two stations in `along`. Set `at` to increasing spine landmarks from `pelvis` through
spine_01 to spine_05 and neck_01 on the torso, or increasing shares from 0 to 1 elsewhere.
Give each station nonnegative `ease` in metres for the gap to the body.

Use `seams` to weld edges of equal vertex count. A seam looks like
`{ "id": "side", "join": ["front.u1", "back.u0"], "trim": true }`.
The sides `u0` and `u1` have `nv` vertices. The ends `v0` and `v1` have `nu`. Join an edge once
or leave it free for a hem, cuff, collar or open front. Static drape pins each seam and the first
row of every panel, then relaxes the fabric for 120 iterations before binding.

In `hair`, set `part` from −1 to 1, `taper` from 0 to 1 and `locks` to a positive whole number.
Give `guide` at least two rows of `[angle, width, drop]`. Angle runs from 0 at the front to 1 at the back.
Keep width and drop nonnegative. Each extra piece needs a positive `width` and four head-space points in `guide`.

Set `skin` to `source` or `#rrggbb`. Set each garment’s `fabric` colours for `shell`, `lining` and `trim`.
Set `hair.base` and `hair.highlight`. For `colours`, use `custom` (default), `resurrect64` (formerly `automata`)
or `{ "palette": "content/<name>.json" }` with 1 to 256 distinct `#rrggbb` colours under `public/`.
A palette applies to the whole atlas, including source skin.
Run `automata figure check keeper`. It suggests the nearest swatch without changing the recipe.

## Build and inspect

Run `automata figure author keeper`. It fits the clothes and hair and packs one shared texture into
public/built/keeper.glb. It lists the model as `keeper-body` and public/built/keeper.json as `keeper-figure`.
Run `automata figure record keeper` to check the base, hashes and mesh counts. Run `automata check`.

Mesh layers share one atlas and one material. The body is layer 0, garments use layers 1 to 30
in outfit order and hair is layer 31. The default mask shows the body, hair and worn garments.
To swap layer 2 for layer 3, pass `{ layerMask: ((mask & ~(1 << 2)) | (1 << 3)) >>> 0 }` to
`drawFigure3D`. Keep gameplay choices in the game’s state.

Use the mesh by default. For splats, run `automata bake keeper-figure`. Leave public/built/keeper.splat.glb
out of the asset list. Copy the figure file into `public/content/`. Give it a new id, keep `keeper-body` as
its model and set `"surface": "splat"`. List the copy as `figure3D` in `content` and run `automata check`.
Authoring again replaces the first figure file. Bake again after each change to the model or bake settings.
Keep figure files at format 1. Bound models bake as format 2 with up to four particle influences per splat.

Use one `clothDraw3D(() => tick)` controller per stage. Pass its `cloth` function to `vintageLook3D`.
Give each figure its own `owner`. Keep motion outside `state.game` and reset after loading, seeking or switching looks.

Follow `.agents/skills/direct-a-performance/SKILL.md` to pose the figure.
Run `npm run build`, then `automata inspect keeper`.
Check silhouettes and hems in `shots/inspect/`.
Follow `.agents/skills/inspect-before-showing/SKILL.md` before sharing.
