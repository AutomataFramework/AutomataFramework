---
name: prepare-a-texture
description: Use when an exported map, sign or decal needs to go into a game.
---

# Prepare a texture

Put one power-of-two PNG per map in intake/textures. Use sRGB for colour and linear data for
normal, orm and height. Leave a clear four percent margin around signs and decals.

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
