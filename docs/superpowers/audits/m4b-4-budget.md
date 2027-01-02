# M4B.4 budget for Modern phase 5

**Draft adopted as a ceiling under D1.** Materials and decals. No preset may raise a setting or increase the cost of an existing frame. These limits grant no permission to spend.

| Tier | CPU ms | GPU ms | GPU bytes | Passes | Smaller passes | Compute groups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 2.152 | 8.032 | 48173512 | 5 | 0 | 0 |
| Medium | 3.092 | 45.215 | 97501480 | 8 | 14 | 1 |
| High | 5.000 | 85.929 | 167205420 | 9 | 20 | 3 |
| Ultra | 8.820 | 135.120 | 219552684 | 9 | 28 | 3 |

The [M4B.0a baseline](m4b-0-baseline.md) gives the matching viewport limits, target sizes, node measurements and counting rules. CPU and GPU columns are the largest viewport medians of per-frame node sums on the M1, rounded to 0.001 ms. GPU intervals can overlap. Use the same metric at the gate. GPU bytes are the highest tracked total. K23 freezes the observed pass counts, including existing overruns. Ultra uses the measured ceiling in this note.

Include extra material draws and decal targets in the totals. Keep material passes, parallax and decals off in presets.

## Phase 5 gate at M4B.4e

**Open.** The four-tier M1 walkthrough and the r3 visual review are complete. Day exceeded the tier ceilings in 8 of 20 comparisons and Station 5 exceeded them in all 20. Physical phone and tablet timings and owner review remain open. The ceilings above are unchanged.

The [provisional boards](m4b-4-frames/M4B.4e/README.md) preserved the disabled frame on both renderers. No preset enables decals. The opt-in Ultra pool uses one 64 by 64 RGBA32F texture (65,536 bytes) for 1,024 marks. A changed mark writes four texels. Vintage caps the pool at 16. The WebGL2 board checked active uniform blocks against 16,384 bytes. All four decal shader variants fit the 16-texture and 224-vector limits.

### Four tiers and five viewports at `95f03f5e`

The walkthrough used Chromium 159.0.8154.6 with native WebGPU over Metal on M1, touch CSS sizes and DPR 1. Day targets were 62 px taller than the M4B.0a baseline at 390×844 and 30 px taller elsewhere. The comparisons therefore include a change in render size.

Station 5 added 12 linked material draws, one decal draw, one pass and 1,024 bytes of decal storage. Total draw increases were 17 at Low, 19 at Medium, 27 at High and 29 at Ultra. All 20 returns to Bay restored the tracked byte count exactly (Δ = 0).

- Decal and Station 5 boards passed 16/16, dual-look checks passed 24/24 and WebKit sweeps passed 81/81 (42/42 and 39/39).
- All 112/112 teardowns ended with `{buffers:0, textures:0}`. Verification covered 314/314 opaque PNG RGBA hashes and 588/588 checksums.
- The earlier RST-87 High WebGPU failures used `target3D.y = 0.5`. The framing fix merged in #882 supersedes that setup with `target3D.y = 0.65`.

### r3 delta at `468a3370`

The delta covered HDR `PASS_COLOUR` decoding with `decodeDisplay`, the `rim-highlight` recipe and decal coverage in `pass-fit.test.ts`.

- Browser cases passed 28/28 across `station-materials` (4/4), `decals-board` (12/12) and `material-recipes-board` (12/12). Unit tests passed 99/99 across `pass-fit` (55/55) and `pass-caps` (44/44).
- All six views had zero blue halo pixels at RGB (26, 45, 90). On native Metal, High had a modal ink colour of (5, 10, 25). With a ±1 tolerance, High had 5,745 ink pixels and Ultra had 5,748. Cyan rim gains ranged from 883 to 1,730 pixels. The `off` control had zero ink pixels.
- All 42/42 teardowns released every tracked buffer and texture. Verification covered 234/234 opaque PNG RGBA hashes and 279/279 checksums.
- Independent visual review passed. Minor outline bleed on thin face and hair geometry remains a separate, non-blocking art follow-up.
