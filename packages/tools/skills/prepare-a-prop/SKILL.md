---
name: prepare-a-prop
description: Use when bringing a .glb model from any outside source into a 3D scene.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Prepare a prop

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

With the build pack installed, run `automata asset brief prop crate --subject "wooden crate" --longest 0.8`.
Use your own class, id, subject and longest side in metres. Give the maker the brief in intake/briefs/.
Try `automata asset fetch crate` or `automata asset generate crate` with `--rig` or `--remesh <triangles>`.
Keep the export local in intake/models/ as one .glb with its textures inside.

Check the rights first. Set ORIGIN to how the model was made and CLEARANCE to the owner's own sentence
permitting commercial use, dated YYYY-MM-DD. Follow `.agents/skills/brief-an-asset/SKILL.md`.
Run the brief's `automata asset prepare` command. This example sets the camera layer for the crate.

```sh
automata asset prepare intake/models/crate.glb crate --class prop --longest 0.8 \
  --camera props --origin "$ORIGIN" --clearance "$CLEARANCE"
```

Use `--camera props` for objects that fade when they hide the player. Use `--camera world` for
structures that stop the camera. Always state the layer for a structure or a model over 3 metres
in every direction.

Preparation cleans the model and normalises it to metres with y up and the pivot at ground level.
It makes two levels of detail, `lod0` and `lod1`, a 16-view impostor for distant views and a collision shape.
Run `automata asset inspect crate`. Check the size, collision, camera layer and dated clearance.

Run `automata asset place crate yard quay --x 3 --z 4 --turn 20` with your plan and sector ids.
Choose a point on the floor that keeps the whole crate inside the sector. Give the turn in degrees.
Run `automata asset list` to check where it appears and `automata asset budget yard` to check each sector.

Rebuild the changed plan with `automata environment build yard`, then run `automata check`.
Prepare again if the export changes. Keep only the listed files and their manifest in `public/models/<id>/`.
Commit them with the updated plan and the SOURCE.md row that records the origin, dated clearance and hashes.
Leave intake/ and public/built/ out of version control.
