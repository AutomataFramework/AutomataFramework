---
name: author-a-character
description: Use when making a character from a base figure and an appearance recipe.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Author a character

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

List kind `baseFigureTemplate3D` and its licensed `model3D` in `public/automata.json`. Map joints with `boneMap`.
Run `automata validate-template <id>` before `automata figure limits --base <id>`.
Use `defaultAppearance` from @automataframework/characters/author with the id of a template from
`automataBase` in @automataframework/base-figures. Create content of kind `appearance3D` with id `keeper`.

## Match a reference

Use pictures you may use of the front, 45°, side and back. Keep them out of the game folder.
Match the body and face, then the hairline and hair outline, then where each hem, cuff and collar ends. Add pockets,
fastenings and boots. Match colours last. Compare all four angles, the head and the boots after each step.

## Shape and dress the figure

Use `format` 4 and give the recipe a fixed whole `seed`. Set `body.height` in centimetres from 140 to 210.
Set `body.headTilt` in degrees from −30 to 30. Keep other `body` and `face` controls between 0 and 1.
On a 2048 by 2048 RGBA skin, leave dye areas transparent. The template keeps its painted colours.
Use `"outfit": []` for a bare figure or list up to 30 garments. Give each a unique `id`, lowercase `slot`, boolean
`worn`, positive `thickness` in metres and a `pattern` of `solid`, `stripe` or `sash`. Wear only one garment per slot.
Cut 1 to 16 `panels` per garment. Give each an `id` and set `on` to `torso`, `head`, or `arm`, `hand`,
`leg` or `foot` with `-left` or `-right`. Set `around` to two turns, with 0 at the front.
Choose 2 to 64 vertices across (`nu`) and along (`nv`). Use at least two stations in `along`. Set `at` to
increasing spine landmarks from `pelvis` through spine_01 to spine_05 and neck_01 on the torso, or increasing
shares from 0 to 1 elsewhere. Give each station nonnegative `ease` in metres for the gap to the body.

Use `seams` to weld edges of equal vertex count, as `{ "id": "side", "join": ["front.u1", "back.u0"], "trim": true }`.
The sides `u0` and `u1` have `nv` vertices. The ends `v0` and `v1` have `nu`. Join an edge once or leave it free.

For real clothes, set `"cut": "tailored"` and a `weave` of `plain`, `canvas`, `twill`, `knit` or `leather`.
Join trousers at a `crotch` station. Use `drop` to move a station down in metres and `turn` to open the front there.
Give each layer more `ease` than the one below. Lower `hang` for a straighter fall. Use `sling-left` or `sling-right`
with a `width` for a shoulder strap. Add `trims`: `collar`, `placket`, `cuff`, `pocket`, `button`, `buckle` or `seam`.
Make each closed boot from one leather `foot-left` or `foot-right` panel with `around` at `[-0.5, 0.5]`. Join `u0`
to `u1` at the heel and add `sole`, `toe-cap` and `laces`. End the trousers just below the top of the shaft.

In `hair`, a cap covers the scalp to the hairline and dark strips line it. Main and outer locks follow the guide.
Set `part` from −1 to 1, `taper` from 0 to 1 and `locks` to a positive whole number. Give `guide` at least two rows
of `[angle, width, drop]`, with angle from 0 at the front to 1 at the back. Use `lift` for height, `sweep` to open the
forehead, `wave` to bend, `flick` for tips and `shag` for uneven ends. Extra `pieces` need a `width` and 4 points.

Set `skin` to `source` or `#rrggbb`. Set `fabric` colours for `shell`, `lining` and `trim`, then `hair.base` and
`hair.highlight`. For `colours`, use `custom` (default), `resurrect64` (formerly `automata`) or
`{ "palette": "content/<name>.json" }` with 1 to 256 distinct `#rrggbb` colours under `public/`. A palette applies
to the whole atlas. Run `automata figure check keeper`. It suggests the nearest swatch without changing the recipe.

## Build and inspect

Run `automata figure author keeper`. It packs one texture into public/built/keeper.glb and lists the model as
`keeper-body` and public/built/keeper.json as `keeper-figure`. Run `automata figure record keeper` to check the base,
hashes and mesh counts. Run `automata check`.
Body uses bit 0, garments 1 to 30 in list order, hair 31. Higher `layer` ranks cover lower ones. To swap 2 for 3,
pass `{ layerMask: ((mask & ~(1 << 2)) | (1 << 3)) >>> 0 }` to `drawFigure`. Skin hidden by tailored clothes is on
layer 30, off by default. Add `1 << 30` when a garment comes off. Keep gameplay choices in the game’s state.

Use the mesh by default. For splats, run `automata bake keeper-figure`. Leave public/built/keeper.splat.glb out of
the asset list. Copy the figure file into `public/content/` with a new id, `keeper-body` as its model and
`"surface": "splat"`. List it as kind `figure3D` in `content`. Bake again after each change.
Hair, free hems and soft fabric follow springs. Joint envelopes lift cloth as elbows, knees, shoulders and hips bend.
Above 128 nodes, lower the named panel’s `nu` or `nv`, or reduce `hair.locks`. Author and bake again.
Install `@automataframework/cloth` and list it in the game's `extensions` array.
Vintage and Modern use the same motion. Give each drawn copy a stable `owner`.
Keep motion out of saves. When assembling modules by hand, add `const motion = cloth()` alongside `module3D`.
Call `motion.reset()` after a cut.

From @automataframework/3d/bake, pass `findLayerLeaks(mesh, splats, picture)` to `leakProblems(file, leaks, picture)`.
Use the same dimensions for both. This advisory report names the pose, view, layers and position in metres.
Follow `.agents/skills/direct-a-performance/SKILL.md` to pose a wave, a reach and a crouch, and look for skin through
the cloth. Run `npm run build`, then `automata inspect keeper`. Check silhouettes and hems in `shots/inspect/`.
Follow `.agents/skills/inspect-before-showing/SKILL.md` before sharing.
