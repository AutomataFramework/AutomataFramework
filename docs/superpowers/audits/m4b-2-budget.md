# M4B.2 budget for Modern phase 3

**Draft adopted as a ceiling under D1.** Reflections and global light. No preset may raise a setting or increase the cost of an existing frame. These limits grant no permission to spend.

| Tier | CPU ms | GPU ms | GPU bytes | Passes | Smaller passes | Compute groups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 2.152 | 8.032 | 48173512 | 5 | 0 | 0 |
| Medium | 3.092 | 45.215 | 97501480 | 8 | 14 | 1 |
| High | 5.000 | 85.929 | 167205420 | 9 | 20 | 3 |
| Ultra | 8.820 | 135.120 | 219552684 | 9 | 28 | 3 |

The [M4B.0a baseline](m4b-0-baseline.md) gives the matching viewport limits, target sizes, node measurements and counting rules. CPU and GPU columns are the largest viewport medians of per-frame node sums on the Apple M1 Mac, rounded to 0.001 ms. GPU intervals can overlap. Use the same metric at the gate. GPU bytes are the highest tracked total. K23 freezes the observed pass counts, including existing overruns. Ultra uses the measured ceiling in this note.

Measure the visibility pyramid and resolve separately. Keep screen and planar reflections mutually exclusive.

## Station 3 comparison board

Open `/modern/?station=reflections` for High at day. **Walk** moves closer to the brass block. **Style** switches between Modern and Vintage. **Mood** cycles through day, dusk and night. **Tier** cycles through the four quality levels. **Splat** switches the effects on and off. Use `&tier=low|medium|high|ultra`, `&mood=day|dusk|night` or `&compare=off` to start at a specific setting.

| Tier | Reflections | Global light | Specular anti-aliasing and occlusion | Wall lightmap |
| --- | --- | --- | --- | --- |
| Low or comparison off | Off | Baked | Off | Bilinear |
| Medium | Local probe | Baked | On | Bicubic |
| High | Screen | Probes | On | Bicubic |
| Ultra | Screen | Screen on supported WebGPU devices, otherwise probes | On | Bicubic |

The preview builds one lighting variant for the existing hall. It adds a box probe with 32-pixel faces and a warm lamp to the bake. The normal map breaks up the reflection on the slate floor. The camera stays fixed across the four captures on each renderer. The board measures the front wall by its owner ID so the visible sky cannot account for the whole change. Switching moods reuses the loaded light field.

Run `pnpm test:browser phase3-station3-board --project=small-phone --retries=0` with `AUTOMATA_CAPTURE_DIR` set to an empty directory. The [board test](../../../packages/examples-3d/modern/tests/phase3-station3-board.spec.ts) saves the presented RGBA pixels as PNGs and records their SHA-256 hashes in JSON. The [frame inventory](../../../tests/characterization/frames-m4b-2.snap) records the provisional hashes.

| Renderer | Baseline | Day | Dusk | Night |
| --- | --- | --- | --- | --- |
| WebGPU | [off](m4b-2-frames/M4B.2i-b/webgpu-reflections-off.png) | [day](m4b-2-frames/M4B.2i-b/webgpu-reflections-day.png) | [dusk](m4b-2-frames/M4B.2i-b/webgpu-reflections-dusk.png) | [night](m4b-2-frames/M4B.2i-b/webgpu-reflections-night.png) |
| WebGL2 | [off](m4b-2-frames/M4B.2i-b/webgl2-reflections-off.png) | [day](m4b-2-frames/M4B.2i-b/webgl2-reflections-day.png) | [dusk](m4b-2-frames/M4B.2i-b/webgl2-reflections-dusk.png) | [night](m4b-2-frames/M4B.2i-b/webgl2-reflections-night.png) |

## Local checks

Both Chromium journeys passed on Windows with zero retries. At an 844 by 390 touch viewport the gallery presented 844 by 304 pixels. All eight frames had minimum alpha 255 and zero magenta pixels. Neither backend logged a console or page error. Each scene released all tracked buffers and textures.

The High and Ultra WebGPU traces separated the visibility pyramid (`visibility`), ray trace (`screen-reflections`) and resolve (`reflection-blend`). WebGL2 used `depth-half`, `depth-quarter` and `depth-eighth` before the trace and resolve. Neither renderer ran a planar reflection pass. The board also checked the active shader variants for local and global probes, baked sky, bicubic filtering, specular anti-aliasing and bent-normal occlusion.

At High, 98.8% of WebGPU pixels and 98.9% of WebGL2 pixels changed by more than three levels in at least one RGB channel between day and the baseline. These figures include all lighting changes. They do not isolate the cost or contribution of a single pass.

| Mean RGB of the front wall, 0 to 255 | Day | Dusk | Night |
| --- | ---: | ---: | ---: |
| WebGPU | 12.84 | 37.14 | 39.45 |
| WebGL2 | 13.00 | 38.70 | 39.56 |

The touch walkthrough also covered Medium at dusk at 390 by 844, 844 by 390, 768 by 1024, 1024 by 768 and 1280 by 720. Each size used browser emulation.

The build, lint, unused code, type, line budget and focused unit checks passed. Both software shader checks passed. Compared with `89791a17`, all 5,934 rows across 18 shader snapshots, the public API, bake digests, stamps and earlier frame records were unchanged. The journey inventory added two entries and removed none.

## Open gate checks

The captures remain provisional. Repeat the M1 Mac walkthrough at all four tiers and five viewports. Compare every existing view with its own baseline before measuring Station 3 and report any overrun. Record physical phone and tablet measurements. Independent code and visual reviews and owner Gate 1 approval remain open. The hardware budget remains unverified.
