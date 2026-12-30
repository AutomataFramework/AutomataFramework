# M4B.0d Vintage pixel grids

Open the courtyard at `/looks/?pixel=low` or `/looks/?pixel=high`. Use the look switch to
leave Vintage and return. The normal courtyard keeps its existing settings without the query.

The [pixel grid test](../../../../../packages/3d/tests/vintage/pixel-grid.spec.ts) records the SHA-256
of each final RGBA buffer in its test annotations. Run it with
`pnpm test:browser packages/3d/tests/vintage/pixel-grid.spec.ts --retries=0 --reporter=list`.
The [four provisional frames](../../../../../tests/characterization/frames-m4b-0.snap) use a fixed
clock, a textured box and an 850 by 510 output. Chromium on Windows produced the same bytes
on WebGPU and WebGL2 for each preset.

| Preset | Native size | Scaling |
| --- | --- | --- |
| Low Pixel | 400 by 240 | Each texel covers two columns and two rows. The side margins are 25 pixels each and the top and bottom margins are 15 pixels each. |
| High Pixel | 800 by 480 | Linear sampling fills the remaining fraction after a whole scale of one. |

A second sharp capture uses the low grid to check a whole scale of two followed by a fractional
step against a CPU reference. Compare scaling against the native picture from the same draw.
Keep grading and camera pose fixed when testing snap and warp. Start each LCD comparison
with empty history so persistence cannot change the second picture.

The [shader inventory](../../../../../tests/characterization/shaders-m4b-0.snap) holds only new
variants. Apple WebKit, M1 Metal captures and independent visual review remain pending.
