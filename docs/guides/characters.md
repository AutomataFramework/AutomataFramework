# Characters

![The figure comparison scene](pictures/characters.png)

Press B to see the authored pair, V to compare mesh and splat views and Space to inspect faces
and hands. Check sleeve seams and the shape of each hand before adding motion.

Choose a template from `automataTemplates` in `@automataframework/base-figures`. Pass its `id` to `defaultAppearance` from
`@automataframework/characters/author` to make a recipe. Change one body measurement, rebuild the
figure and compare the same pose. In the game, load the character once, spawn a figure for each
actor and give each actor its own animation state.

[Reproduce](../guides.md#reproduce-a-picture) state [`characters`](states.json) from [`figure`](../../packages/examples-3d/figure/src/main.ts)
with `automata shot --tick 0 --size computer --file characters.png`.

## Use the supplied walks

Open [the figure route](/figure/?motion=route) to watch the two base figures walk and run.
Each uses its own fitted GLB for the same gait. Switch between meshes and splats with V.
The 3D starter copies just the walk, run and `stride` blend from `@automataframework/base-figures/clips/`.
Move the left stick partway to walk and all the way to run. The starter sets `speed` from
the distance travelled each tick and stops the animation when the player reaches a wall.

The full `locomotion` blend adds idle. For backward movement and sidesteps, play
`walk-back`, `run-back`, `sidestep-walk` or `sidestep-run` as separate loops.
These edited motions come from the [100STYLE Dataset](https://www.ianxmason.com/100style/)
by Ian Mason, Sebastian Starke and Taku Komura under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Fit a walk to a figure

Choose a `figure3D` or `baseFigureTemplate3D` listed in the game. The 3D starter lists
`automata-boy`. Put the BVH capture, map and credit in the project folder outside `public`.

In `bones.json`, map the parts that move to the exact names in the capture. Use the root for
`hips`. For a walk with a joint called `LeftThigh`, the map might look like this.

```json
{
  "hips": "Hips",
  "leftUpperLeg": "LeftThigh",
  "leftLowerLeg": "LeftShin",
  "leftFoot": "LeftFoot",
  "rightUpperLeg": "RightThigh",
  "rightLowerLeg": "RightShin",
  "rightFoot": "RightFoot"
}
```

Use the dataset's own attribution and source in `credit.json`. This example describes a generated
test walk. The importer accepts CC0-1.0, MIT and CC-BY-4.0. For CC-BY-4.0, the credit line, licence
address and description of changes must each contain text.

```json
{
  "dataset": "Test walk",
  "licence": "CC-BY-4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
  "url": "https://example.org/walk",
  "line": "Test walk, 2026",
  "changes": "Cut one stride and fitted it to the figure."
}
```

Run this command from the project root. The MCP tool is `clip_import`, with `file` for the BVH path.

```sh
npx automata clip import walk.bvh --template automata-boy --map bones.json --id custom-walk --frames 1:33 --loop --credit credit.json
```

Frames start at 1 and include both ends. By default, `--root inPlace` removes steady horizontal travel
and keeps the rise and fall of the hips. Use `--root travel` for a move such as a lunge. For a repeating
stride, `--loop` blends the final eight frames into the first.

The command lists `public/models/clips/custom-walk.glb` and `public/content/custom-walk.json` in `public/automata.json`.
The GLB carries the credit and digests of the capture and template model. To play it, add this entry
to the figure's `clips` array.

```json
{ "id": "custom-walk", "name": "custom-walk", "model": "custom-walk-motion", "clip": "custom-walk", "loop": true }
```

Call `playClip3D(world, actor, 'custom-walk')` once when walking starts. The keys already fit the figure.
Run `npm run check` and watch the feet as the stride repeats.

### Share the clip credit

Run `npx automata check` before exporting. For a CC-BY-4.0 clip, the check names any missing
credit line, licence address or description of the changes. Correct the credit file and import the clip again.

Run `npx automata export web` and open `dist/web/THIRD_PARTY_NOTICES.txt`. It lists the dataset,
authors, source, licence, changes and licence text. Keep this file with the game. The itch archive
includes it at the root too. On the credits screen, the shell shows the exported manifest’s
`attributions` after the game's own credits. Games without clips omit both the file and the field.
