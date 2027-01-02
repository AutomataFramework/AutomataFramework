# M4B.7l · Compute tracing at Ultra

**Keep the baked lighting path.** [Decision D14 and §12.9](../specs/2026-12-27-m4b-tier3-atmosphere-reflections-world-systems-design.md) make this a report only. No runtime tracing pass, shader variant or `PassSettings` field ships. The figures below are capacity estimates. The Mac M1 Phase 8 Gate captures Apple M1 measurements at Ultra for the shipping gallery, including Station 8. It cannot supply a tracing time without a separate prototype.

## What a WebGPU experiment would cost

The repository pins `three` 0.188.0. Its [WebGPURenderer](https://threejs.org/docs/pages/WebGPURenderer.html) can select either backend. An experiment would require the actual WebGPU backend and Ultra. The existing [particle dispatch](../../../packages/3d/src/particles/nodes.ts) shows where compute work and its resources enter a frame. Browser WGSL would need explicit intersection code. The renderer supplies no portable hardware ray queries.

Build a bounding volume hierarchy (BVH) per rigid mesh during the bake. Store bounds and child offsets in flat, aligned storage buffers, with a separate triangle array. Refit a top-level tree for moving instances. A fractured gate needs new leaves, and a skinned mesh needs fresh bounds and vertices. Gaussian splats need a separate intersection model or a documented proxy. Stale geometry would shadow the open door. Bound traversal depth and node visits, count overflow and fall back to the baked sample. Divergent rays and deep per-invocation stacks can dominate even when the tree fits.

The [WebGPU limits](https://www.w3.org/TR/webgpu/#limits) default to eight storage buffers per shader stage, 128 MiB per binding and 256 MiB per buffer. Check device limits before allocation. A binary tree with 100,000 one-triangle leaves, 199,999 nodes at 32 bytes and three padded positions per triangle at 48 bytes totals 11,199,968 bytes before instances, attributes or rebuild scratch space.

At the [1,600 × 900 gallery size](m4b-3-meshlets.md), half width and height give 360,000 samples per frame. One ray per sample at 60 Hz means 21.6 million rays per second before visibility retests. Two 16-byte reservoir buffers, two 8-byte radiance textures and two 4-byte moment textures add 20,160,000 bytes. Together with the example BVH that is 31,359,968 bytes before filter scratch, motion and depth. This would exceed the [219,552,684-byte Ultra ceiling](m4b-7-budget.md) at the existing peak.

For spatiotemporal denoising, reproject the previous sample with motion, reject depth, normal and owner mismatches, clamp outliers using luminance moments, then filter across compatible neighbours. Reset on camera cuts, size changes and broken geometry. Reuse without rejection trails the walker and bleeds through walls. Separate tracing, history and filtering dispatches would compete with the three existing compute groups. A 60 Hz frame lasts 16.67 ms. The budget's 135.120 ms GPU node sum includes overlapping intervals and gives no evidence of spare frame time. Measure elapsed frame time, CPU refit, GPU intervals, resident bytes and rejection rates separately.

WebGL2 lacks the compute and storage-buffer path. Emulating traversal through fragment passes would add texture traffic and intermediate targets. On mobile, even a capable adapter must sustain bandwidth, memory and thermal load. There is no device evidence to justify either fallback.

## What carries over from Solari

The published [Solari design](https://bevy.org/news/bevy-0-17/#bevy-solari-raytraced-lighting-experimental) uses [bevy_solari](https://docs.rs/bevy_solari/). The comparison requested under `bevy_solarik` refers here to that implementation. ReSTIR DI resamples weighted light candidates from the current pixel, previous frames and neighbours. Recheck visibility for the selected light. ReSTIR GI reuses indirect paths, which also requires checking whether the new surface can connect to the sampled bounce. A world-space radiance cache amortizes indirect queries across views. Its diffuse irradiance estimates need invalidation after light or geometry changes.

| Existing path | What it covers | What remains |
| --- | --- | --- |
| Baked lightmaps | Static diffuse bounce with predictable texture reads | A door opening cannot relight the bake. |
| [M4B.2c reflection probes](../../../packages/3d/src/reflections/probes/) | Local specular environments with box bounds and roughness mips | They contain no live diffuse visibility. |
| [M4B.2e global light](../../../packages/3d/src/global-light/) | Baked harmonic probes light moving surfaces. Screen-space bounce uses depth, normals, albedo and denoising. | Baked coefficients cannot track every moving light. Screen samples lose off-camera contributors. |

For post-M4B Step 3b, test a bounded set of dirty probes near the gate. Compare updates against the baked and screen paths at the same camera, sun, seed and exposure. Measure leakage on the dark side, recovery after fracture and stability during a turn. Keep the baked value for missing or stale cells. Defer full dynamic BVH rebuilds, per-pixel DI/GI reservoirs and replacement of the lightmap path until a separate Ultra trial demonstrates better pictures within the same ceilings.
