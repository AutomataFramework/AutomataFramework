# M4B.7 budget for Modern phase 8

**Draft adopted as a ceiling under D1.** Particles and world systems. No preset may raise a setting or increase the cost of an existing frame. These limits grant no permission to spend.

| Tier | CPU ms | GPU ms | GPU bytes | Passes | Smaller passes | Compute groups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 2.152 | 8.032 | 48173512 | 5 | 0 | 0 |
| Medium | 3.092 | 45.215 | 97501480 | 8 | 14 | 1 |
| High | 5.000 | 85.929 | 167205420 | 9 | 20 | 3 |
| Ultra | 8.820 | 135.120 | 219552684 | 9 | 28 | 3 |

The [M4B.0a baseline](m4b-0-baseline.md) gives the matching viewport limits, target sizes, node measurements and counting rules. CPU and GPU columns are the largest viewport medians of per-frame node sums on the Apple M1 Mac, rounded to 0.001 ms. GPU intervals can overlap. Use the same metric at the gate. GPU bytes are the highest tracked total. K23 freezes the observed pass counts, including existing overruns. Ultra uses the measured ceiling in this note.

Count the particle group and volume draws. Keep the CPU particle fallback in the comparison and report simulation work separately from node timings.

## M4B.7l gate status

The Windows CPU checks are complete. The [provisional Chromium captures](m4b-7-frames/M4B.7l/) cover WebGPU and WebGL2. The mesh and Gaussian splat halves compare each preset with its lobe disabled. Vintage and plain report the omitted lobe and match the disabled result. The [tracing evaluation](m4b-7-tracing.md) adds no runtime pass or budget allowance.

At [/modern/?station=world](/modern/?station=world), select High or Ultra for the skin and eye lobes. Use Splat to switch surfaces. The watchman steers through the light cone as sparks fall in front of the closed gate. Listen for the impact behind it. Walk breaks the gate, exposes the halo, releases the strap and starts the ragdoll. Compare the next impact with the first. Reload to reset the scene.

## M1 walkthrough at `fc255665b84276e2427b08282b5ffe6c995a072c`

The walkthrough used native WebGPU on Metal in Chromium 159.0.8154.6, with touch viewports in CSS pixels at DPR 1. It covered four tiers at five viewport sizes. The functional checks passed. Several measurements exceeded the tier ceilings above.

| Check | Result |
| --- | --- |
| Skin, eyes and Station 8 boards | 12/12 passed |
| Dual-look checks | 24/24 passed |
| WebKit sweeps | 81/81 passed (42/42 and 39/39) |
| Focused unit tests | 119/119 passed |
| Return to Bay | 20/20 restored the exact byte count (Δ = 0) |
| Teardown | 80/80 ended with `{buffers:0, textures:0}` |
| Opaque PNGs | 380/380 RGBA hashes matched |
| Checksums | 1,007/1,007 matched |

Each cell counts the tier and viewport pairs that exceeded a ceiling, out of 20. A dash means no overrun was reported for that metric.

| View | CPU | GPU | Bytes | Passes | Compute groups |
| --- | ---: | ---: | ---: | ---: | ---: |
| Day | 7 | 3 | 4 | — | — |
| Station 8 mesh | 6 | 5 | 4 | 20 | 15 |
| Station 8 splat | 15 | 9 | 4 | — | 15 |
| Broken gate | 20 | 9 | 4 | — | 15 |
| Return to Bay | — | 1 | 4 | — | — |

At Ultra and 1280×720, the broken gate measured 17.165 ms CPU, 177.360 ms GPU and 224,007,536 bytes. Day targets were taller than the corresponding M4B.0a targets by 62 px at 390×844 and 30 px elsewhere. Wall audio transmission rose from 0.25 to 0.5 at 390×844 and from 0.5 to 1 elsewhere.

The High WebGPU failures for RST-87 used `target3D.y = 0.5`. The framing fix from #882 supersedes that setup with `target3D.y = 0.65`. The walkthrough predates that fix.

Independent visual review passed with two non-blocking observations. A 1 px blue edge on the gate appeared only in browser WebGPU and was absent on native Metal. The grey spark trail differed in appearance from the CPU sprite trail. Physical phone and tablet timings and owner review remain open.
