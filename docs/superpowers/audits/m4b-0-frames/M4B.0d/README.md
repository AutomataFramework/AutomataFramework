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
| Low Pixel | 400 by 240 | Fullscreen point filtering with snapped vertices. |
| High Pixel | 800 by 480 | Fullscreen point filtering without vertex snapping. |

Before the palette pass, compare every output pixel, including all four edges, with the native
texel under its centre. Both presets must fill the canvas without blending or adding borders.

The separate `whole` capture doubles the low grid to 800 by 480 with 25-pixel side margins and
15-pixel top and bottom margins. At 1280 by 720, rounding down to 426 columns lets all 240 rows
scale by three. The same grid fits six times at 2560 by 1440 and nine times at 3840 by 2160.
The `sharp` capture checks fractional interpolation after doubling against a CPU reference.
Keep grading and camera pose fixed when testing snap and warp. Start each LCD comparison
with empty history so persistence cannot change the second picture.

The [shader inventory](../../../../../tests/characterization/shaders-m4b-0.snap) holds only new
variants. Apple WebKit, M1 Metal captures and independent visual review remain pending.
