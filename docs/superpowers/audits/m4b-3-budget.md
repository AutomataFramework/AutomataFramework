# M4B.3 budget for Modern phase 4

**Draft adopted as a ceiling under D1.** Geometry and foliage. No preset may raise a setting or increase the cost of an existing frame. These limits grant no permission to spend.

| Tier | CPU ms | GPU ms | GPU bytes | Passes | Smaller passes | Compute groups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 2.152 | 8.032 | 48173512 | 5 | 0 | 0 |
| Medium | 3.092 | 45.215 | 97501480 | 8 | 14 | 1 |
| High | 5.000 | 85.929 | 167205420 | 9 | 20 | 3 |
| Ultra | 8.820 | 135.120 | 219552684 | 9 | 28 | 3 |

The [M4B.0a baseline](m4b-0-baseline.md) gives the matching viewport limits, target sizes, node measurements and counting rules. CPU and GPU columns are the largest viewport medians of per-frame node sums on the Apple M1 Mac, rounded to 0.001 ms. GPU intervals can overlap. Use the same metric at the gate. GPU bytes are the highest tracked total. K23 freezes the observed pass counts, including existing overruns. Ultra uses the measured ceiling in this note.

Check the visibility group and the grass draw separately. Compare the same camera path with detail selection and culling disabled in presets.

At `M4B.3e`, add the phase 4 station to `/modern/` and repeat the four-tier walkthrough at all five viewports. Compare each existing view with its own baseline before evaluating the new station. Report any overrun. Physical reference phone and tablet measurements and the owner's approval remain owed at the stop.

## Station 4 verification for M4B.3e-b

Open `/modern/?station=geometry&tier=medium`. Walk follows the same five-second path in either direction.
Mood selects **Detail & culling** or **Grass**. Splat switches the selected setting. Start with
`&compare=off` to disable detail selection and indirect culling in every tier, or `&grass=off` to
isolate the grass draw. Tier cycles through Low, Medium, High and Ultra. Low always uses direct draws.
The default gallery uses its original hall and presets.

The Modern preview build runs `scripts/geometry-station.ts` to compile the garden from its sector
plan and the coplanar example's brass inlay. The generated shell recesses the covered wall by 1 mm. The urn has three
simplified meshes. The renderer blends successive levels over eight frames during a slow approach.
The seeded grass uses the garden wind and the shell's Less motion setting.

### Windows checks

The focused CPU tests passed for detail selection and blending, culling, foliage, coplanar geometry,
the Modern look, RST-45 and characterization. The Chromium board used an 844 × 390 touch viewport
at device scale 1 and Medium quality. It samples the brass and grass by owner and records the
[provisional frames](m4b-3-frames/M4B.3e-b/). Each presented hash covers the decoded RGBA screenshot.

| Check | Observed result |
| --- | --- |
| WebGPU visibility | Four visibility passes and indirect draws with culling enabled. Neither appeared in the direct comparison. |
| WebGL2 fallback | CPU culling and direct draws. The far view submitted 16,815 forward triangles with detail selection and 25,551 without it. |
| Grass alone | With detail selection and indirect culling off, disabling 2,030 blades reduced forward draws from 15 to 14 and triangles from 25,551 to 13,371. |
| Motion | Grass coverage moved on WebGPU and stayed fixed on WebGL2 with Less motion enabled. |

These counts describe the Windows run. Indirect submissions do not appear in the forward draw counter.
The board checks the render pass encoder separately. Run
`pnpm test:browser phase4-station4-board --project=small-phone` to repeat it.

The built preview also showed grass, urns and brass on WebGPU Low in Chromium 159.0.8154.6 at
390 × 844, 844 × 390, 768 × 1024, 1024 × 768 and 1280 × 720. These were emulated viewport checks.
The station adds eight provisional frames and leaves the previous 72 Phase 4 records and all 5,896
shader snapshot entries unchanged.

### Pending before the Phase 4 gate closes

- Repeat the [M1 walkthrough](m4b-0-baseline.md) at four tiers and five viewports. Compare each
  existing view with its baseline first. Repeat the garden path with each switch off and report
  CPU and GPU times, bytes and pass overruns. The Windows run cannot establish compliance.
- Run the Mac WebKit checks on WebGPU and forced WebGL2. Measure the physical reference phone and tablet.
- Complete independent code and visual reviews and obtain Owner Gate 1 approval. All captures remain provisional.
