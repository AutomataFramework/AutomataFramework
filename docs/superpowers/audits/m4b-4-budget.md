# M4B.4 budget for Modern phase 5

**Draft adopted as a ceiling under D1.** Materials and decals. No preset may raise a setting or increase the cost of an existing frame. These limits grant no permission to spend.

| Tier | CPU ms | GPU ms | GPU bytes | Passes | Smaller passes | Compute groups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 2.152 | 8.032 | 48173512 | 5 | 0 | 0 |
| Medium | 3.092 | 45.215 | 97501480 | 8 | 14 | 1 |
| High | 5.000 | 85.929 | 167205420 | 9 | 20 | 3 |
| Ultra | 8.820 | 135.120 | 219552684 | 9 | 28 | 3 |

The [M4B.0a baseline](m4b-0-baseline.md) gives the matching viewport limits, target sizes, node measurements and counting rules. CPU and GPU columns are the largest viewport medians of per-frame node sums on the Apple M1 Mac, rounded to 0.001 ms. GPU intervals can overlap. Use the same metric at the gate. GPU bytes are the highest tracked total. K23 freezes the observed pass counts, including existing overruns. Ultra uses the measured ceiling in this note.

Include extra material draws and decal targets in the totals. Keep material passes, parallax and decals off in presets.

At `M4B.4e`, add the phase 5 station to `/modern/` and repeat the four-tier walkthrough at all five viewports. Compare each existing view with its own baseline before evaluating the new station. Report any overrun. Physical reference phone and tablet measurements and the owner's approval remain owed at the stop.

## Phase 5 gate at M4B.4e

Windows CPU checks and the [provisional Chromium boards](m4b-4-frames/M4B.4e/README.md) passed. Both renderers preserved the disabled frame and released all tracked buffers and textures. No preset enables decals. The opt-in Ultra pool uses one 64 by 64 RGBA32F texture (65,536 bytes) for 1,024 marks. A changed mark writes four texels. Vintage caps the pool at 16. The WebGL2 board checked active uniform blocks against 16,384 bytes. All four decal shader variants fit the 16-texture and 224-vector limits.

The Apple M1 Mac walkthrough is still due. Run all four tiers at each of the five baseline viewports. Compare existing views first, then measure `/modern/?station=materials` including linked material draws and decal storage. Report overruns against the corresponding M4B.0a view. The Windows results establish correctness only. They do not establish device timing or close the gate.
