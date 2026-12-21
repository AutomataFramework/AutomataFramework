---
name: prepare-a-texture
description: Use when an exported map, sign or decal needs to go into a game.
---

# Prepare a texture

Put one power-of-two PNG per map in intake/textures. Use sRGB for colour and linear data for
normal, orm and height. Leave a clear four percent margin around signs and decals.

Run `automata asset prepare <file> <id> --class <map> --origin <origin> --clearance "<dated permission>"`.
Add `--tiling` to check both seams. Use `--fit` only if shrinking is acceptable.
Run `automata check` and inspect the prepared texture at its intended size.
