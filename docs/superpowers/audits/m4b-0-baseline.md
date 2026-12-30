# M4B.0a Modern baseline

The authored mesh in the day walkthrough already exceeds the [M4B §1.4 limits](../specs/2026-12-27-m4b-tier3-atmosphere-reflections-world-systems-design.md#14-phases-budget-notes-and-gate-units) at Low, Medium and High.
The extra work includes a separate card layer and, above Low, its own bloom chain.
K23 freezes each affected tier at the observed counts. The owner decides any new caps at the stop.

Measured on 2026-12-30 at `b91cbaa19d10ac6c65a96b4b4596f74a758b2d3d` on an Apple M1 Mac running macOS 27.0.1.
**These are Mac measurements at CSS viewport sizes. Physical reference phone and tablet times and owner approval of all seven drafts remain owed at the stop under D1.**

## Pass counts and K23

Triples give passes / smaller passes / compute groups per frame. All 60 retained frames at each viewport had the same counts for their tier.

| Tier | §1.4 cap | Measured and frozen | Shadow steps | All trace steps | Draw calls | Cap status |
| --- | --- | --- | ---: | ---: | ---: | --- |
| Low | 3 / 0 / 0 | 5 / 0 / 0 | 1 | 6 | 63 | 2 passes over |
| Medium | 6 / 8 / 2 | 8 / 14 / 1 | 2 | 25 | 106 | 2 passes and 6 smaller passes over |
| High | 10 / 12 / 6 | 9 / 20 / 3 | 9 | 41 | 236 | 8 smaller passes over |
| Ultra | Set by note | 9 / 28 / 3 | 10 | 50 | 271 | At draft ceiling |

Ultra has no fixed §1.4 triple. The older `modernTiers.ultra` gives 16 passes, 24 smaller passes and unlimited compute. The walkthrough exceeds that smaller-pass figure by 4. The drafts use the measured triple for Ultra.

[The cap test](../../../tests/pass-caps.test.ts) builds each preset with a WebGPU render owner substitute. It counts the work in the graph with mesh cards active, no sorted splats, no fade and no photo. It uses the same categories as the walkthrough.

- Count each scene pass once across all attachments. A clear scene and a water quad are separate steps. Count each other full output, including the colour copy, the card draw and its composite. Count shadow cascades and the six faces of the local lamp separately.
- Follow Step 23 RST-48 for bloom and occlusion blur. Both bloom chains, both blur directions, the cluster grid and the exposure meter count as smaller passes. Ambient occlusion itself counts as a pass. The grid and meter are actual output draws.
- Count one compute group per node submitting compute. Clustering contributes one. Histogram count and resolve run in two different bloom nodes on High and Ultra. The older Phase 1 planning list folds them into bloom. Counting the actual submissions exposes their cost.
- The three counts plus shadow steps reconcile to the sum of `NodeTrace.passes`. The shell's final canvas copy and the card colour clear sit outside that trace. The test does not use the shorter planning list as a substitute for the graph.

Plain and Automata each build 3 / 0 / 0 at every tier. Vintage builds 4 / 0 / 0 at Low and Medium and 6 / 0 / 0 at High and Ultra. Vintage also exceeds the original Low cap by one. Cool, Dramatic, Modern, Natural, Noir, Vivid and Warm all build the Modern counts above. These are graph counts. Only Modern was timed.

## Capture method

1. Build the gallery with `buildModern` from `scripts/preview.ts` and route `http://localhost/modern/` to that output as in the gallery journey. Use headless Chromium 159.0.8154.6 with the native Metal adapter, `--enable-unsafe-webgpu` and `--enable-webgpu-developer-features`. Use same-origin opener isolation, require-corp embedder isolation, touch enabled and a device scale factor of 1.
2. Open a fresh page per viewport and tier. Start play, call `stage.looks.setQuality(tier)` and hold that selection against the shell's three-level quality updates. Verify `stage.views.pipelines.quality()` on each sampled frame. The HUD's three-level selector cannot identify Ultra. Leave the figure as a mesh and the mood at Day.
3. Use Walk three times to visit Bay, Hall, Pool and Box in order. Wait for at least 22 consecutive settled draws per station, with progress 1 in Hall and 0 elsewhere. Retain the last 15 at each stop. Each of the 20 walks contributes 60 samples. No page, HTTP, console or shader validation errors occurred in the measurement run.
4. After each `stage.draw`, call `stage.views.owner.renderer.backend.resolveTimestamps()`. Hold the next animation callback until `timestampQueryPool.pendingResolve` settles and the timer callbacks have updated the rows. Read `stage.trace3D()`, `stage.gpuBytes3D()` and the owner's target dimensions. All 1,200 retained frames had forward draws and finite CPU and GPU times for every node. No node was skipped.

The tables report a single capture run. Scheduling, timer overhead and other work on the Mac can affect the readings. A separate setup probe overlapped the start of the run. Use the same capture protocol at each gate. Node GPU intervals can overlap, so their sum cannot establish elapsed frame time, FPS or compliance with the separate 11 ms GPU frame target.

## Observed capabilities

The `RenderType<'gpu'>` record from `stage.views.owner.gpu` was identical on all pages. The feature set is sorted for display.

```json
{
  "api": "webgpu",
  "name": "apple metal-3 Apple M1",
  "limits": {
    "maxTextureSize": 8192,
    "maxColourTargets": 8,
    "storageBuffers": 8
  },
  "features": [
    "bgra8unorm-storage",
    "clip-distances",
    "core-features-and-limits",
    "depth-clip-control",
    "depth32float-stencil8",
    "dual-source-blending",
    "float32-blendable",
    "float32-filterable",
    "indirect-first-instance",
    "rg11b10ufloat-renderable",
    "shader-f16",
    "subgroups",
    "texture-compression-astc",
    "texture-compression-astc-sliced-3d",
    "texture-compression-bc",
    "texture-compression-bc-sliced-3d",
    "texture-compression-etc2",
    "texture-formats-tier1",
    "texture-formats-tier2",
    "timestamp-query"
  ]
}
```

The record contains no dedicated texture-unit count or less-motion flag. The current physical look fits WebGL2 to Low and preserves sizing. [The fit test](../../../tests/pass-fit.test.ts) checks that fallback, unchanged Plain and Vintage settings, and trace coverage under all three lights. No new §4.3 settings have shipped.

## Walkthrough measurements

Each timing is the median of 60 per-frame sums of node milliseconds, followed by the observed range. GPU bytes are the stage's tracked resources. Draw calls are the sum of node draws. Both stayed constant within each row. The shell reserves space for controls, so the render target is shorter than the viewport.

| Tier | Viewport | Target | CPU ms (range) | GPU ms (range) | GPU bytes | Draw calls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 390×844 | 390×696 | 1.335 (1.11–2.01) | 3.192 (1.95–13.12) | 38139912 | 63 |
| Low | 844×390 | 844×274 | 2.092 (1.86–3.76) | 2.815 (2.45–3.41) | 37336232 | 63 |
| Low | 768×1024 | 768×908 | 2.152 (1.86–3.58) | 6.894 (6.19–7.29) | 46657992 | 63 |
| Low | 1024×768 | 1024×652 | 1.655 (1.17–2.62) | 6.671 (5.76–7.22) | 46064072 | 63 |
| Low | 1280×720 | 1280×604 | 2.005 (1.33–3.00) | 8.032 (6.70–14.93) | 48173512 | 63 |
| Medium | 390×844 | 390×696 | 2.605 (2.34–3.32) | 14.504 (7.82–27.96) | 58120520 | 106 |
| Medium | 844×390 | 844×274 | 3.092 (2.00–3.62) | 15.147 (13.57–41.90) | 54965672 | 106 |
| Medium | 768×1024 | 768×908 | 2.993 (2.62–3.64) | 39.966 (34.99–41.73) | 91552040 | 106 |
| Medium | 1024×768 | 1024×652 | 3.020 (2.21–3.53) | 39.002 (32.71–44.47) | 89221416 | 106 |
| Medium | 1280×720 | 1280×604 | 3.067 (2.62–3.46) | 45.215 (32.56–51.98) | 97501480 | 106 |
| High | 390×844 | 390×696 | 5.000 (4.53–6.04) | 24.756 (16.98–67.42) | 121740812 | 236 |
| High | 844×390 | 844×274 | 4.955 (4.67–5.53) | 33.368 (31.28–38.45) | 118098796 | 236 |
| High | 768×1024 | 768×908 | 4.873 (4.64–5.73) | 82.443 (67.73–94.03) | 160336940 | 236 |
| High | 1024×768 | 1024×652 | 4.873 (4.53–5.69) | 70.190 (46.46–117.22) | 157646380 | 236 |
| High | 1280×720 | 1280×604 | 4.880 (4.52–5.48) | 85.929 (68.29–105.98) | 167205420 | 236 |
| Ultra | 390×844 | 390×696 | 8.428 (7.98–9.30) | 79.856 (53.52–129.60) | 162028236 | 271 |
| Ultra | 844×390 | 844×274 | 8.820 (8.29–9.73) | 74.036 (51.36–86.00) | 157420396 | 271 |
| Ultra | 768×1024 | 768×908 | 8.460 (7.91–9.13) | 122.371 (117.15–134.22) | 210862380 | 271 |
| Ultra | 1024×768 | 1024×652 | 8.510 (8.02–9.59) | 121.531 (109.04–148.19) | 207457836 | 271 |
| Ultra | 1280×720 | 1280×604 | 8.423 (7.94–9.71) | 135.120 (127.98–142.23) | 219552684 | 271 |

## Node timings

Each viewport cell gives median CPU / GPU milliseconds for that node over the same 60 frames. Steps and draws are per frame and identical across viewports. Median node times need not add up to the median frame sum.

### Low

| Node | Steps | Draws | 390×844 | 844×390 | 768×1024 | 1024×768 | 1280×720 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `shadow-cascade-1` | 1 | 27 | 0.567 / 0.154 | 0.853 / 0.142 | 0.882 / 0.142 | 0.670 / 0.160 | 0.830 / 0.139 |
| `forward` | 2 | 29 | 0.505 / 1.138 | 0.843 / 1.045 | 0.835 / 2.364 | 0.685 / 2.284 | 0.815 / 2.679 |
| `present` | 1 | 1 | 0.050 / 0.967 | 0.065 / 0.882 | 0.065 / 2.257 | 0.060 / 2.131 | 0.060 / 2.578 |
| `late-cards` | 2 | 6 | 0.195 / 0.965 | 0.325 / 0.732 | 0.320 / 2.111 | 0.262 / 2.157 | 0.310 / 2.596 |

### Medium

| Node | Steps | Draws | 390×844 | 844×390 | 768×1024 | 1024×768 | 1280×720 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `light-clusters` | 2 | 1 | 0.428 / 0.307 | 0.465 / 0.114 | 0.440 / 0.113 | 0.455 / 0.114 | 0.465 / 0.137 |
| `shadow-cascade-1` | 1 | 27 | 0.365 / 0.183 | 0.460 / 0.171 | 0.455 / 0.170 | 0.447 / 0.171 | 0.460 / 0.176 |
| `shadow-cascade-2` | 1 | 27 | 0.285 / 0.148 | 0.375 / 0.095 | 0.383 / 0.102 | 0.375 / 0.096 | 0.380 / 0.111 |
| `forward` | 1 | 28 | 0.695 / 1.222 | 0.828 / 1.142 | 0.820 / 2.630 | 0.815 / 2.602 | 0.825 / 2.876 |
| `colour-copy` | 1 | 1 | 0.055 / 0.997 | 0.040 / 1.028 | 0.035 / 2.588 | 0.035 / 2.517 | 0.040 / 2.810 |
| `clear-and-water` | 2 | 1 | 0.080 / 1.073 | 0.075 / 1.113 | 0.070 / 2.801 | 0.070 / 2.723 | 0.080 / 3.113 |
| `temporal-aa` | 1 | 1 | 0.040 / 1.125 | 0.045 / 1.179 | 0.045 / 3.080 | 0.045 / 2.951 | 0.045 / 3.425 |
| `exposure` | 1 | 1 | 0.025 / 1.133 | 0.035 / 1.173 | 0.035 / 3.134 | 0.030 / 2.987 | 0.032 / 3.420 |
| `bloom-down-1` | 1 | 1 | 0.025 / 1.090 | 0.032 / 1.143 | 0.035 / 3.110 | 0.030 / 2.961 | 0.035 / 3.468 |
| `bloom-down-2` | 1 | 1 | 0.025 / 1.086 | 0.030 / 1.132 | 0.030 / 3.115 | 0.030 / 2.984 | 0.030 / 3.459 |
| `bloom-down-3` | 1 | 1 | 0.025 / 0.996 | 0.030 / 1.094 | 0.030 / 3.089 | 0.030 / 2.933 | 0.030 / 3.424 |
| `bloom-up-3` | 1 | 1 | 0.020 / 0.951 | 0.030 / 1.076 | 0.030 / 3.059 | 0.030 / 2.912 | 0.030 / 3.395 |
| `bloom-up-2` | 1 | 1 | 0.025 / 0.929 | 0.030 / 1.032 | 0.030 / 3.028 | 0.030 / 2.868 | 0.030 / 3.347 |
| `bloom-up-1` | 1 | 1 | 0.020 / 0.942 | 0.030 / 1.028 | 0.030 / 3.042 | 0.030 / 2.904 | 0.030 / 3.398 |
| `composite` | 1 | 1 | 0.035 / 0.962 | 0.040 / 1.074 | 0.040 / 3.232 | 0.040 / 3.089 | 0.040 / 3.631 |
| `late-cards` | 8 | 12 | 0.382 / 1.321 | 0.487 / 1.223 | 0.495 / 3.623 | 0.500 / 3.630 | 0.508 / 4.087 |

### High

| Node | Steps | Draws | 390×844 | 844×390 | 768×1024 | 1024×768 | 1280×720 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `light-clusters` | 2 | 1 | 0.385 / 0.118 | 0.373 / 0.113 | 0.375 / 0.112 | 0.375 / 0.111 | 0.395 / 0.110 |
| `shadow-cascade-1` | 1 | 27 | 0.425 / 0.378 | 0.450 / 0.546 | 0.445 / 0.506 | 0.433 / 0.446 | 0.445 / 0.514 |
| `shadow-cascade-2` | 1 | 27 | 0.370 / 0.258 | 0.390 / 0.293 | 0.365 / 0.258 | 0.367 / 0.178 | 0.370 / 0.283 |
| `shadow-cascade-3` | 1 | 27 | 0.395 / 0.860 | 0.390 / 0.125 | 0.370 / 0.122 | 0.375 / 0.110 | 0.377 / 0.126 |
| `shadow-local-1` | 6 | 96 | 1.550 / 1.371 | 1.625 / 1.412 | 1.590 / 1.399 | 1.560 / 1.392 | 1.600 / 1.377 |
| `forward` | 1 | 28 | 0.790 / 1.020 | 0.810 / 1.410 | 0.795 / 3.085 | 0.780 / 2.633 | 0.800 / 3.085 |
| `ambient-occlusion` | 1 | 1 | 0.050 / 1.181 | 0.035 / 1.690 | 0.038 / 4.134 | 0.040 / 3.499 | 0.040 / 4.211 |
| `blur-x` | 1 | 1 | 0.025 / 1.200 | 0.025 / 1.736 | 0.025 / 4.238 | 0.025 / 3.566 | 0.025 / 4.326 |
| `blur-y` | 1 | 1 | 0.020 / 1.233 | 0.025 / 1.774 | 0.025 / 4.311 | 0.025 / 3.623 | 0.020 / 4.404 |
| `colour-copy` | 1 | 1 | 0.030 / 1.298 | 0.025 / 1.821 | 0.025 / 4.413 | 0.025 / 3.720 | 0.025 / 4.492 |
| `clear-and-water` | 2 | 1 | 0.055 / 1.357 | 0.055 / 1.913 | 0.055 / 4.568 | 0.055 / 3.868 | 0.055 / 4.727 |
| `temporal-aa` | 1 | 1 | 0.025 / 1.361 | 0.025 / 1.880 | 0.025 / 4.776 | 0.025 / 4.042 | 0.025 / 4.941 |
| `bloom-down-1` | 2 | 1 | 0.062 / 1.381 | 0.060 / 1.979 | 0.055 / 5.121 | 0.060 / 4.314 | 0.055 / 5.329 |
| `bloom-down-2` | 1 | 1 | 0.025 / 1.343 | 0.020 / 1.959 | 0.020 / 5.102 | 0.020 / 4.286 | 0.020 / 5.309 |
| `bloom-down-3` | 1 | 1 | 0.020 / 1.319 | 0.020 / 1.927 | 0.020 / 5.070 | 0.020 / 4.272 | 0.020 / 5.295 |
| `bloom-down-4` | 1 | 1 | 0.020 / 1.280 | 0.025 / 1.914 | 0.020 / 5.058 | 0.025 / 4.239 | 0.020 / 5.267 |
| `bloom-up-4` | 1 | 1 | 0.020 / 1.206 | 0.020 / 1.890 | 0.020 / 4.998 | 0.025 / 4.232 | 0.020 / 5.245 |
| `bloom-up-3` | 1 | 1 | 0.020 / 1.209 | 0.020 / 1.839 | 0.020 / 5.003 | 0.020 / 4.175 | 0.020 / 5.247 |
| `bloom-up-2` | 1 | 1 | 0.020 / 1.187 | 0.020 / 1.845 | 0.025 / 4.939 | 0.025 / 4.145 | 0.020 / 5.243 |
| `bloom-up-1` | 3 | 2 | 0.055 / 1.137 | 0.052 / 1.843 | 0.050 / 4.962 | 0.055 / 4.143 | 0.050 / 5.159 |
| `composite` | 1 | 1 | 0.040 / 1.229 | 0.030 / 1.785 | 0.030 / 5.090 | 0.030 / 4.220 | 0.030 / 5.315 |
| `late-cards` | 10 | 14 | 0.510 / 1.675 | 0.460 / 1.915 | 0.457 / 5.562 | 0.460 / 4.492 | 0.457 / 5.984 |

### Ultra

| Node | Steps | Draws | 390×844 | 844×390 | 768×1024 | 1024×768 | 1280×720 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `light-clusters` | 2 | 1 | 0.368 / 0.122 | 0.365 / 0.123 | 0.375 / 0.114 | 0.388 / 0.115 | 0.407 / 0.136 |
| `shadow-cascade-1` | 1 | 27 | 0.780 / 0.664 | 0.820 / 0.763 | 0.765 / 0.478 | 0.780 / 0.479 | 0.772 / 0.485 |
| `shadow-cascade-2` | 1 | 27 | 0.707 / 0.194 | 0.715 / 0.231 | 0.690 / 0.168 | 0.705 / 0.159 | 0.715 / 0.185 |
| `shadow-cascade-3` | 1 | 27 | 0.718 / 0.149 | 0.725 / 0.168 | 0.690 / 0.119 | 0.695 / 0.114 | 0.685 / 0.136 |
| `shadow-cascade-4` | 1 | 27 | 0.688 / 0.138 | 0.705 / 0.174 | 0.675 / 0.111 | 0.668 / 0.107 | 0.670 / 0.123 |
| `shadow-local-1` | 6 | 96 | 2.668 / 2.340 | 2.812 / 2.366 | 2.653 / 2.385 | 2.627 / 2.270 | 2.647 / 2.305 |
| `forward` | 1 | 28 | 1.300 / 1.574 | 1.398 / 1.426 | 1.370 / 2.097 | 1.320 / 2.151 | 1.315 / 2.215 |
| `ambient-occlusion` | 1 | 1 | 0.045 / 3.419 | 0.040 / 3.199 | 0.045 / 5.232 | 0.045 / 5.216 | 0.045 / 5.687 |
| `blur-x` | 1 | 1 | 0.020 / 3.546 | 0.020 / 3.316 | 0.025 / 5.415 | 0.025 / 5.379 | 0.020 / 5.877 |
| `blur-y` | 1 | 1 | 0.020 / 3.669 | 0.020 / 3.430 | 0.020 / 5.586 | 0.025 / 5.553 | 0.020 / 6.070 |
| `colour-copy` | 1 | 1 | 0.025 / 3.716 | 0.025 / 3.479 | 0.025 / 5.727 | 0.025 / 5.713 | 0.025 / 6.240 |
| `clear-and-water` | 2 | 1 | 0.082 / 3.816 | 0.070 / 3.598 | 0.075 / 5.820 | 0.075 / 5.825 | 0.070 / 6.441 |
| `temporal-aa` | 1 | 1 | 0.025 / 3.831 | 0.025 / 3.613 | 0.025 / 5.900 | 0.025 / 5.927 | 0.025 / 6.542 |
| `bloom-down-1` | 2 | 1 | 0.060 / 3.931 | 0.060 / 3.638 | 0.060 / 6.055 | 0.062 / 6.034 | 0.060 / 6.718 |
| `bloom-down-2` | 1 | 1 | 0.020 / 3.912 | 0.020 / 3.635 | 0.020 / 6.066 | 0.020 / 6.013 | 0.020 / 6.734 |
| `bloom-down-3` | 1 | 1 | 0.020 / 3.892 | 0.020 / 3.585 | 0.020 / 6.008 | 0.020 / 5.980 | 0.020 / 6.650 |
| `bloom-down-4` | 1 | 1 | 0.020 / 3.878 | 0.020 / 3.575 | 0.020 / 5.995 | 0.025 / 5.954 | 0.020 / 6.667 |
| `bloom-down-5` | 1 | 1 | 0.020 / 3.876 | 0.020 / 3.526 | 0.020 / 5.949 | 0.025 / 5.921 | 0.020 / 6.586 |
| `bloom-down-6` | 1 | 1 | 0.020 / 3.863 | 0.020 / 3.515 | 0.020 / 5.936 | 0.020 / 5.890 | 0.020 / 6.599 |
| `bloom-up-6` | 1 | 1 | 0.020 / 3.850 | 0.020 / 3.472 | 0.020 / 5.887 | 0.022 / 5.877 | 0.020 / 6.559 |
| `bloom-up-5` | 1 | 1 | 0.020 / 3.806 | 0.020 / 3.446 | 0.020 / 5.866 | 0.025 / 5.872 | 0.020 / 6.546 |
| `bloom-up-4` | 1 | 1 | 0.020 / 3.703 | 0.020 / 3.418 | 0.020 / 5.824 | 0.025 / 5.799 | 0.020 / 6.496 |
| `bloom-up-3` | 1 | 1 | 0.020 / 3.673 | 0.020 / 3.368 | 0.020 / 5.794 | 0.025 / 5.784 | 0.020 / 6.450 |
| `bloom-up-2` | 1 | 1 | 0.020 / 3.631 | 0.020 / 3.312 | 0.020 / 5.775 | 0.025 / 5.742 | 0.020 / 6.405 |
| `bloom-up-1` | 3 | 2 | 0.050 / 3.667 | 0.055 / 3.300 | 0.055 / 5.777 | 0.060 / 5.745 | 0.050 / 6.404 |
| `composite` | 1 | 1 | 0.035 / 3.673 | 0.030 / 3.291 | 0.035 / 5.814 | 0.038 / 5.787 | 0.030 / 6.472 |
| `late-cards` | 14 | 18 | 0.615 / 2.243 | 0.670 / 2.201 | 0.650 / 6.201 | 0.685 / 5.926 | 0.640 / 6.920 |

## Draft budgets

The largest viewport median for each timing and the largest tracked byte count define the tier ceilings. The per-viewport rows still apply to each matching capture. No preset gains spending room.

- [Modern phase 2 · Sky, fog, clouds and weather](m4b-1-budget.md)
- [Modern phase 3 · Reflections and global light](m4b-2-budget.md)
- [Modern phase 4 · Geometry and foliage](m4b-3-budget.md)
- [Modern phase 5 · Materials and decals](m4b-4-budget.md)
- [Modern phase 6 · Lights, shadows, mirrors and shafts](m4b-5-budget.md)
- [Modern phase 7 · Camera and per-view atmosphere](m4b-6-budget.md)
- [Modern phase 8 · Particles and world systems](m4b-7-budget.md)
