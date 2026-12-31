---
name: prepare-a-texture
description: Use when an exported map, sign or decal needs to go into a game.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Prepare a texture

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

Follow `.agents/skills/make-pixel-art/SKILL.md` first for generated pixel art.
Put one power-of-two PNG per map in intake/textures. Use sRGB for colour and linear data for
normal, orm and height. Leave a clear four percent margin around signs and decals.
Brief albedo, normal, orm and height under one id to fetch them together with `automata asset fetch <id>`.

Run `automata asset prepare <file> <id> --class <map> --origin <origin> --clearance "<dated permission>"`.
Add `--tiling` to check both seams. Use `--fit` only if shrinking is acceptable.

Use `--palette resurrect64` or `--palette intake/<name>.json` for a separate `<id>.palette.png`.
The JSON file holds an array of 1 to 256 different `#rrggbb` colours or an object with a `colours` array.
Add `--vintage` for a separate pre-filtered copy in the original colours. Either flag works alone.

For a sign or decal in a scene's `decals` list, use `--class sign --vintage` or `--class decal --vintage`.
This writes `public/textures/<id>/<id>.vintage.png` and records it in sign.manifest.json or decal.manifest.json.
Keep the picture and its manifest together. The scene checks and build read both files.
List the image under `assets` in `public/automata.json` with its id, `"kind": "image"`, `"class": "sign"` or
`"class": "decal"` and the path `textures/<id>/<id>.vintage.png`. Use the same id for `picture` in the plan.
Run `automata environment check <id>` and `automata environment build <id>` with the plan id.

Run `automata check` and inspect the prepared texture at its intended size.
