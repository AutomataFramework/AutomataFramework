# Dependency replacement and buy-vs-build audit

**Add four packages, each at a named unit. Test seven more candidates before deciding. Keep the simulation, the codecs and the formats as they are.** The largest saving is not a new package. `three` 0.188.0 already ships screen effects, a UV unwrapper and two light bakers that Spec A plans to write or keep.

| Verdict | What |
| --- | --- |
| **ADOPT** | `fflate` for exports, `three-mesh-bvh` for picking, `navcat` for navigation meshes and paths, `meshoptimizer` for simplification after Gate A, and the screen effects and loaders inside `three` |
| **SPIKE FIRST** | Rust light baker, UV unwrapping (`three` against xatlas), `@pmndrs/upscaler`, `navcat` crowds, `math/ik` and `math/noise`, `gltf-transform`, `partysocket`, `three-vrm-springbone`, and the light and retargeting add-ons of `three` |
| **DEFER** | `@pmndrs/gi`, `raytracer`, `pathtracer`, `bvh`, `uikit`, `pointer-events`, `vanilla`, `three-bvh-csg`, `flatbush`, bin packers, `rapier2d`, Blood |
| **KEEP CUSTOM** | Seeded random, trigonometry, eases, state hashes, canonical JSON, PNG, JPEG and WAV codecs, loudness, pixel art, autotiling, path curves, gamepad and haptics |

This audit changes no dependency. [AGENTS.md](../../../../AGENTS.md) requires owner approval for each one. Base `7a391194`. Registry facts were read on 2026-12-23.

## Two rules that decide most answers

**Bake digests stay equal through Gate A.** Section 1.3 of [Spec A](../../specs/2026-12-22-framework-architectural-refactor-design.md) keeps the GLB reader and writer, PNG codec, light bakers, asset intake, simplifier and impostors as they are. A bake digest covers every output byte except stamps. The owner approved new golden pictures for the `three` swap, but not new bake digests. A replacement encoder, simplifier or baker therefore waits until after Gate A and needs new digests approved.

**Simulation code must give the same bits in every browser.** `Math.sin` over 200,000 inputs gave different digests in V8 and JavaScriptCore on one PC. This confirms the rule behind [`angles.ts`](../../../../packages/core/src/numbers/angles.ts) and [`eases.ts`](../../../../packages/core/src/numbers/eases.ts). A package that uses engine trigonometry may draw or bake. It must not feed a state hash.

## Decision matrix

Sizes are gzip bytes. "Runtime" is what a shipped game downloads. "Build only" never reaches a game. "Lines" counts source files in the repository today.

### Shortlisted candidates

| # | Package | Version | Licence | Runtime | Build only | Replaces or avoids | Unit | Verdict |
| --- | --- | --- | --- | ---: | ---: | --- | --- | --- |
| 1 | `navcat`, bake and paths | 0.5.0 | MIT | 10,998 | 24,081 | Avoids writing a navigation mesh. Replaces 0 lines. | Links in A-28b, agents in M4B.7 | **ADOPT** |
| 1 | `navcat/blocks` crowds | 0.5.0 | MIT | 16,446 | 0 | Avoids writing steering | M4B.7 | **SPIKE FIRST** |
| 2 | `math/ik` | 0.2.0 | MIT | 5,206 | 0 | Avoids writing `fabrikIK` | M4A.1 | **SPIKE FIRST** |
| 2 | `math/noise` | 0.2.0 | MIT | 1,581 for one function | 0 | No noise function exists to replace | First unit that needs noise | **SPIKE FIRST** |
| 2 | `math` core, `geometry`, `shapes`, `time` | 0.2.0 | MIT | 16,526 core | 0 | Would replace part of `core/numbers` | None | **KEEP CUSTOM** |
| 3 | `@pmndrs/upscaler` | 0.6.2 | MIT | 48,078 | 0 | Optional quality step | After A-24c | **SPIKE FIRST** |
| 4 | `@pmndrs/gi` | Not on npm | MIT | Not measured | 0 | Live bounce light | None | **DEFER** |
| 5 | `@pmndrs/raytracer` | 0.3.0 | MIT | 352,874 | 0 | None | None | **DEFER** |
| 5 | `@pmndrs/pathtracer` | 0.3.0 | MIT | 339,694 | 0 | Reference pictures | None | **DEFER** |
| 5 | `@pmndrs/bvh` | 0.1.5 | MIT | 299,398 | 0 | None | None | **DEFER** |
| 6 | `@pmndrs/uikit` | 1.0.78 | MIT text | 583,928 | 0 | None. The shell is Svelte. | None | **DEFER** |
| 6 | `@pmndrs/pointer-events` | 6.6.32 | MIT text | 8,498 | 0 | Events on objects in the world | After A-29 | **DEFER** |
| 7 | `@pmndrs/vanilla` | 1.25.0 | MIT | 29,727 | 0 | None that runs on `WebGPURenderer` | None | **DEFER** |
| 8 | `meshoptimizer` | 1.3.0 | MIT | 0 | 19,195 | [`levels.ts`](../../../../packages/build-3d/src/asset-shape/levels.ts), 135 lines | M4A, after Gate A | **ADOPT** |
| 8 | `@gltf-transform/core`, `extensions`, `functions` | 4.5.1 | MIT | 0 | 20,929 + 31,413 + 55,159 | Part of asset intake, 427 lines, and [`glb/read.ts`](../../../../packages/3d/src/glb/read.ts), 205 lines | M4A, after Gate A | **SPIKE FIRST** |
| 9 | `xatlas-wasm` or `watlas` | 0.2.0 / 1.0.1 | MIT | 0 | 74,082 / 107,516 | Avoids writing UV2 for imported meshes | M4B.2 | **SPIKE FIRST** |
| 10 | `fflate` | 0.8.4 | MIT | 4,671 zip | 3,288 zlib | Avoids writing `packZip`. Later [`deflate.ts`](../../../../packages/build-3d/src/codecs/deflate.ts), 81 lines. | A-31b | **ADOPT** |
| 11 | `three-mesh-bvh` | 0.10.1 | MIT | 15,468 | 0 | Avoids writing fast picking | A-29 | **ADOPT** |
| 11 | `three-bvh-csg` | 0.0.19 | MIT | 19,529 | 0 | None. The owner keeps CSG out of the editor. | None | **DEFER** |
| 12 | `fast-png` | 8.0.0 | MIT | 11,412 | 11,412 | Three PNG files, 347 lines | After Gate A, if at all | **KEEP CUSTOM** |
| 13 | `potpack` | 2.1.0 | ISC | 0 | 360 | [`pack.ts`](../../../../packages/build-3d/src/surfaces/pack.ts), 60 lines | None | **DEFER** |
| 13 | `maxrects-packer` | 3.0.0 | MIT | 0 | 5,051 | The same 60 lines | None | **DEFER** |
| 14 | `flatbush` | 4.10.0 | ISC | 2,972 | 0 | No measured need | None | **DEFER** |
| 15 | `partysocket` | 1.3.0 | MIT | 2,707 | 0 | Reconnecting client for the Cloudflare `SyncPort` | A-20, or Spec B | **SPIKE FIRST** |
| 16 | `@dimforge/rapier2d-deterministic-compat` | 0.21.0 | Apache-2.0 | 1,293,058 | 0 | 2D bodies, which Spec A parks | None | **DEFER** |
| 17 | Blood | 0.0.21 | MIT | 0 | 118 MB archive | A second light baker. The owner chose Rust instead. | None | **DEFER** |

### Found by this audit

| Package | Version | Licence | Runtime | Build only | Replaces or avoids | Unit | Verdict |
| --- | --- | --- | ---: | ---: | --- | --- | --- |
| Rust light baker with `rayon`, `glam`, and `parry3d` or `bvh` | 1.12.0, 0.34.4, 0.31.1 or 0.13.0 | MIT or Apache-2.0 | 0 | Not built | A second light baker beside `light-bake/`, 451 lines | M4B.2 | **SPIKE FIRST**, language chosen by the owner |
| `three` screen effects in TSL | 0.188.0 | MIT | 1,948 to 5,293 each | 0 | Candidates to replace `modern/post`, 426 lines, and `modern/occlusion`, 204 lines | A-24b, A-24c, M4B.2, M4B.6 | **ADOPT** |
| `three` HDR and EXR loaders | 0.188.0 | MIT | 12,915 | 0 | Avoids writing two readers | M4B.2 | **ADOPT** |
| `three` `ClusteredLighting` | 0.188.0 | MIT | 3,752 | 0 | Candidate to replace `modern/lights`, 532 lines | A-24b | **SPIKE FIRST** |
| `three` `unwrapUVs` | 0.188.0 | MIT | 0 | 6,284 | Avoids xatlas | M4B.2 | **SPIKE FIRST** |
| `three` `LightMapper` and `RayTracedRadiosity` | 0.188.0 | MIT | 0 | 11,389 plus `three-mesh-bvh` | The second fallback for the light baker | M4B.2 | **SPIKE FIRST** |
| `three` `SkeletonUtils` retargeting | 0.188.0 | MIT | 1,589 | 0 | Avoids part of `retarget` | M4A.1 | **SPIKE FIRST** |
| `@pixiv/three-vrm-springbone` | 3.7.0 | MIT | 6,993 | 0 | Avoids writing `springBone` | M4A.1 | **SPIKE FIRST** |
| `three.quarks` | 0.18.0 | MIT | 44,820 | 0 | GPU particles | M4B.7 | **DEFER** |
| `three-gpu-pathtracer` | 0.0.31 | MIT | 92,659 | 0 | Reference pictures for a baker | M4B.2, private checks only | **DEFER** |
| `postprocessing` | 6.39.6 | Zlib | Not measured | 0 | None. Its peer range excludes 0.188. | None | **DEFER** |
| `manifold-3d` | 4.0.0 | Apache-2.0 | 0 | 240,130 | CSG in a build | None | **DEFER** |
| `@msgpack/msgpack` | 3.1.3 | ISC | 5,785 | 0 | JSON in saves | None | **KEEP CUSTOM** |
| `canonicalize` | 5.1.0 | Apache-2.0 | 823 | 0 | `canonicalize(kind, value)` of A-15 | None | **KEEP CUSTOM** |
| `rfc6902` | 6.0.0 | MIT | 3,104 | 0 | `AtomicOp` of A-15 | None | **KEEP CUSTOM** |
| `culori` | 4.0.2 | MIT | 5,512 | 0 | [`colour.ts`](../../../../packages/core/src/colour/colour.ts), 23 lines | None | **KEEP CUSTOM** |
| `jpeg-js` | 0.4.4 | BSD-3-Clause | 0 | 8,501 | JPEG decoder, 264 lines | None | **KEEP CUSTOM** |
| `wavefile` | 11.0.0 | MIT | 0 | 11,316 | [`wav.ts`](../../../../packages/build-3d/src/codecs/wav.ts), 82 lines | None | **KEEP CUSTOM** |
| `@tauri-apps/cli` | 2.13.1 | Apache-2.0 OR MIT | 0 | Native tool | Desktop wrapper | X-3 | Already chosen |
| `@capacitor/core` | 9.2.1 | MIT | Not measured | 0 | Mobile wrapper | X-4 | Already chosen |

The gzip figure for each xatlas package adds its JavaScript and its WebAssembly. The `manifold-3d` figure does too. The `three-gpu-pathtracer` figure leaves out `three-mesh-bvh`.

## Corrections to the candidate list

| The list said | What exists |
| --- | --- |
| `@pmndrs/gi` and `@pmndrs/gi-cache` on npm | Both return 404. The repository calls itself "a working prototype, not published to npm yet". Its radiance cache is a subpath, not a package. |
| `@pmndrs/drei-vanilla` | The name is `@pmndrs/vanilla`. Its last release was 2025-09-17. |
| `@pmndrs/math` | The npm name is `math`. The older package of the same authors was `maath`. |
| `xatlas` on npm | 404. The maintained builds are `xatlas-wasm` and `watlas`. |
| Blood v0.0.19 | The latest is v0.0.21, released 2026-12-23. It is the only one of the last three releases with a Windows archive. |
| Blood needs LLVM 18 | The documentation asks for Clang 16 or newer. |
| `codecs/decode.ts` reads PNG | It reads JPEG. `fast-png` cannot replace it. |
| `sharp` is in use | No package uses it. It is a native module, so it cannot run in the browser tools either. |
| Cloudflare `SyncPort` is A-29 | It is A-20. A-29 is meshes, images, rays, gizmos and picking. |
| The export zip is A-31 | `packZip` belongs to A-31b. |

## Package facts

| Package | First release | Latest release | Weekly downloads | `three` range |
| --- | --- | --- | ---: | --- |
| `navcat` | 2025-08-25 | 2026-12-24 UTC | 14,913 | Optional, 0.180 or newer |
| `math` | 2011-06-20, name reused | 2026-12-23 | 14,036 | None |
| `@pmndrs/upscaler` | 2026-07-10 | 2026-12-18 | 2,880 | r186 or newer, from its documentation |
| `@pmndrs/gi` | Repository 2026-11-10 | None | None | `~0.187.0` |
| `@pmndrs/bvh` | 2026-11-15 | 2026-12-18 | 550 | **0.187 only** |
| `@pmndrs/raytracer`, `pathtracer` | 2026-11-20 | 2026-12-15 | 203, 147 | None |
| `@pmndrs/uikit` | 2024-04-10 | 2026-10-27 | 65,475 | 0.162 or newer |
| `@pmndrs/pointer-events` | 2024-07-16 | 2026-10-13 | 181,706 | None |
| `@pmndrs/vanilla` | 2023-03-01 | 2025-09-17 | 6,377 | 0.137 or newer |
| `@gltf-transform/core` | 2018-12-19 | 2026-09-28 | 2,188,985 | None |
| `meshoptimizer` | 2021-08-07 | 2026-09-25 | 31,047,365 | None |
| `xatlas-wasm` | 2026-04-23 | 2026-11-09 | 5,323 | None |
| `watlas` | 2025-06-01 | 2025-07-03 | 294,565 | None |
| `fflate` | 2020-09-20 | 2026-12-07 | 189,192,670 | None |
| `three-mesh-bvh` | 2019-01-05 | 2026-12-09 | 8,080,227 | 0.159 or newer |
| `three-bvh-csg` | 2022-09-05 | 2026-11-24 | 323,505 | 0.179 or newer |
| `fast-png` | 2015-09-26 | 2025-12-18 | 22,125,052 | None |
| `potpack` | 2018-08-23 | 2025-07-14 | 22,232,648 | None |
| `maxrects-packer` | 2017-08-12 | 2026-10-15 | 141,441 | None |
| `flatbush` | 2018-02-27 | 2026-12-12 | 759,888 | None |
| `partysocket` | 2023-01-02 | 2026-06-23 | 4,981,411 | None |
| `@dimforge/rapier2d-deterministic-compat` | 2025-03-06 | 2026-09-25 | 16,983 | None |

**React.** No bundle in this audit contains a React module. Each measured entry was bundled and its module list searched. `partysocket` and `three-gpu-pathtracer` name React as an optional peer, for subpaths that a game does not import. `ecctrl` and `wawa-vfx` were rejected because they require React.

**`three` 0.188.0.** Every name that the `three` packages above import exists in 0.188.0, and the bundles link. This is a static check. **No GPU or browser test ran**, so it does not show that they draw correctly.

## Shortlisted candidates in detail

### 1 · navcat

| Test | Result |
| --- | --- |
| Generate, solo and tiled | Equal hashes in V8 and JavaScriptCore, and on a repeat |
| 500 paths | Equal hashes. 107 ms in V8 and 48 ms in JavaScriptCore. |
| Floor above, by stairs | Complete path. All 12 agents of a crowd climbed. |
| Jump over a 4 m gap | Works with an off-mesh link |
| Two routes of equal length | Same choice in both engines and with the triangles in reverse order |
| Save the mesh as JSON | About 100 KB for the small test level. Paths are equal after a round trip. |
| Save a crowd as JSON | **Fails.** The restored crowd takes a different course. |

The source has no `Math.random`. Its clock reads are only build timings. Mesh generation calls `Math.cos` for the slope limit, so bake on one machine and ship the result. Crowd avoidance also uses `Math.cos` and `Math.sin`. Its hashes were equal in this test, but no standard promises that.

- **Use it for** the baked mesh and for path queries. Several floors work, which today's single walkable sheet does not allow.
- **Do not store a crowd in the game state.** It holds functions, shared references and cycles. Keep position and steering in framework state, or use the crowd only for drawing.
- **Check the flags of each path.** An unreachable goal returns `success: true` with the flag `PARTIAL_PATH`.
- Pin the exact version. The package is pre-1.0 and changed on the day of this audit.

[`worlds/agents`](../../../../packages/worlds/src/agents), 338 lines, and `extensions/paths`, 395 lines, stay. They use integer costs with fixed tie-breaking and feed the state hash.

### 2 · math

`simplex3d` and `worley2d` gave equal hashes in both engines. **Quaternion `setAxisAngle` and `slerp` did not.** The core therefore cannot replace [`core/numbers`](../../../../packages/core/src/numbers) in a simulation. `math/random` falls back to `Math.random` when no seed is given.

`math/ik` has 2D and 3D FABRIK with joint limits. It would save work on `fabrikIK` in M4A.1. Its determinism was not tested, and it imports the quaternion code that differed. The spike must prove equal bits, or keep it to pose drawing outside the hash. [`two-bone.ts`](../../../../packages/3d/src/geometry/two-bone.ts), 64 lines, stays.

### 3 · upscaler

It needs WebGPU and throws at `init()` on WebGL2. It reads `renderer.backend.device` and `backend.get(texture)`, which are internals of `three`. Its authors tested r187, not 0.188. Tree-shaking barely helps, because one function still costs 44,632 bytes. It reads a clock for exposure, so it belongs to drawing only.

Compare it with `TAAUNode` and `FSR1Node` from `three`. Those two and `TRAANode` cost 5,293 bytes together. Adopt it only if it is visibly better on a real phone. WebGL2 keeps the `three` nodes in every case.

### 4 and 5 · gi, raytracer, pathtracer and bvh

- `@pmndrs/gi` is unpublished, WebGPU only, and pinned to `three` 0.187.
- `@pmndrs/bvh` excludes 0.188 by its peer range. It reads internals of the `three` backend, and its GPU builders need `subgroups`.
- The ray tracer and path tracer are about five weeks old. They import no engine and run on WebGPU only. The gzip size includes the WebAssembly and the shader text.

Look again when `gi` has a release that accepts the pinned `three`.

### 6 · uikit and pointer-events

`uikit` builds its panel and text materials with `onBeforeCompile` and `ShaderMaterial`. It imports neither `three/tsl` nor `three/webgpu`. The panels will not draw on `WebGPURenderer`. That is inferred from the source, because nothing was rendered. The package costs more than all of `three/webgpu`, and the shell already draws screens in Svelte.

`pointer-events` does not depend on the renderer. Defer it until a public example needs events on objects in the world.

The npm licence field of both says `SEE LICENSE IN LICENSE`. Both files hold the MIT text.

### 7 · vanilla

Most effects in `@pmndrs/vanilla` are GLSL for the classic renderer. This includes accumulated shadows, caustics, clouds, grid, outlines, portals, sparkles, splats and the special materials. It also fails to load in Node, because it imports an `https:` address. The parts without GLSL, such as `Billboard` and `CameraShake`, are small and overlap the rigs of A-26.

### 8 · gltf-transform and meshoptimizer

| Test | Result |
| --- | --- |
| Read the 22 tracked `.glb` files | gltf-transform read 16. Both readers read 14, with equal triangle counts. |
| Refusals | The framework refuses `empty.glb` and `extension.glb` on purpose. gltf-transform accepts both. |
| Simplify 10,406 triangles to 2,600 | Framework 402 ms for 2,600. `meshoptimizer` 39 ms for 2,601. |
| Simplifier in both engines | Equal hash for a second mesh, 12,800 to 1,000 triangles |
| Write twice | Equal bytes |

- **Adopt the simplifier after Gate A.** Compare silhouettes, material seams and skin weights in pictures first. Only triangle counts were compared here. [`render.ts`](../../../../packages/build-3d/src/asset-shape/render.ts), the impostor baker, stays.
- **Spike gltf-transform.** Its value is Draco, KTX2 and other extensions in imported files. Keep the framework's stricter checks after it. `glb/read.ts` stays in games, because it is small and already refuses bad files.
- The [architecture test](../../../../packages/build-3d/tests/architecture.test.ts) of `build-3d` allows only `3d`, `art`, `core` and `zod`. The adopting unit must change that list.

### 9 · xatlas

[`gutter.ts`](../../../../packages/build-3d/src/pictures/gutter.ts), 80 lines, is not an unwrapper, and xatlas does not replace it. The kits already make their own lightmap UVs. Only imported meshes need new ones.

| Unwrapper | Input | Charts | Time | Both engines |
| --- | --- | ---: | ---: | --- |
| `three` `unwrapUVs` | Knot, 12,800 triangles | 293, of which 79 are one triangle | 0.3 s | Equal |
| `xatlas-wasm` | A mesh of about 13,500 triangles | 34 | 8.5 to 9.0 s | Equal |

The meshes differ and the PC was busy, so this is not a ranking. Fewer charts mean fewer seams. The spike should bake one imported model with both and compare seams and wasted texels. Upstream xatlas last changed in June 2024.

### 10 · fflate

- **Export zip.** `zipSync` costs 4,671 bytes, runs without Node and accepts the `FolderFiles` data of `packZip`. Always pass a fixed `mtime`. Otherwise the archive holds the current time and its bytes change.
- **Saves and replays.** A sample fell from 48,509 to 4,139 bytes. Add this only when storage or sharing needs it. Compress outside the hashed data.
- **Bakes.** On 2.1 MB, the framework wrote 76,886 bytes and `fflate` level 9 wrote 16,251. This is worthwhile after Gate A. It changes every bake digest that holds a PNG.

`fflate` is plain JavaScript, so its version fixes its output. `node:zlib` has no such promise.

### 11 · three-mesh-bvh and three-bvh-csg

300 rays took 16.1 ms with the tree and 1,335 ms without it in V8. The distances were equal. Building the tree took 27 to 41 ms. Use it for picking and editor rays. Rapier keeps every ray that the simulation reads.

Do not use it in the light baker before Gate A. [`occlusion.ts`](../../../../packages/build-3d/src/light/occlusion.ts), 223 lines, has its own tree in 64-bit numbers with fixed tie-breaking. Another tree could change baked light.

### 12 · fast-png

It decoded all 36 compared pictures to the same bytes as the framework. Its encoder wrote 35,552 bytes for a picture where `build-3d` wrote 63,509. **No other encoder gives today's bytes**, so a swap moves digests. `upng-js` last changed in 2017.

PNG code lives in [`bake/read.ts`](../../../../packages/3d/src/bake/read.ts), [`art/lib/png.ts`](../../../../packages/art/src/lib/png.ts) and [`pictures/png.ts`](../../../../packages/build-3d/src/pictures/png.ts), 347 lines together. **Keep them apart**, as sections 1.5 and 8.2 of Spec A decide. `art` depends on no other package of this repository. Its reader and the one in `3d` both import `node:zlib`, so neither can move to `core`, which runs in a browser. The bytes of the writer in `build-3d` are part of the bake digests.

### 13 · potpack and maxrects-packer

Both gave equal results in both engines. For the sample, `potpack` made 488 × 509 and `maxrects-packer` 494 × 504. The current packer is 60 lines of shelves, and its layout is part of the bake digest. `three` already contains `potpack` for its own unwrapper.

### 14 · flatbush

Its results matched a brute-force search, with equal bytes in both engines. **Results come back unsorted**, so a simulation must sort them. It also cannot move an item without a rebuild. No profile shows a need.

### 15 · partysocket

It reconnects and holds messages while offline. By default it holds an unlimited number and retries forever. The Cloudflare log expects each waiting transaction to be rebased first, so blind resending is wrong. Set `maxEnqueuedMessages: 0` and let `SyncPort` own the queue. The spike must show that this leaves enough value over a plain `WebSocket`. Only the source was read.

The online game transport uses Colyseus and turns reconnection off. It stays.

### 16 · rapier2d

300 steps of 200 boxes gave equal hashes in both engines. A restored snapshot continued with equal results. It works, but one copy costs 1.3 MB and a snapshot of 200 boxes is 292 KB. Spec A parks 2D rigid bodies. If they return, make them an optional extension. The GitHub repository `rapier.js` is marked archived, and the reason was not found. The 3D package in use comes from the same repository, so check this before the next upgrade.

### 17 · Blood, and the Rust baker chosen instead

**The owner chose Rust on 2026-12-23, after this audit tested Blood.** Blood is a compiled language with an MIT licence. Its present state is the reason for the change.

| Question about Blood 0.0.21 | Answer | Evidence |
| --- | --- | --- |
| Windows | **Runs. Cannot compile here yet.** Experimental in 0.x. | The archive matched its published checksum. `blood check` and one sample test on its interpreter passed. `blood build` stopped because `clang.exe` is missing. |
| Linux | x86-64 and arm64, glibc 2.27 or newer | Documentation |
| macOS | Apple Silicon, macOS 15 or newer. No Intel. | Documentation |
| Tools needed | Clang 16 or newer. On Windows also `lld-link`, Visual Studio C++ tools and a Windows SDK. | Documentation and the build error |
| Processor | AVX2 on x86-64 | Documentation |
| Threads | Thread pool, work stealing and four-lane vectors in the standard library | Documentation |
| WASI | Works, but on one thread. Judged too slow for this job. | Documentation, not measured |
| glTF | No package found | Repository listing |
| Stability | "Early pre-alpha", with no backward compatibility before 1.0. The repository is 11 days old with 1,538 open issues. | Repository |
| Safety | The ownership checker "still accepts some unsafe programs" | Documentation |

**Rust crates.** Rust has a stable compiler, 1.100.1 on 2026-12-23, and does not need Clang. On Windows its usual target still needs the Visual Studio C++ linker. These facts come from crates.io and the Rust release list. Nothing was compiled, because this PC has no Rust.

| Crate | Version | Licence | First release | Latest release | Use |
| --- | --- | --- | --- | --- | --- |
| `rayon` | 1.12.0 | MIT OR Apache-2.0 | 2015-12-10 | 2026-04-14 | Threads |
| `glam` | 0.34.4 | MIT OR Apache-2.0 | 2019-05-22 | 2026-12-21 | Vectors |
| `parry3d` | 0.31.1 | Apache-2.0 | 2021-01-24 | 2026-09-18 | Ray tree, first choice |
| `bvh` | 0.13.0 | MIT | 2016-09-22 | 2026-10-12 | Ray tree, second choice |

- **Use one ray tree.** Try `parry3d` first. Its feature `enhanced-determinism` selects portable maths and scalar vectors. `bvh` has no such feature, and it uses `nalgebra` instead of `glam`.
- **Turn on the `libm` feature of `glam`.** The Rust documentation says that the precision of functions like `sin` varies by platform and version. Give the program's own code the same rule.
- **Never add floats with a parallel `sum` or `reduce`.** The grouping can change between runs. Let each texel or probe own its samples, and collect the results by index.
- Pin the compiler in `rust-toolchain.toml` and commit `Cargo.lock`.

**What it bakes.** Deterministic lightmaps, and light probes in a 3D volume, from many light bounces.

**Boundary.** `build-3d` owns the file format. It is a Node package. Only its `/kinds` entry, and from M4A.1 the parts that make characters, stay free of Node. The command that starts the native program lives in `packages/tools`. That keeps the handling of outside programs and processes out of `build-3d`.

1. `build-3d` reads the glTF file, adds UV2 and writes `scene.json` with one flat binary file of positions, normals, UV2, colours, emission, lights and the probe grid.
2. `packages/tools` runs the Rust program. It reads both files, and writes 32-bit float lightmap and probe values with `report.json`.
3. `build-3d` checks the sizes, converts to the present formats and packs the atlas.
4. Nothing else learns that the program exists. No part of it enters a shipped game, an export or `pnpm install`. Shipped games stay 100% TypeScript and Three.js.

**Pass only if all of these hold.**

- One thread and many threads give equal bytes. Seed each texel and probe by its index and add its samples in a fixed order.
- Windows, Linux and macOS give equal bytes. If not, bake on one named platform and commit the result.
- The picture is clearly better than the present baker, or the bake is at least five times faster with equal quality.
- The program builds in CI from the pinned compiler and lock file.

**Fallback, in order.**

1. The present TypeScript baker, [`light-bake/`](../../../../packages/build-3d/src/light-bake) at 451 lines. It already traces two bounces with a fixed seed. More bounces and real surface colours are changes to it, not a new program.
2. `RayTracedRadiosity` and `LightMapper` from `three`. They need a WebGPU device. The radiosity baker ignores texture maps, skinned meshes and instanced meshes. GPU results are not expected to match between machines, so they cannot feed a bit-exact digest.

A project without the Rust program must always bake with step 1. The approved bakes stay on step 1 through Gate A.

## Other areas searched

All 16 folders in `packages/` and Spec A were searched.

| Area | Finding | Verdict |
| --- | --- | --- |
| Sound files | `wavefile` last changed in 2020 and `node-wav` in 2016. The framework reads WAV in 82 lines. | **KEEP CUSTOM** |
| JPEG | `jpeg-js` reads progressive files, which the framework refuses with a clear message. On two baseline files the two decoders differed by at most 3 levels. `jpeg-js` last changed in 2022. | **KEEP CUSTOM** |
| Loudness | [`measure.ts`](../../../../packages/build-3d/src/sounds/measure.ts), 83 lines, follows BS.1770. `loudness-worklet` measures live sound, which no unit needs. | **KEEP CUSTOM** |
| Adaptive and spatial sound | `howler` and `tone` overlap the shell and the buses of A-27c and A-27d. `superdough` is AGPL. The browser's `PannerNode` covers sound round the head in M4B.7. | **KEEP CUSTOM** |
| Colour | `culori` and the framework agree within 0.00000004 on 5,832 colours. The gain is nothing, for 5,512 bytes. | **KEEP CUSTOM** |
| Pixel art | `art` already holds the MIT part of `unfake.js` in 1,088 lines. Its cube root uses fixed steps to match across engines. The npm package `unfake` was not confirmed as the same project. | **KEEP CUSTOM** |
| Canonical JSON | A-15 also removes defaults and normalises Unicode by content kind. A general package cannot know the kinds. | **KEEP CUSTOM** |
| Patches | JSON Patch addresses list items by position. `AtomicOp` addresses them by stable ID, so two edits can merge. | **KEEP CUSTOM** |
| JSON Schema | `zod` 4 writes JSON Schema already. `ajv` adds 35,359 bytes. | **KEEP CUSTOM** |
| MessagePack and CBOR | After gzip, MessagePack saved 145 bytes of 4,139. Saves lose their readable form. | **KEEP CUSTOM** |
| Tiled and LDtk | The parsers found have one release, or none since 2021. No unit imports these formats. | **DEFER** |
| Autotiling and curves | A-25h defines the 16 and 47 tile rules, and moves one curve function without change. `bezier-js` costs 8,222 bytes. | **KEEP CUSTOM** |
| Spring bones | `three-vrm-springbone` links with 0.188. Its determinism and its fit with the framework's rigs are open. | **SPIKE FIRST** |
| Cloth and garments | [`secondary.ts`](../../../../packages/characters-3d/src/cloth/secondary.ts) and [`drape.ts`](../../../../packages/characters-3d/src/garment-drape/drape.ts), 325 lines, are kept by section 1.3. | **KEEP CUSTOM** |
| Decals, SDF and procedural meshes | No package fits better than the kits. `three` contains a decal geometry. | **KEEP CUSTOM** |
| Splats | `@sparkjsdev/spark` 2.4.0 is MIT and large scenes may need it. The spike proved the framework's own splats in TSL. Its size and its WebGPU support were not checked. | **DEFER** |
| Gamepad and haptics | The browser functions are small, and the framework adds remapping and recording. `gamepad-helper` last changed in 2023. | **KEEP CUSTOM** |
| File watching | Node's own watcher is enough until a platform fails. `chokidar` 6.0.1 costs 17,813 bytes in the tool. | **DEFER** |
| Desktop and mobile | Spec A already names Tauri v2 for X-3 and Capacitor for X-4. Electron ships its own browser. | No change |

## Changes for Spec A

| Unit | Change |
| --- | --- |
| A-24b, A-24c | Start each pass from the `three` node where one exists. Keep the custom pass when the node cannot match the approved look. The owner reviews the new golden pictures. |
| A-28b | Let the build step also write an optional navigation mesh, in a separate file. Existing digests stay equal. |
| A-29 | Name `three-mesh-bvh` for picking. State that simulation rays stay in Rapier. |
| A-31b | Name `fflate` behind `packZip`, with a fixed `mtime`. Test that two exports give equal bytes. |
| A-20 | Add the `partysocket` spike to the client work. |
| M4A.0 or the next unit after Gate A | Change bake encoding once: `fflate`, `meshoptimizer` and any PNG change together. One owner approval then covers all new digests. |
| M4A.1 | Try `math/ik`, `three-vrm-springbone` and `SkeletonUtils` before writing the solvers. |
| M4B.2 | Run the unwrapper comparison first, then the Rust baker spike. Use the HDR and EXR loaders of `three`. |
| M4B.6 | Start motion blur and depth of field from the `three` nodes. |
| M4B.7 | Use `navcat` for paths. Decide on crowds after its spike. |

Each adopted package needs its own approval, an exact version and an entry in the third-party notices.

## Method

- **Sizes.** Rolldown 1.3.4, minified, then gzip level 9, with `three` left out. This is the method of the [renderer spike](../three-renderer-spike/README.md). WebAssembly files were compressed separately. A size for part of a package uses named imports.
- **Engines.** Node 24.19 for V8 and Bun 1.5 for JavaScriptCore, both on one Windows PC. An equal hash there supports determinism. It does not prove it on another processor or in Safari.
- **Times.** The PC was busy, so treat them as rough. Only the large ratios matter.
- **Registry facts.** npm, crates.io and GitHub, read once. Release dates are UTC.

## What this does not prove

- Nothing was drawn. Every statement about `WebGPURenderer` comes from source, documentation or a successful link.
- Blood compiled nothing. Its speed, its float results and its Linux and macOS builds are untested.
- No Rust was compiled. The speed, the equal bytes and the build on each platform are for the spike to prove.
- No candidate ran inside the framework. The line counts show what a unit could remove, not what a finished change removed.
- No phone, Safari, Linux or macOS device was used.
- The sizes of the `three` add-ons leave out the parts of `three` that they pull in.
- The full Bun suite and the browser specs were not run.
