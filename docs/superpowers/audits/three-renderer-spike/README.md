# Three.js spike · Can one renderer draw 2D and 3D?

**Recommended path: `THREE.WebGPURenderer` with TSL for both 2D and 3D.** It passed every image check on WebGPU, on WebGL2, on SwiftShader and in Playwright WebKit. The WebGPU feature that stopped `@pixi/3d` made no difference. Classic `THREE.WebGLRenderer` is smaller and also passed its four tests, but nothing here forces the fallback to it.

Two things still decide the cost. A 3D-only game downloads more, and no approved golden picture was compared. Text is not a blocker: [the way the framework draws words today](#text-and-shapes) works in `three` unchanged. See [what this does not prove](#what-this-does-not-prove).

This spike follows the method of [A-01b](../a-01b/README.md). Base `1056864e`. The disposable install used `three` 0.188.0 and `@types/three` 0.188.0, the `latest` tag on 2026-12-23. Both package manifests say MIT, and so does the `LICENSE` file of `three`. The repository gains no dependency and keeps `PixiJS` 8.23.0.

## Seven answers

| Question | Answer | Evidence |
| --- | --- | --- |
| 1 · Backend portability | **Yes on Windows** | 56 of 56 `WebGPURenderer` runs finished. Removing `indirect-first-instance` changed no pass or fail. |
| 2 · 2D and 3D in one scene | **Yes on Windows** | Sprites matched the CPU picture byte for byte. Box and strips had zero failures with both cameras. |
| 3 · Gaussian figure | **Yes on Windows** | Zero owner and colour failures in three poses. All depth misses are explained below. |
| 4 · Looks, 2D light and filters | **Yes on Windows** | The light plane matched exactly. Looks were within one colour level. |
| 5 · Owner IDs and depth | **Yes, with packed IDs** | Exact IDs, depth within one 24-bit step, main frame unchanged. Integer targets fail on WebGL2. |
| 6 · Disposal, Node and size | **Yes, with one release step** | Nothing left after 40 restarts. The caller must release its WebGL2 context. |
| 7 · Frame time | **No difference found on the desktop. Phone open.** | Every median was within 0.3 ms of an idle page. The desktop was busy, and no phone was measured. |

Each question allowed one working attempt and one repair, as in A-01b. Q3 and Q5 used their repair on the owner target. Q4 used its repair on the dither.

## Q1 · Backends

Windows Chromium 159.0.8154.6 and WebKit 27.2 came from Playwright 1.65.1 and ran headless. The hardware path used AMD Radeon Graphics through D3D11 for WebGL2 and AMD RDNA 2 for WebGPU. The SwiftShader path used the Linux flags of [`chromium-3d.ts`](../../../../tests/lib/chromium-3d.ts) on Windows. The WebGL renderer string and the WebGPU adapter information confirmed both paths. The minus columns remove `indirect-first-instance` from the device request, and each run checked `device.features`.

| Test | AMD GL2 | AMD GPU + | AMD GPU − | SwiftShader GL2 | SwiftShader GPU + | SwiftShader GPU − | WebKit default | WebKit GL2 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Q2 pixel sprites | Pass | Pass | Pass | Pass | Pass | Pass | Pass | Pass |
| Q2 layers, both cameras | Pass | Pass | Pass | Pass | Pass | Pass | Pass | Pass |
| Q2 `BatchedMesh` | Pass | Pass | Pass | Pass | Pass | Pass | Pass | Pass |
| Q3 figure, three poses | Pass | Pass | Pass | Pass | Pass | Pass | Pass | Pass |
| Q4 light plane | Pass | Pass | Pass | Pass | Pass | Pass | Pass | Pass |
| Q4 looks | Pass | Pass | Pass | Pass | Pass | Pass | Pass | Pass |
| Q5 packed owner IDs | Pass | Pass | Pass | Pass | Pass | Pass | Pass | Pass |
| Q5 integer owner IDs | **Fail** | Pass | Pass | **Fail** | Pass | Pass | **Fail** | **Fail** |

A counter on `drawIndirect` and `drawIndexedIndirect` stayed at zero in every WebGPU run. `three` only draws indirectly when a geometry asks for it, so ordinary meshes never reach the path that threw in `@pixi/3d`.

**WebKit has WebGL2 and no WebGPU.** `navigator.gpu` is absent from secure `http://localhost` and `https` pages. The default `WebGPURenderer` logged `WebGPU is not available, running under WebGL2 backend` and carried on. The five WebKit pictures compared with AMD WebGL2 were identical byte for byte. This is Playwright WebKit on Windows. It is not Safari, and Safari with WebGPU remains untested.

Classic `WebGLRenderer` ran the three Q2 tests and Q3 in GLSL on AMD, SwiftShader and WebKit. All 12 runs passed.

The checker also failed when it should. It reported 441 wrong bytes when the sprite palette changed and the captures had not.

## Q2 · Sprites and a 3D box

Columns show pixel art at 320 × 180, one mixed scene with an orthographic camera, and a perspective world with a pixel layer over it. Rows show AMD WebGPU without the feature, SwiftShader WebGL2 and WebKit.

![Pixel sprites, strips crossing a turned box and both together on three backends](layers.png)

- **Pixel art.** One instanced draw placed 58 atlas sprites with nearest sampling and flips. All 230,400 bytes matched a CPU copy of the atlas. The same scene drawn at three times the size, and the small picture grown three times, each matched all 2,073,600 bytes on the canvas. The default sRGB colour path also kept every palette byte.
- **Mixed depth.** A blue strip passes behind a green box turned 0.32 radians. A gold strip passes in front. A pink strip goes through the box. The objects were drawn nearest first, so only the depth buffer could order them. A CPU ray for each pixel gave the reference, and the [3D comparator](../../../../packages/3d/tests/lib/fixture.ts) found zero failures in the target and on the canvas.

## Q3 · Gaussian figure

The [robot fixture](../../../../packages/3d/tests/features/splat-surface/statue.ts) became 287 instanced ellipses. The projection maths of the [splat shader](../../../../packages/3d/src/surfaces/splat.ts) was written once in TSL with its 1.18 extent and half-opacity cutoff. The box moved from depth 0.75 to 0.25 with the robot at 0.5. A third pose turned and leaned the robot so that it passes through the front of the box.

A-01b did not commit its CPU raster, so this one was written again from its description. It tests each pixel against the projected covariance and shares no code with the shader. Colour, owner and depth came from one pass with two colour targets.

| Pose | Owner | Colour | Depth, AMD and WebKit | Depth, SwiftShader |
| --- | ---: | ---: | ---: | ---: |
| Box behind | 0 | 0 | 0 | 0 |
| Box in front | 0 | 0 | 0 | 0 |
| Robot through the box | 0 | 0 | 3 pixels | 33 pixels |

Each depth miss equals the depth of a neighbouring ellipse. Those pixels are edges between two ellipses of one owner, which the comparator does not skip. Columns show CPU, AMD WebGPU, SwiftShader WebGL2 and WebKit.

![The CPU reference and three captures of the robot behind, in front of and through the box](statue.png)

## Q4 · Looks, light and filters

Columns show Vintage, Modern with ACES, Modern with AgX, and the lit 2D plane. Rows are as in Q2.

![Vintage and Modern rooms and a lit tile plane on three backends](looks.png)

- **Vintage.** Nearest textures, light in four steps, linear fog and 5-bit colour with a 4 × 4 dither.
- **Modern.** Physical materials, a shadow map, a lightmap, a colour grade and a tone curve. Turning off the lightmap or the shadow changed the picture, so both took part.
- **Light plane.** The key light, two lamps and cast shadow of A-01b Q5 ran as one filter node. All 65,536 bytes matched TypeScript on all eight configurations.
- **Filters.** A filter was a function from picture to picture, and a list of filters was a fold. Swapping two filters changed the picture as predicted.

For the looks, TypeScript took the half-float scene picture and worked out the finished one. Every byte was within one level. SwiftShader differed in 0 bytes for Vintage and at most 19 for Modern. AMD differed in up to 24,774 of 230,400 bytes, always by one level. AMD hardware may round shader output before it stores 8 bits. That cause is inferred.

These looks prove the parts. They are not copies of the approved Vintage and Modern pictures.

## Q5 · Owner IDs and depth

One uniform on the renderer read each object's ID, so no material had to know about picking. Five rectangles used IDs 1, 255, 256, 4097 and 65535. Columns show the main frame, false-coloured owners, depth in grey and the packed depth bytes.

![Main frame, owner IDs, depth and packed depth on three backends](depth.png)

- All 57,600 IDs matched on eight configurations. Six single-pixel reads agreed with them.
- Depth came from a `depth24plus` texture through the repository's 24-bit packing. The largest error was one step in 16,777,215.
- The main frame had equal bytes before and after picking, in its target and on the canvas.

**Do not use an integer target on WebGL2.** The first frame is right. The next clear raises `INVALID_OPERATION`, because `three` clears every colour target with `clearBufferfv`. After the objects were removed, 32,800 old IDs remained on AMD, SwiftShader and WebKit. Two 8-bit channels for each ID left none. The repository's `Targets3D` can keep its `Uint16Array` and unpack on read.

## Q6 · Disposal, Node and size

Counters under the library recorded each GPU object made and released. Each cycle drew the sprites, the figure, a shadowed box and a filter, then disposed of them. Every cycle gave the same picture.

| 40 cycles | AMD GPU | AMD GL2 | SwiftShader GPU | WebKit | Classic on AMD |
| --- | --- | --- | --- | --- | --- |
| Buffers, textures and programs left, new renderer each time | 0 | 0 | 0 | 0 | 160 textures, 120 framebuffers |
| The same, one canvas used again | 0 | 0 | 0 | 0 | 160 textures, 120 framebuffers |
| Growth with one renderer and 40 scenes | 0 | 0 | 0 | 0 | 0 |
| Devices destroyed | 40 of 40 | Not used | 40 of 40 | Not used | Not used |
| Contexts still open after `dispose()` | Not used | 16 | Not used | 16 | 16 |
| Contexts still open after `loseContext()` | Not used | 0 | Not used | 0 | 0 |

The browser caps open contexts at 16 and drops the oldest. `dispose()` leaves a WebGL2 context open when the caller supplied the canvas. Call `WEBGL_lose_context` after `dispose()`, or keep one canvas. The browser then frees whatever a classic renderer left behind.

**Node.** A game file that loads `three/webgpu` inside `openRenderer` loaded no file of `three` when Node imported it and ran a tick, so rule S22 holds. `three/webgpu`, `three/tsl` and `three` also import in Node 24 without a page and add no globals.

**Size.** Rolldown 1.3.4, minified, then gzip level 9. esbuild 0.28.2 gave gzip sizes 2 to 6 percent larger and the same order.

| Bundle | Minified | Gzip |
| --- | ---: | ---: |
| `three/webgpu` and TSL, whole module | 1,162,972 | 310,864 |
| `three/webgpu` and TSL, named imports | 878,215 | 232,749 |
| `three`, whole module | 759,976 | 188,871 |
| `three`, named imports | 567,246 | 137,805 |
| Both renderers together | 1,547,637 | 403,657 |
| `PixiJS` 8.23.0, whole module | 979,739 | 277,813 |
| `packages/3d` main entry | 127,051 | 47,494 |
| `packages/3d` with Vintage and Modern | 303,579 | 108,148 |

The `packages/3d` rows leave out `core` and `zod`. They include cameras, scenes and figures that stay after `RenderCore` goes, so they are not a like-for-like swap.

- **2D game.** The stage loads the whole of `PixiJS` today. The whole of `three/webgpu` adds 33 KB. A small module that re-exports only the names in use saves 45 KB.
- **3D game.** `packages/3d` carries no library today. The download grows by at least 124 KB, even if nothing of `packages/3d` stayed.
- **Do not ship both renderers.** Classic adds 93 KB, and `WebGPURenderer` already falls back to WebGL2.

## Q7 · Frame times

Windows desktop Chromium, AMD graphics, 390 × 844 CSS pixels at device scale 3, 1170 × 2532 drawing buffer. Each frame moved 400 sprites and drew tiles, a turning box, the 287-ellipse figure and the light filter with two lamps. The first renderer changed from run to run.

**Real-device performance not measured**

| Run | Idle median / p95 (ms) | WebGPU median / p95 | WebGL2 through `WebGPURenderer` | Classic WebGL2 |
| --- | ---: | ---: | ---: | ---: |
| 1 | 17.70 / 18.10 | 17.70 / 18.20 | 17.80 / 18.30 | 17.90 / 35.00 |
| 2 | 17.85 / 18.10 | 17.70 / 18.20 | 17.80 / 18.10 | 17.80 / 18.10 |
| 3 | 17.80 / 18.10 | 17.90 / 35.10 | 17.90 / 35.00 | 17.70 / 18.10 |
| 4 | 17.90 / 18.10 | 17.70 / 18.10 | 17.70 / 18.20 | 17.60 / 18.20 |
| 5 | 17.70 / 18.10 | 17.70 / 18.10 | 17.75 / 18.10 | 17.70 / 18.20 |
| 6 | 17.70 / 18.20 | 17.70 / 18.20 | 17.70 / 18.20 | 17.90 / 18.10 |
| 7 | 17.80 / 18.10 | 17.60 / 18.20 | 17.90 / 53.10 | 17.70 / 18.20 |
| **Median across runs** | **17.80 / 18.10** | **17.70 / 18.20** | **17.80 / 18.20** | **17.70 / 18.20** |
| Script for each frame, median (lowest to highest) | | 0.95 (0.75 to 3.71) | 0.87 (0.52 to 2.79) | 0.39 (0.29 to 1.49) |

Each path checked a lit pixel at two lamp positions, warmed up for 30 frames and measured 600 `requestAnimationFrame` intervals.

- **The numbers cannot rank the renderers.** The idle page alone took longer than 16.7 ms, so frame pacing set every median.
- **The computer was busy.** Other work pushed the CPU to between 94 and 100 percent at some point in all seven runs. No run met the planned limit of 60 percent. Each renderer had at least one p95 of 35 ms, and the idle page had none. Two earlier runs under heavier load are left out. One had a 106 ms p95 and the other crashed its tab.
- **Classic spent less script time in all but one run.** The medians differ by about 0.5 ms on this desktop. That could matter on a phone.

### Owner run on a phone

Build the offline page with the script below and open it on one real phone. Press **Run 600 frames** once, and keep the tab visible and the phone still. Copy every line with the phone model and browser version. A renderer that the browser lacks says so and is skipped.

The [page source](benchmark.html) has no network requests or bundled packages. Opened bare, it runs a labelled shader-only check, which cannot answer Q7. To build the offline page, put the source in an isolated directory with a scratch install of `three` 0.188.0 and `esbuild` 0.28.2, and run this with Node 24 and pass the installed library directory as its first argument. The result is about 1.5 MB and includes the MIT notice.

```js
import { readFileSync, writeFileSync } from 'node:fs'
import { buildSync } from 'esbuild'
const read = path => readFileSync(path, 'utf8')
const contents = `export * from 'three/webgpu'
export { WebGLRenderer, WebGLRenderTarget } from 'three'`
const { outputFiles } = buildSync({
  stdin: { contents, resolveDir: '.' }, bundle: true, minify: true, write: false,
  format: 'iife', globalName: 'UnifiedThree', target: 'es2022', legalComments: 'none',
})
const notice = read('node_modules/three/LICENSE')
const library = outputFiles[0].text.replace(/<\/script/gi, '<\\/script')
const script = '<script>/*\n' + notice + '*/\n' + library + '\n</script>'
writeFileSync('three-spike-phone.html', read('benchmark.html').replace('<!-- THREE -->', () => script))
```

## Text and shapes

The framework does not use PixiJS for text layout or vector shapes. `drawText2D` writes words on a Canvas 2D picture and uploads it. Rectangles, circles and lines are tinted white pictures. `three` can do both the same way.

| | Canvas 2D picture in `three` | `@pmndrs/glyph` 0.1.0 |
| --- | --- | --- |
| `WebGPURenderer`, eight configurations | Pass. Every byte equal on Chromium, within one level on WebKit. | Pass with MSDF, Slug and bitmap fonts |
| Classic `WebGLRenderer` on AMD | Pass, every byte equal | **Throws.** Its documentation rules classic out. |
| Behind and in front of a 3D box | Not run. The picture sits on a plane, like the sprites in Q2. | Ignores depth by default. A material hook that sets `depthTest` gave 0 pixels of ink behind the box and all of them in front. |
| Added download, gzip | 0 | 125 KB of script and 501 KB of WebAssembly, then the fonts |
| Fonts | Any browser font | Must be baked first. It refuses WOFF2 and variable fonts. |

[`@pmndrs/glyph`](https://github.com/pmndrs/glyph) is an MIT typography engine for `three` with shaping, paragraph layout, carets and text that stays sharp at any size. It works without React. Only its `/react` entry imports React, and the measured bundles contain none. It also imports in Node and adds no globals.

**Keep Canvas 2D for `label2D`. Do not add glyph now.**

- Its 626 KB is about twice the whole renderer, for a framework that needs only short labels today.
- The bundled Noto Sans Latin fonts are variable WOFF2, so glyph needs new static font files. Noto Sans Latin came to 73 KB as Slug and 817 KB as MSDF. Noto Sans Japanese came to 3.3 MB as Slug.
- It is young. The repository began in July 2026, and its documentation already describes breaking changes for 0.2.
- npm could not install it beside its optional React packages. `--legacy-peer-deps` skipped them.

Look at it again if a game needs words in the 3D world that stay sharp as the camera moves close, long paragraphs, or animated letters.

## Decision

| Row | WebKit and SwiftShader | Decision |
| --- | --- | --- |
| **1** | **No blocker** | **Use `WebGPURenderer` with TSL for 2D and 3D. WebGL2 is its fallback.** |
| 2 | A blocker in `WebGPURenderer` only | Use classic `WebGLRenderer` with GLSL. |
| 3 | A blocker in both | Keep PixiJS and `RenderCore`. |

| | `WebGPURenderer` and TSL | Classic `WebGLRenderer` |
| --- | --- | --- |
| Shaders | One TSL source for WGSL and GLSL | GLSL only |
| WebGPU | Yes, with WebGL2 fallback | No |
| Clear colours for each target | Yes | No, one colour for all |
| Leftovers after `dispose()` | None | 4 textures and 3 framebuffers each time |
| Named imports, gzip | 232,749 | 137,805 |

## Revising Spec A Phase 3

These are proposals for the revision, not approved changes.

| Units | Change |
| --- | --- |
| `A-21`, `A-21a` | Replace paired `.wgsl` and `.glsl` files with TSL. Decide how warm pipelines map to `compileAsync`, which was not tested. |
| `A-22`, `A-22a` | Replace `RenderCore` with a thin owner of the `three` renderer that also releases the context. `wrapTexture` is no longer needed. |
| `A-23` | Build the graph from `RenderPipeline` and `pass`. Keep the node names and the trace. |
| `A-24` to `A-24c` | Express both looks as node materials. Plan for new golden pictures. |
| `A-25` | `ScreenFilter.shader` becomes a function from picture to picture. |
| `A-25b`, `A-25c`, `A-25i` | Draw planes, light and groups with the same renderer. Keep Canvas 2D words and tinted shapes. |

### Gotchas

- `PostProcessing` became `RenderPipeline` in r183. The old name warns and will be removed.
- **A silent TSL trap.** `.toUint()` on a `vec2` gives one number, so `.y` reads `x`. Neither backend reports it. Use `uvec2(value)`. This broke the first dither.
- Render targets read back bottom row first on WebGL2 and top row first on WebGPU. Flip once at the boundary.
- `three` converts colour by default. Mark sprite atlases as sRGB, or palette colours shift.
- `trackTimestamp` was removed in r188 and replaced by `GPUTimer`. APIs change between releases, so pin an exact version.

## What this does not prove

- **Text in a long session.** One label was drawn, changed and removed. The picture cache of `drawText2D` was not ported, and glyph was not tested with owner IDs or many labels.
- **Golden pictures.** No approved frame was compared. The rule of 2026-12-22 keeps refactor frames equal bit for bit through Gate A, and a new renderer will need the owner's decision on that.
- **Skinned figures, cloth, particles and compute** were not tried.
- **Platforms.** Everything ran on Windows. Linux, macOS, Safari and phones remain unverified.
