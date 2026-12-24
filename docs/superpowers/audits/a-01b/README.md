# A-01b · Which renderer draws the scene?

Keep 3D in `RenderCore` and sprites in PixiJS. On Windows, one opaque mesh stopped both WebGPU adapters when the device lacked `indirect-first-instance`. The light filter matched the reference. Both timed paths missed the desktop budget, and idle frame intervals already exceeded the limit.

[Spec A §3.11](../../specs/2026-12-22-framework-architectural-refactor-design.md#311-the-renderer-spike-pixi3d-before-any-code-a-01b) sets the decisions below. Base `148aaf22`. The disposable install used `@pixi/3d` 0.2.1 and `PixiJS` 8.24.0. The repository stays on 8.23.0.

## Seven answers

| Question | Windows answer | Evidence |
| --- | --- | --- |
| 1 · Sprites around a 3D view | **No** | Both cameras drew in order on four configurations. Neither drew the mesh on the two devices without the feature. |
| 2 · Gaussian figure in a custom `DrawPipe` | **No** | The figure and mesh exchanged occlusion correctly in four configurations. Two stopped before the custom draw. |
| 3 · Depth pass in `RenderGraph` | **No** | Four matched the framework pass. Two stopped before producing scene depth. |
| 4 · Native pass between PixiJS draws | **Yes on Windows** | Six exact copies and six exact redraws. |
| 5 · Lit plane as a PixiJS `Filter` | **Yes on Windows** | Six exact matches to TypeScript after one repair. |
| 6 · Filters within 16.7 ms | **No, provisional** | All five desktop medians exceeded the limit. |
| 7 · Shared graph within 16.7 ms with Q4 passing | **No, provisional** | Texture sharing worked locally. All five desktop medians exceeded the limit. |

Windows Chromium 160.0.8195.19 ran headless with GPU acceleration. The hardware path used AMD Radeon Graphics via D3D11 for WebGL2 and AMD RDNA 2 for WebGPU. The software path used `--use-angle=swiftshader` and requested the SwiftShader fallback adapter for WebGPU. The WebGL renderer string and WebGPU adapter information confirmed the paths. The minus columns omit the feature from PixiJS’s device request. The plus columns retain it. Each run checked `device.features.has('indirect-first-instance')`. WebGL2 has no such feature.

| Test | AMD GL2 | AMD GPU + | AMD GPU − | SwiftShader GL2 | SwiftShader GPU + | SwiftShader GPU − |
| --- | --- | --- | --- | --- | --- | --- |
| Q1 orthographic | Pass | Pass | Throw | Pass | Pass | Throw |
| Q1 perspective | Pass | Pass | Throw | Pass | Pass | Throw |
| Q2 front and back | Pass | Pass | Throw | Pass | Pass | Throw |
| Q3 packed depth | Pass | Pass | Throw | Pass | Pass | Throw |
| Q4 copy and redraw | Pass | Pass | Pass | Pass | Pass | Pass |
| Q5 filter | Pass | Pass | Pass | Pass | Pass | Pass |

Every throw came from `MeshAdaptorGpu._checkIndirect` during opaque mesh preparation. Chromium’s default direct submission limit was zero. A single mesh reached the indirect path. No output exists for these cells. The required macOS and Linux runs remain unverified, including Linux SwiftShader. Q1–Q3 already have counterexamples. Q4 and Q5 have **no cross-platform sign-off**.

## Image checks

The panels contain unscaled render-target captures. Each frame is 320 × 180 except Q5.

### Q1 · Layer order

A blue sprite crosses behind a green box rotated 0.32 radians about Y. A gold sprite crosses both. At y = 90 the samples at x = 5, 45, 128, 160, 192 and 270 read background, blue, green, gold, green and blue. Columns show orthographic and perspective. Rows show AMD WebGPU and SwiftShader WebGL2.

![Two cameras with the gold strip in front and the blue strip behind the box](layers.png)

### Q2 · Mixed depth

The pipe projected the [robot fixture](../../../../packages/3d/tests/features/splat-surface/statue.ts) as 287 orthographic ellipses. It used the [splat shader’s](../../../../packages/3d/src/surfaces/splat.ts) 1.18 extent and discarded samples where `0.9 × exp(−r² / 2) < 0.5`. A box moved from depth 0.75 to 0.25 across the robot at 0.5.

An independent CPU raster of the same centres, scales and box supplied the reference. Distinct flat colours identified owners. The [3D comparator](../../../../packages/3d/tests/lib/fixture.ts) skips one-pixel owner boundaries and allows one colour level and 1/4096 in depth. All eight completed comparisons had zero owner, depth or colour failures. Before excluding edges, SwiftShader differed in 36 colour bytes per frame and AMD matched exactly. The first run cleared to black. The one repair put the intended dark sprite behind the transparent view.

Columns show CPU, AMD WebGPU and SwiftShader WebGL2. The box is behind in the first row and in front in the second.

![Reference and two GPU captures of the robot crossing the box](statue.png)

### Q3 · Scene depth

An `afterOpaque` pass added a `FullscreenPass` to the graph. It sampled `sceneDepth` and wrote [`pack3D`](../../../../packages/3d/src/gpu/backend.ts)’s 24-bit packing expression to an imported RGBA8 target. The standalone shader read a depth target with the same three rectangles at 0.25, 0.5 and 0.75 against a clear value of 1. All 230,400 bytes matched on each completed pair. The colours encode bytes.

![Standalone packed depth, graph on AMD WebGPU and graph on SwiftShader WebGL2](depth.png)

### Q4 · Shared textures

PixiJS drew overlapping rectangles to an RGBA8 texture. A native fullscreen triangle sampled it on the same device through `renderer.texture.getGpuSource(source)` or `renderer.texture.getGlSource(source).texture`. WebGL2 bracketed the draw with `renderer.resetState()`. PixiJS then drew the result with an extra gold bar. Both checks compared all 230,400 bytes, including the expected change under the bar.

Columns show source, native output and redraw. Rows show AMD WebGPU and SwiftShader WebGL2.

![The copied rectangles stay in place when PixiJS adds a gold bar](handoff.png)

### Q5 · Light filter

One filter shaded a solid colour with analytic tile normals, a directional key, two attenuated point lamps and the projected shadow of a round post. The TypeScript reference evaluated pixel centres independently at 128 × 128. The first WebGL shader lacked a GLSL ES 3 declaration. On WebGPU one channel rounded to 49 instead of 48. One repair declared the shader version and aligned the dot products and byte conversion with TypeScript. The reference stayed fixed. All 65,536 bytes matched on each device.

From left to right, TypeScript, AMD WebGL2, AMD WebGPU, SwiftShader WebGL2 and SwiftShader WebGPU.

![Warm and cool lamps on tiles with one cast shadow](plane.png)

## Q6 and Q7 · Frame times

Windows desktop Chromium, AMD WebGL2, 390 × 844 CSS pixels at device scale 3, 1170 × 2532 drawing buffer. Each pair used the same page and lamp motion. Filters ran first. The graph prototype ran two ordered steps on PixiJS’s context. PixiJS drew the colour texture, then a native fullscreen pass sampled it and applied the same lighting. This measures a fixed graph. A-23’s scheduler does not exist yet.

**Real-device performance not measured**

| Paired run | Filters median (ms) | Filters p95 (ms) | Graph median (ms) | Graph p95 (ms) |
| --- | ---: | ---: | ---: | ---: |
| 1 | 17.80 | 18.30 | 17.70 | 18.20 |
| 2 | 17.80 | 18.30 | 17.70 | 18.30 |
| 3 | 17.90 | 18.30 | 17.70 | 18.20 |
| 4 | 17.70 | 18.50 | 17.80 | 18.50 |
| 5 | 17.90 | 18.30 | 18.10 | 18.30 |
| **Median across runs** | **17.80** | **18.30** | **17.70** | **18.30** |

Each path checked a lit pixel at two lamp positions, warmed up for 30 frames and measured 600 consecutive `requestAnimationFrame` intervals. The median averages sorted samples 300 and 301. The p95 uses sample 570. All ten timed paths completed with matching lamp samples and no reported GL errors.

An idle control of 180 intervals gave a 17.70 ms median and 18.20 ms p95. Frame pacing alone exceeded 16.7 ms. The intervals include scheduling and presentation. They cannot isolate GPU time or establish a speed advantage for either path.

### Owner run at [!] Gate A

Open the supplied offline **A-01b-phone.html** on one real phone. Check for **Gate A** above the button. Press **Run 600 frames** once and keep the tab visible. Copy both lines with the phone model, browser version, orientation and resolution. Use that phone again for A-25c and Gate 2. Record the result by Gate A and revisit Table 2 before M4.

The [page source](benchmark.html) has no network requests or bundled packages. Opening the bare source runs a labelled shader-only check. It cannot sign off Q6 or Q7. The supplied offline file includes PixiJS 8.24.0 and its MIT notice. To recreate it in an isolated directory, put the page beside a scratch install of that version and run this with Node 24 and pass the installed library directory as its first argument.

```js
import { readFileSync, writeFileSync } from 'node:fs'
const read = path => readFileSync(path, 'utf8')
const library = read(process.argv[2] + '/dist/pixi.min.js').split('//# sourceMappingURL=')[0]
const notice = read(process.argv[2] + '/LICENSE')
const script = '<script>/*\n' + notice + '*/\n' + library.replace(/<\/script/gi, '<\\/script') + '\n</script>'
writeFileSync('A-01b-phone.html', read('benchmark.html').replace('<!-- PIXI -->', () => script))
```

## Table 1 · 3D renderer

**Choose row 3.** The missing-feature failures rule out a portable 3D backend. No Vintage or Modern comparison or dependency upgrade follows.

| Row | Q1–Q3 | Vintage and Modern | Decision |
| --- | --- | --- | --- |
| 1 | All yes | Equal | Take the dependency decision to Gate A. Use row 3 until approval. |
| 2 | All yes | Different | Use row 3. |
| **3** | **Any no** | **Not tried** | **RenderCore draws 3D. PixiJS draws sprites.** |

## Table 2 · 2D light

**Choose row 3 provisionally** using Windows image results and desktop timings. Keep the graph in `3d` for A-22. A-25c must show reduced and full lighting side by side. A missing platform result remains open. If Q5 fails elsewhere, use row 4 or 5 according to Q4 and Q7.

| Row | Q5 correct | Q6 fast | Q4 and Q7 both yes | Decision |
| --- | --- | --- | --- | --- |
| 1 | Yes | Yes | Either | Use full filters. Keep the graph in `3d`. |
| 2 | Yes | No | Yes | Move graph sorting and execution to `core/render` in A-25c. Add `wrapTexture` and keep the names in `3d`. |
| **3** | **Yes locally** | **No** | **No** | **Use filters with half-size light pictures and fewer lamps on `medium`.** |
| 4 | No | Not asked | Yes | Use the graph as in row 2. |
| 5 | No | Not asked | No | Test fullscreen PixiJS meshes for Q5 and Q6 in A-25c. If they fail, hold the light nodes and explain why at Gate A. |
