# Characters

![The figure comparison scene](pictures/characters.png)

The gallery opens on dressed splats. Press B to switch pairs, V to compare surfaces and
Space twice to inspect faces and hands. Check sleeve seams and the shape of each hand before adding motion.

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

## Direct a face

Set `intent.face.pose = mixExpressions({ joy: 2, surprise: 1 })` from `@automataframework/characters`.
The relative weights set the brows, lids, cheeks and mouth corners. Set
`intent.gaze = { target: { position3D: { x: 1, y: 1.6, z: 3 } }, maxDegrees: 20 }` to lead with the
eyes and turn the head for the remaining angle. A target can also name a subject or a socket.
`poseCast` finds subjects in a running simulation. Pass the simulation as the fourth argument
when calling `proceduralLayer` directly. Set `intent.face.pupil` between 0 and 1 to size the pupil.

For a live splat figure, call `prepareSplatFace(cloud)` once on its resting `FigureCloud`. For
an untagged base cloud, pass `{ head, faceLandmarks }` as the second argument. Use the index of
the head joint in the cloud and the template’s landmarks in millimetres. The animator measures
the rest positions after body and face customization.

```ts
import { applySplatFace, prepareSplatFace, type MotionFeet } from '@automataframework/characters'
import { drawFigure, registerFigure, updateFigure, type FigureCloud, type FigurePose } from '@automataframework/3d'
import type { Rig } from '@automataframework/3d/scene'
import type { Renderer } from '@automataframework/core'

export function portrait(renderer: Renderer, id: string, cloud: FigureCloud, rig: Rig) {
  const face = prepareSplatFace(cloud)
  registerFigure(renderer, id, cloud, rig)

  return (feet: MotionFeet, pose: FigurePose) => {
    updateFigure(renderer, id, applySplatFace(face, feet.face))
    drawFigure(renderer, id, pose, { owner: 2 })
  }
}
```

Each sample starts from rest and reuses the output arrays. Use a separate registered id and
face for each independently animated actor. See [the portrait](/figure/?expression=joy) and
[an open mouth](/figure/?expression=neutral&mouth=open&figure=watchman).

## Make mouth shapes from a recording

In a game with the characters package, set the `file` of a `sound` to a listed mono WAV asset.
Run `npx automata sound mouth line` for a sound with id `line`. The command replaces that sound's
`mouth` markers. Keep a copy of any hand-timed markers you want to preserve. The matching MCP tool
is `sound_mouth`.

For live playback, `loudnessCues(samples, sampleRate, startTick)` takes mono PCM between -1 and 1.
It measures root mean square level each tick. Levels below 0.02 give `closed`, then 0.02, 0.12 and
0.35 start `narrow`, `open` and `wide`. A change must last two ticks and starts at the first of them.
Pass these cues or `markerCues(sound.mouth, startTick)` to `viseme` for the current jaw and lip pose.
