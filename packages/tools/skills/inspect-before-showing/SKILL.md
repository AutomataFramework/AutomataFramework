---
name: inspect-before-showing
description: Use when preparing to show someone a 3D picture or share a link to a 3D game.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Inspect before showing

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

Build the game. Run `automata inspect` from the game folder. Supply the plan or figure id to choose a recipe.
Open the native picture and its enlarged copy for every station and look under `shots/inspect/`.
Read each inspect.json alongside the picture. Compare the bands, palette, owner shares, silhouette contrast,
black and white, depth, lights, triangles and draw calls with what you see.

A hand-made scene gets pictures at stations along a kept play.
Those reports have no layer numbers, so answer the eleven questions by eye.

Read both parts of the flicker number. Still counts pixels that changed during a hold. Slide measures the
average mismatch after allowing for camera motion. Watch the same slow move and find the source of any shimmer.

Check each picture at the size a player sees it.

1. **Composition.** Where does your eye land first? Is that the subject?
2. **Leading lines.** Do paths, edges and light lead to the next action?
3. **Value hierarchy.** Squint. Can you see three bands and the strongest contrast on the subject?
4. **Colour scripting.** What does each change of palette tell the player?
5. **Silhouette readability.** Can you recognise figures and usable objects by their outlines?
6. **Lighting atmosphere.** Do the shadows agree with the light, mood and time of day?
7. **Material separation.** Can you tell surfaces apart at play distance?
8. **Camera feel.** Does the player stay in view without snaps or sudden zooms near props?
9. **Interactivity.** Can you see what to use and what changes when you use it?
10. **Pixel clarity and temporal stability.** Check native edges for crawling pixels at rest and in motion.
11. **Detail density, signage and storytelling.** Do wear, signs and props tell who uses the place?

Record each weakness with its station, picture, expected result and fix. Fix weak frames, rebuild and run

```sh
automata inspect --output shots/after
automata inspect compare shots/inspect shots/after
```

Look at both sets of pictures before sharing a link. The numbers alone cannot tell you a frame is ready.
