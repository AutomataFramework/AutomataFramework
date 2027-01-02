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

The preview builds one lighting variant for the existing hall. It adds a box probe with 32-pixel faces and a warm lamp to the bake. The normal map breaks up the reflection on the slate floor. The camera stays fixed across the six captures on each renderer. The board measures the front wall by its owner ID so the visible sky cannot account for the whole change. Switching moods reuses the loaded light field.

Run `pnpm test:browser phase3-station3-board --project=small-phone --retries=0` with `AUTOMATA_CAPTURE_DIR` set to an empty directory. The [board test](../../../packages/examples-3d/modern/tests/phase3-station3-board.spec.ts) saves the presented RGBA pixels as PNGs and records their SHA-256 hashes in JSON. The [frame inventory](../../../tests/characterization/frames-m4b-2.snap) records the eight provisional Off, Day, Dusk and Night hashes. Each renderer also saves Ultra daylight and Vintage High PNG and JSON files for comparison.

| Renderer | Baseline | Day | Dusk | Night |
| --- | --- | --- | --- | --- |
| WebGPU | [off](m4b-2-frames/M4B.2i-b/webgpu-reflections-off.png) | [day](m4b-2-frames/M4B.2i-b/webgpu-reflections-day.png) | [dusk](m4b-2-frames/M4B.2i-b/webgpu-reflections-dusk.png) | [night](m4b-2-frames/M4B.2i-b/webgpu-reflections-night.png) |
| WebGL2 | [off](m4b-2-frames/M4B.2i-b/webgl2-reflections-off.png) | [day](m4b-2-frames/M4B.2i-b/webgl2-reflections-day.png) | [dusk](m4b-2-frames/M4B.2i-b/webgl2-reflections-dusk.png) | [night](m4b-2-frames/M4B.2i-b/webgl2-reflections-night.png) |

## Local checks

Both Chromium journeys passed on Windows with zero retries. At an 844 by 390 touch viewport the gallery presented 844 by 304 pixels. All twelve frames had minimum alpha 255 and zero magenta pixels. Neither backend logged a console or page error. Each scene released all tracked buffers and textures.

Vintage High now skips bent-normal occlusion and sky matching for props with a probe pivot. The brass block (owner 2002) has no baked sky data. Its 7,459 samples averaged 110.9097 RGB on WebGPU and 110.9102 on WebGL2. On both renderers, 0% of samples had all three channels at or below 16.

The High and Ultra WebGPU traces separated the visibility pyramid (`visibility`), ray trace (`screen-reflections`) and resolve (`reflection-blend`). WebGL2 used `depth-half`, `depth-quarter` and `depth-eighth` before the trace and resolve. Neither renderer ran a planar reflection pass. The board also checked the active shader variants for local and global probes, baked sky, bicubic filtering, specular anti-aliasing and bent-normal occlusion.

At High, 98.3% of WebGPU pixels and 98.7% of WebGL2 pixels changed by more than three levels in at least one RGB channel between day and the baseline. These figures include all lighting changes. They do not isolate the cost or contribution of a single pass.

| Mean RGB of the front wall, 0 to 255 | Off | High day | High dusk | High night | Ultra day |
| --- | ---: | ---: | ---: | ---: | ---: |
| WebGPU | 91.51 | 77.26 | 69.56 | 67.41 | 92.15 |
| WebGL2 | 93.22 | 77.97 | 68.75 | 66.75 | 77.97 |

High now retains 84% of the baseline wall brightness on both renderers. The board requires High and Ultra daylight to exceed 75% of the baseline and the wall to darken by more than one level at each step from day through dusk to night. Ultra used screen lighting on WebGPU and probes on WebGL2.

The earlier touch walkthrough covered Medium at dusk at 390 by 844, 844 by 390, 768 by 1024, 1024 by 768 and 1280 by 720. Each size used browser emulation.

The build, lint, unused code, type, line budget and focused unit checks passed. Both software shader checks passed. Compared with `5ed5ebf8`, only four `BENT_OCCLUSION` and eight `GLOBAL_PROBES` rows changed, all in Vintage shaders. The other 5,922 rows across 18 shader snapshots stayed byte-identical. Both Off frames matched their earlier hashes. The public API, journey inventory, stamps and all 273 recorded bake digests matched. The preview also generated `modern/built/world-station/shards.gate.bin`, which the parent build produces identically but the inventory omits.

The global light board matched 42 of 48 M4B.2e records. Restoring bounce, hemisphere light and the metallic reflection scale changed the two physical probe views on each renderer. The two WebGL2 screen views also changed because they fall back to probes. The earlier records remain intact. Both projections kept leakage below 0.031%, and the probe pivots matched the lit and dark samples exactly.

## Apple M1 walkthrough

### Full Phase 3 run at `ef780d15`

On macOS with Apple M1 Metal, 129/129 browser tests and 131/131 focused unit tests passed with zero retries. All 32 RST-87 values were below 10%. All 80 native releases reached zero tracked buffer and texture bytes. Returning to the Bay added 36 texture bytes before release.

All 753 PNGs were opaque and had zero magenta pixels. Two decoders produced matching SHA-256 hashes for every image. All 1,559 manifest checksums matched.

Each row covers four tiers at five viewports. The last column counts tier overruns by metric. A view can exceed more than one limit.

| View | Above viewport ceiling | Above tier ceiling | Tier overruns |
| --- | ---: | ---: | --- |
| Day at baseline sizes | 19/20 | 10/20 | 8 CPU, 2 GPU |
| Day with touch | 20/20 | 11/20 | 7 CPU, 3 GPU, 4 memory |
| Station 3 Day | 15/20 | 13/20 | 13 GPU, 5 passes, 10 compute groups |
| Station 3 Dusk | 15/20 | 13/20 | 13 GPU, 5 passes, 10 compute groups |
| Station 3 Night | 16/20 | 13/20 | 12 GPU, 5 passes, 10 compute groups |
| Station 3 Off | 9/20 | 2/20 | 2 GPU |

### Second run at `5ed5ebf8`

On macOS 27.0.1 with Apple M1 Metal, 12/12 browser tests and 169/169 focused unit tests passed. The run verified 234/234 PNGs and 500/500 checksums. All 27 releases were clean.

The Modern High Day front wall (owner 4) recovered at all three sizes. Maximum global light leakage was 0.03065% against a 0.5% limit.

| Viewport | Previous wall mean | New wall mean | Share of Off |
| --- | ---: | ---: | ---: |
| 1280 ? 720 | 14.27 | 81.75 | 86.43% |
| 844 ? 390 | 12.83 | 77.20 | 84.42% |
| 390 ? 844 | 13.56 | 84.39 | 86.80% |

Of 52 views, 21 exceeded a tier ceiling. The counts were 0 CPU, 20 GPU, 0 GPU bytes, 9 full passes, 0 smaller passes and 18 compute groups.

Two initial Vintage captures had size errors in the capture harness. A separate transition journey found dark samples on Vintage High brass (owner 2002). The share with a maximum RGB channel at or below 16 was 42.121% by day, 39.461% at dusk and 54.506% at night, against 0.000% with effects off.

### Third run at `b14f5574`

On macOS 27.0.1 with Apple M1 Metal, 16/16 browser tests and 170/170 focused unit tests passed. The run verified 316/316 PNGs and 450/450 checksums with zero harness errors.

At 360 grid lines, the dark share on Vintage High brass (owner 2002) fell to 0.000% in Off, Day, Dusk and Night. The browser brass mean was 110.99 in WebKit and 110.91 in Chromium. Both had 0.000% of samples with a maximum channel at or below 16.

| Sky | Brass mean RGB | Wall luma |
| --- | --- | ---: |
| Day | 188.08 / 102.04 / 44.14 | 91.458 |
| Dusk | 153.43 / 63.96 / 17.37 | 68.980 |
| Night | 48.47 / 27.07 / 14.76 | 25.013 |

In Modern High Day, 116 of 811,520 pixels changed by at most one channel level. The wall mean delta was 0.000000.

## Open gate checks

The captures remain provisional. Physical phone and tablet timings, viewport and tier overruns, and Owner Gate 1 visual review remain open. The overruns include GPU time, full passes, compute groups and the four touch views over the memory ceiling. Independent code and visual reviews remain open. The hardware budget has yet to pass.
