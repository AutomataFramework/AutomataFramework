---
name: import-a-clip
description: Use when fitting a BVH motion capture to a 3D figure and saving its credit with the clip.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Import a clip

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

1. Choose a listed `baseFigureTemplate3D` or `figure3D` and its model. Keep the BVH, bone map and credit
   inside the project, outside the public folder. Check that the capture can be redistributed.
2. Map `hips` to the BVH root and each moving part to its joint name. Copy the dataset's credit into
   `dataset`, `line`, `url`, `licence`, `licenceUrl` and describe the cut and fit in `changes`.
   The accepted licences are CC-BY-4.0, CC0-1.0 and MIT.
3. Use `automata clip import` (`clip_import`) from @automataframework/world-builder. Both end frames count.
   The default removes steady horizontal travel. Add `--root travel` to move the hips across the scene.

   ```sh
   automata clip import walk.bvh --template automata-boy --map bones.json --id custom-walk \
     --frames 1:33 --loop --credit credit.json
   ```

4. Add the model `custom-walk-motion` and the animation `custom-walk` to the figure's clips. Start it once with
   `playClip3D(world, actor, 'custom-walk')`. Run `npm run check`, then watch the feet through two strides.
   If a knee bends the wrong way, check the left and right joint names before editing the motion.
