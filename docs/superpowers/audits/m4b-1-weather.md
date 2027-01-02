# M4B.1f Phase 2 measurements

**Gate open.** Day matched pinned main on tracked bytes, passes, smaller passes, compute groups and draws in all 20 comparisons. The timings do not establish a zero-millisecond change. Station 2 adds memory on every tier and one compute group above Low. The [Day ceilings](m4b-1-budget.md) still apply. The Apple M1 walkthrough below covers the reference computer. Under D1, Owner Gate 1 still needs physical phone and tablet timings and owner approval of the opt-in Station 2 cost.

## Matched Day walks

On 2027-01-01, we compared main at `f7f55ff6500b82043a6ab0dd244ea35912e34fb9` with the revised weather build. Both used the same desktop integrated RDNA 2 adapter, native WebGPU, browser build 159.0.8154.6, touch input, isolation and device scale factor 1. The [M4B.0a walkthrough](m4b-0-baseline.md#capture-method) used different hardware. Both new builds already render 62 more rows than M4B.0a at 390×844 and 30 more at the other four sizes. Both exceed the original per-viewport byte ceilings. Comparing like targets isolates the branch delta of **0 B, 0 passes and 0 compute groups**.

Build each gallery separately. For each viewport and tier open fresh pages in order for main Day, revised Day and revised Station 2. Lock the tier through `stage.looks.setQuality` and verify the active pipeline tier on every sample. Use the mesh figure. Walk Bay, Hall, Pool and Box in Day, then use the initial switches at `/modern/?station=weather` on the station page. Resolve timestamps after presentation before advancing the animation. Keep the last 15 of at least 22 consecutive settled draws per stop. Check forward draws, station, progress and finite trace times. The 1,200 retained frames on each Day build and 300 on Station 2 had no page, console or HTTP errors.

Each timing pair gives median CPU / GPU node sums in milliseconds. GPU intervals overlap. These sums do not measure frame time. One pass through the matrix on a shared host gave paired Day deltas from −7.910 to +6.027 ms CPU and −7.782 to +7.956 ms GPU. The medians of the 20 differences were +0.460 and +0.146 ms respectively. Eleven CPU and twelve GPU medians increased. Scheduling and concurrent work limit the timing comparison.

| Tier | Viewport | M4B.0a target | Both targets | Both GPU bytes | Main ms | Revised ms | Change ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 390×844 | 390×696 | 390×758 | 38623512 | 7.397 / 8.747 | 8.695 / 8.736 | 1.297 / -0.011 |
| Low | 844×390 | 844×274 | 844×304 | 37842632 | 8.210 / 8.669 | 7.332 / 8.685 | -0.878 / 0.016 |
| Low | 768×1024 | 768×908 | 768×938 | 47118792 | 7.338 / 10.035 | 8.010 / 10.444 | 0.673 / 0.408 |
| Low | 1024×768 | 1024×652 | 1024×682 | 46678472 | 7.123 / 11.158 | 5.425 / 10.761 | -1.697 / -0.397 |
| Low | 1280×720 | 1280×604 | 1280×634 | 48941512 | 6.825 / 11.403 | 7.073 / 11.401 | 0.248 / -0.001 |
| Medium | 390×844 | 390×696 | 390×758 | 60020920 | 11.357 / 10.570 | 12.327 / 10.668 | 0.970 / 0.098 |
| Medium | 844×390 | 844×274 | 844×304 | 56950824 | 12.433 / 10.671 | 12.175 / 12.654 | -0.258 / 1.983 |
| Medium | 768×1024 | 768×908 | 768×938 | 93361448 | 14.127 / 17.765 | 12.962 / 16.396 | -1.165 / -1.368 |
| Medium | 1024×768 | 1024×652 | 1024×682 | 91633960 | 12.498 / 15.263 | 12.177 / 17.193 | -0.320 / 1.931 |
| Medium | 1280×720 | 1280×604 | 1280×634 | 100517160 | 13.435 / 17.305 | 14.590 / 19.155 | 1.155 / 1.850 |
| High | 390×844 | 390×696 | 390×758 | 123933676 | 24.612 / 22.185 | 27.240 / 24.335 | 2.628 / 2.151 |
| High | 844×390 | 844×274 | 844×304 | 120391180 | 25.493 / 24.101 | 24.497 / 21.581 | -0.995 / -2.520 |
| High | 768×1024 | 768×908 | 768×938 | 162425900 | 26.923 / 27.508 | 28.283 / 27.703 | 1.360 / 0.194 |
| High | 1024×768 | 1024×652 | 1024×682 | 160431660 | 19.938 / 18.930 | 25.965 / 26.886 | 6.027 / 7.956 |
| High | 1280×720 | 1280×604 | 1280×634 | 170687020 | 28.683 / 30.406 | 26.798 / 29.403 | -1.885 / -1.002 |
| Ultra | 390×844 | 390×696 | 390×758 | 164802380 | 45.445 / 42.566 | 42.275 / 42.512 | -3.170 / -0.054 |
| Ultra | 844×390 | 844×274 | 844×304 | 160321708 | 43.295 / 41.829 | 45.907 / 42.383 | 2.612 / 0.555 |
| Ultra | 768×1024 | 768×908 | 768×938 | 213505452 | 50.757 / 50.000 | 42.847 / 42.218 | -7.910 / -7.782 |
| Ultra | 1024×768 | 1024×652 | 1024×682 | 210981932 | 43.775 / 44.720 | 44.730 / 45.136 | 0.955 / 0.416 |
| Ultra | 1280×720 | 1280×604 | 1280×634 | 223957804 | 52.435 / 53.864 | 58.177 / 59.113 | 5.742 / 5.249 |

## Station 2 submissions

Count each node submitting compute once. The shared atmosphere group is within the §1.4 compute allowances of 0 / 2 / 6 for Low / Medium / High. Ultra uses its draft note. Station 2 still exceeds the frozen Day group counts above Low. Precipitation shares the late card pass.

| Tier | Day passes / smaller / groups | Station passes / smaller / groups | Day / station trace steps | Earlier / revised station atmosphere steps | Day / station draws |
| --- | --- | --- | ---: | ---: | ---: |
| Low | 5 / 0 / 0 | 5 / 0 / 0 | 6 / 6 | 0 / 0 | 63 / 65 |
| Medium | 8 / 14 / 1 | 8 / 14 / 2 | 25 / 27 | 3 / 2 | 106 / 109 |
| High | 9 / 20 / 3 | 9 / 20 / 4 | 41 / 43 | 7 / 2 | 236 / 239 |
| Ultra | 9 / 28 / 3 | 9 / 28 / 4 | 50 / 52 | 7 / 2 | 271 / 274 |

Every retained station frame above Low dispatched only fog injection and integration inside the atmosphere group. Cloud motion can add volume and face updates on High and Ultra without rebuilding the two scattering tables. A sun or atmosphere change also refreshes transmittance and sky view. Reprojection uses the centre of the froxel and rounds the injected value to half precision before blending history. Removing the intermediate volume saves one dispatch and 921,600 B on Medium or 7,372,800 B on High and Ultra.

## Opt-in GPU bytes

The roof data costs 64 B on every tier. Above Low, the scattering tables use 131,072 B for transmittance and 165,888 B for sky view. Packed faces add 393,216 B on Medium or 1,572,864 B on High and Ultra. Cloud noise uses 65,536 B. The two quarter-resolution cloud targets together use the viewport-dependent bytes in the last column below. The existing sky cube is shared with Day.

The three half-float fog textures hold blended light, history and the integral. They use 2,764,800 B at 80×45×32 or 22,118,400 B at 160×90×64. Fog lamp and probe buffers add 2,128 / 5,200 / 16,464 B on Medium / High / Ultra. These costs sum to the full measured station delta on each row.

| Tier | Viewport | Station CPU / GPU ms | Station GPU bytes | Added over Day | Cloud target pair |
| --- | ---: | ---: | ---: | ---: | ---: |
| Low | 390×844 | 12.485 / 9.993 | 38623576 | 64 | 0 |
| Low | 844×390 | 8.040 / 10.757 | 37842696 | 64 | 0 |
| Low | 768×1024 | 9.760 / 11.564 | 47118856 | 64 | 0 |
| Low | 1024×768 | 6.715 / 11.740 | 46678536 | 64 | 0 |
| Low | 1280×720 | 8.955 / 14.584 | 48941576 | 64 | 0 |
| Medium | 390×844 | 13.055 / 11.181 | 63543624 | 3522704 | 0 |
| Medium | 844×390 | 13.375 / 10.932 | 60473528 | 3522704 | 0 |
| Medium | 768×1024 | 15.340 / 16.244 | 96884152 | 3522704 | 0 |
| Medium | 1024×768 | 14.800 / 21.067 | 95156664 | 3522704 | 0 |
| Medium | 1280×720 | 20.285 / 25.542 | 104039864 | 3522704 | 0 |
| High | 390×844 | 34.725 / 35.034 | 148290620 | 24356944 | 297920 |
| High | 844×390 | 26.175 / 28.916 | 144706780 | 24315600 | 256576 |
| High | 768×1024 | 41.545 / 44.161 | 187206844 | 24780944 | 721920 |
| High | 1024×768 | 31.010 / 31.115 | 185191100 | 24759440 | 700416 |
| High | 1280×720 | 32.200 / 35.181 | 195560124 | 24873104 | 814080 |
| Ultra | 390×844 | 35.555 / 40.087 | 189170588 | 24368208 | 297920 |
| Ultra | 844×390 | 56.170 / 57.260 | 184648572 | 24326864 | 256576 |
| Ultra | 768×1024 | 48.660 / 61.264 | 238297660 | 24792208 | 721920 |
| Ultra | 1024×768 | 47.560 / 50.215 | 235752636 | 24770704 | 700416 |
| Ultra | 1280×720 | 91.260 / 99.303 | 248842172 | 24884368 | 814080 |

## Reproduction and provisional evidence

At Station 2 use Mood to select sky, fog, clouds, rain, wetness, snow cover, glints and halo, spindrift or falling sheets. Splat toggles the selection and Walk returns to Bay. Use Medium or higher for the atmosphere passes. The lower tiers and WebGL2 keep their normal fallbacks.

The [weather board](../../../packages/3d/tests/engine/weather-snow-board.spec.ts) saves PNGs and hashes of the presented RGBA buffers. Set `AUTOMATA_CAPTURE_DIR` to collect them in one directory. The [provisional captures](../../../tests/characterization/frames-m4b-1.snap) cover 25 states in each lighting mode on both backends. Compare the overhead sun pair for glints and the low sun pair for backlighting. The reduced-motion frames at three and eight seconds match byte for byte. The test also compares a sheltered strip with the dry frame.

Damp ground with `rain: 0` and positive `wetness` keeps subtle puddle ripples. Both use `surfaceRain.x` so the base surface shaders stay byte-identical. Modern rain alone retains its legacy path. Enable snow, supply explicit wetness or configure a weather layer switch to opt into falling rain sheets.

On the software renderer, all 22 fog sequence frames matched main byte for byte. A separate native comparison matched all 63 local fog and 36 atmosphere captures. Seventeen of the 22 native fog sequence frames matched exactly. In five resize frames, eight channel samples in total changed by one level out of 255. The comparison preserved the original images.

## Phase 2 sweep

Run `node scripts/characterize-unify.ts` under Linux in WSL2 with SwiftShader on each build. Save a copy of the results before the stored snapshot check. Compare the serialized records, image hashes and render graphs separately.

All 278 main images, all 48 supplemental records (16 each for coplanar, corners and tinted glass) and all 326 render graphs matched byte for byte. Of the 278 full main records, 274 matched. Only the pass lists changed in `webgpu/modern/modern/medium/1c` for base, raised, turn and settled. Each went from 30 passes to 29 and four compute steps to three after removing fog blend. Compute labels also changed.

| Serialized data | SHA-256 |
| --- | --- |
| Pinned main results | `791c3034944ed035187a4c7947a2391951927fc49a821239a2b0019a4208469f` |
| Revised results | `7b0c1d512bcfe5ec9321a7087340439ea19d5f33495875a29e75b3891500b142` |
| Presented image hashes, both builds | `d81e855bfa17e9312bc397498a6ee0d41e154890d0009a42885064f250c364d8` |
| Render graphs, both builds | `8e391eb440aa2c53609801409fde35608ad6ba630e9fbbb20db9903ae2fd3c09` |

The standard check exited 1 on both builds. The first stored compute label was `computeGroup_61580` and both emitted `computeGroup_61600`. Compared with the stored files, 59 main and three coplanar pass lists differed on each build. All 16 corner and 16 tinted glass images differed from their stored versions in the same way on both builds. All stored graphs matched. We left the approved goldens unchanged.

## Shader accounting

Both builds produced 4,361 byte-identical general shader rows, including 22 wind variants. The compact JSON has SHA-256 `06a623b9b32d30e921cb6e5f578f8b4f66190531ae863c80edf0da6bae7a38ed`. The [atmosphere inventory](../../../tests/characterization/shaders-m4b-1.snap) retains the six original WebGPU froxel compute rows. The [combined injection inventory](../../../tests/characterization/shaders-m4b-1-injection.snap) records the four replacement programs. Together these account for 4,367 baseline rows. The [weather inventory](../../../tests/characterization/shaders-m4b-1-weather.snap) now tracks 16 programs separately, including the two wet-only physical variants.

| Froxel program | Main SHA-256 | Revised SHA-256 |
| --- | --- | --- |
| fog inject | `395d97e89a1add6ecfae3621832c87880ff54f4849ad348fd13477b7b6e21bb5` | `b65a7da3a351656f0dc7dda96780542b6623dbf32a4334f85f6a167e287dcf0b` |
| fog blend | `b533620ba942b22b011c6c420c8c94499558135dd40375f9d48ab6050d5ee2ce` | Removed |
| fog integrate | `9afadaefbb72b2b549d4a0d850c06c3cddd62126f4910c1db8a4efb3ad3c0c28` | `9afadaefbb72b2b549d4a0d850c06c3cddd62126f4910c1db8a4efb3ad3c0c28` |
| volumes physical froxel fog inject | `b2ca07de4f995ea5db948e572472dfc7167c222ddd4824376dc95dd8a45abfe2` | `de2870dc248b80b5d306417792f414f5e8c03b9d73e29d7a945dcdcf429a11ef` |
| volumes retro froxel fog inject | `89c8240485d68dfbf8ee33d520113f7af2d958cc6b66294fd319f08ec3a06253` | `cb6d4b0d7da264bb0d4c50a1486d9037246485a4ad47470ed3c099a787d47c02` |
| volumes painted froxel fog inject | `89c8240485d68dfbf8ee33d520113f7af2d958cc6b66294fd319f08ec3a06253` | `cb6d4b0d7da264bb0d4c50a1486d9037246485a4ad47470ed3c099a787d47c02` |

## Integration with main at `6481028f`

The forward passes still use the M4B.1f weather uniforms, sheet seeds and roof bounds. Physical surfaces request the roof texture only with `SHELTER`. Retro and painted surfaces use the existing environment records. Material layers supply the dry colour and roughness. Wetness and snow modify them before lighting. When layers are off, the weather calculations receive the same base values as on `d7b09099`. Lamp changes, environment changes and changes in surface cover each invalidate the cached physical draws.

The render graph identifies late cards by their node marker. This lets weather sheets draw without a submitted card group and keeps the final grade on the last screen writer before the cards. The weather switches, Box camera target and gallery route are unchanged.

On the same Windows host, the six weather boards matched `d7b09099` across both APIs and all three lighting modes. All 16 shader rows and 150 frame records matched the parent run. Against the stored provisional frames, 144/150 image hashes matched. Physical `rain`, `wet` and `explicit` differed on each API in both builds. The stored frames remain unchanged. These comparisons cover the weather boards. The Apple M1 results below belong to the original run.

## Apple M1 Phase 2 Gate walkthrough

The functional suite passed **169/169** on `d7b09099`, with 0 failures, 0 retries and 0 skips. **The performance budget gate stays open** for timings on physical phones and tablets and owner approval at Owner Gate 1.

The Apple M1 ran Metal WebGPU in headless Chromium 159.0.8154.6 (`fallback: false`) and WebKit 27.2 (`apple`, `fallback: false`). Chromium boards and dual-look runs used SwiftShader (`fallback: true`).

| Suite | Passed |
| --- | ---: |
| `webkit-boards` | 32/32 |
| `chromium-boards` | 32/32 |
| `webkit-dual` | 12/12 |
| `chromium-dual` | 12/12 |
| `webkit-3d` | 42/42 |
| `webkit-webgl2` | 39/39 |

Both WebGL2 atmosphere cases passed in 8.5 s on WebKit and 1.6 min on Chromium.

### Brightness, shelter and teardown

All four RST-87 WebGPU High poses stayed below the strict `< 10%` brightness gap.

| Browser | Pose 1 | Pose 2 | Pose 3 | Pose 4 |
| --- | ---: | ---: | ---: | ---: |
| WebKit | 0.1077% | 0.0539% | 1.4277% | 2.7940% |
| Chromium | 0.0792% | 0.0238% | 1.4506% | 3.0844% |

- The shelter mask kept 80/80 pixels unchanged at `y=324, x=96..175` across 12/12 browser × API × look combinations.
- At teardown, 24/24 observed owners reported `{ buffers: 0, textures: 0 }` with 0 problems. All 12/12 weather sequences and 20/20 Return-to-Day pairs restored the exact Day GPU byte totals.
- Compared with M4B.0a, target height grew by +62 px at 390×844 (390×758) and +30 px at the other four viewports (844×304, 768×938, 1024×682, 1280×634).

### M4B.1 ceilings and overruns

| Tier | CPU ms | GPU ms | Bytes | Passes | Smaller | Groups | Draws |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 2.152 | 8.032 | 48173512 | 5 | 0 | 0 | 63 |
| Medium | 3.092 | 45.215 | 97501480 | 8 | 14 | 1 | 106 |
| High | 5.000 | 85.929 | 167205420 | 9 | 20 | 3 | 236 |
| Ultra | 8.820 | 135.120 | 219552684 | 9 | 28 | 3 | 271 |

Each count gives the number of measurements above the corresponding ceiling. The Groups column reports compute groups. The last column of each measurement table lists the exceeded ceilings.

| Scene | CPU | GPU | Bytes | Passes | Smaller | Compute | Draws |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Day | 4/20 | 4/20 | 4/20 | 0/20 | 0/20 | 0/20 | 0/20 |
| Station 2 | 12/20 | 8/20 | 8/20 | 0/20 | 0/20 | 15/20 | 20/20 |
| Station 2 with rain | 12/20 | 7/20 | 8/20 | 0/20 | 0/20 | 15/20 | 20/20 |

### Day

| Tier | CSS | CPU ms | GPU ms | Bytes | Passes | Smaller | Groups | Draws | Above |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| low | 390×844 | 2.015 | 3.307 | 38623512 | 5 | 0 | 0 | 63 | — |
| low | 844×390 | 2.040 | 3.532 | 37842632 | 5 | 0 | 0 | 63 | — |
| low | 768×1024 | 2.018 | 7.077 | 47118792 | 5 | 0 | 0 | 63 | — |
| low | 1024×768 | 2.013 | 6.914 | 46678472 | 5 | 0 | 0 | 63 | — |
| low | 1280×720 | 2.007 | 8.014 | 48941512 | 5 | 0 | 0 | 63 | bytes |
| medium | 390×844 | 3.140 | 17.331 | 60020920 | 8 | 14 | 1 | 106 | cpu |
| medium | 844×390 | 3.127 | 15.696 | 56950824 | 8 | 14 | 1 | 106 | cpu |
| medium | 768×1024 | 3.045 | 41.905 | 93361448 | 8 | 14 | 1 | 106 | — |
| medium | 1024×768 | 3.205 | 40.251 | 91633960 | 8 | 14 | 1 | 106 | cpu |
| medium | 1280×720 | 3.112 | 46.505 | 100517160 | 8 | 14 | 1 | 106 | cpu, gpu, bytes |
| high | 390×844 | 4.958 | 44.619 | 123933676 | 9 | 20 | 3 | 236 | — |
| high | 844×390 | 4.917 | 36.912 | 120391180 | 9 | 20 | 3 | 236 | — |
| high | 768×1024 | 4.975 | 67.433 | 162425900 | 9 | 20 | 3 | 236 | — |
| high | 1024×768 | 4.885 | 72.958 | 160431660 | 9 | 20 | 3 | 236 | — |
| high | 1280×720 | 4.912 | 86.288 | 170687020 | 9 | 20 | 3 | 236 | gpu, bytes |
| ultra | 390×844 | 8.385 | 90.331 | 164802380 | 9 | 28 | 3 | 271 | — |
| ultra | 844×390 | 8.550 | 93.380 | 160321708 | 9 | 28 | 3 | 271 | — |
| ultra | 768×1024 | 8.498 | 144.536 | 213505452 | 9 | 28 | 3 | 271 | gpu |
| ultra | 1024×768 | 8.537 | 128.777 | 210981932 | 9 | 28 | 3 | 271 | — |
| ultra | 1280×720 | 8.605 | 140.924 | 223957804 | 9 | 28 | 3 | 271 | gpu, bytes |

### Station 2

| Tier | CSS | CPU ms | GPU ms | Bytes | Groups | Draws | Δ B vs Day | Above |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| low | 390×844 | 2.190 | 4.466 | 38623576 | 0 | 65 | +64 | cpu, draws |
| low | 844×390 | 2.145 | 4.089 | 37842696 | 0 | 65 | +64 | draws |
| low | 768×1024 | 2.185 | 9.879 | 47118856 | 0 | 65 | +64 | cpu, gpu, draws |
| low | 1024×768 | 1.445 | 9.238 | 46678536 | 0 | 65 | +64 | gpu, draws |
| low | 1280×720 | 2.060 | 10.817 | 48941576 | 0 | 65 | +64 | gpu, bytes, draws |
| medium | 390×844 | 2.815 | 23.034 | 63543624 | 2 | 109 | +3522704 | compute, draws |
| medium | 844×390 | 3.005 | 19.805 | 60473528 | 2 | 109 | +3522704 | compute, draws |
| medium | 768×1024 | 2.965 | 50.634 | 96884152 | 2 | 109 | +3522704 | gpu, compute, draws |
| medium | 1024×768 | 3.025 | 51.090 | 95156664 | 2 | 109 | +3522704 | gpu, compute, draws |
| medium | 1280×720 | 2.975 | 56.126 | 104039864 | 2 | 109 | +3522704 | gpu, bytes, compute, draws |
| high | 390×844 | 5.510 | 34.996 | 148290620 | 4 | 239 | +24356944 | cpu, compute, draws |
| high | 844×390 | 5.490 | 31.294 | 144706780 | 4 | 239 | +24315600 | cpu, compute, draws |
| high | 768×1024 | 5.585 | 63.592 | 187206844 | 4 | 239 | +24780944 | cpu, bytes, compute, draws |
| high | 1024×768 | 5.505 | 78.717 | 185191100 | 4 | 239 | +24759440 | cpu, bytes, compute, draws |
| high | 1280×720 | 5.400 | 70.654 | 195560124 | 4 | 239 | +24873104 | cpu, bytes, compute, draws |
| ultra | 390×844 | 8.935 | 56.634 | 189170588 | 4 | 274 | +24368208 | cpu, compute, draws |
| ultra | 844×390 | 9.075 | 56.792 | 184648572 | 4 | 274 | +24326864 | cpu, compute, draws |
| ultra | 768×1024 | 9.230 | 128.828 | 238297660 | 4 | 274 | +24792208 | cpu, bytes, compute, draws |
| ultra | 1024×768 | 9.640 | 149.424 | 235752636 | 4 | 274 | +24770704 | cpu, gpu, bytes, compute, draws |
| ultra | 1280×720 | 9.420 | 152.564 | 248842172 | 4 | 274 | +24884368 | cpu, gpu, bytes, compute, draws |

### Station 2 with rain

| Tier | CSS | CPU ms | GPU ms | Bytes | Groups | Draws | Δ B vs Day | Above |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| low | 390×844 | 2.140 | 4.362 | 38623576 | 0 | 66 | +64 | draws |
| low | 844×390 | 2.225 | 3.891 | 37842696 | 0 | 66 | +64 | cpu, draws |
| low | 768×1024 | 2.080 | 9.840 | 47118856 | 0 | 66 | +64 | gpu, draws |
| low | 1024×768 | 2.100 | 9.901 | 46678536 | 0 | 66 | +64 | gpu, draws |
| low | 1280×720 | 1.955 | 10.855 | 48941576 | 0 | 66 | +64 | gpu, bytes, draws |
| medium | 390×844 | 3.050 | 23.245 | 63543624 | 2 | 110 | +3522704 | compute, draws |
| medium | 844×390 | 3.115 | 19.616 | 60473528 | 2 | 110 | +3522704 | cpu, compute, draws |
| medium | 768×1024 | 2.760 | 50.388 | 96884152 | 2 | 110 | +3522704 | gpu, compute, draws |
| medium | 1024×768 | 3.055 | 55.590 | 95156664 | 2 | 110 | +3522704 | gpu, compute, draws |
| medium | 1280×720 | 2.985 | 56.029 | 104039864 | 2 | 110 | +3522704 | gpu, bytes, compute, draws |
| high | 390×844 | 5.310 | 36.267 | 148290620 | 4 | 240 | +24356944 | cpu, compute, draws |
| high | 844×390 | 5.220 | 32.217 | 144706780 | 4 | 240 | +24315600 | cpu, compute, draws |
| high | 768×1024 | 5.105 | 66.116 | 187206844 | 4 | 240 | +24780944 | cpu, bytes, compute, draws |
| high | 1024×768 | 5.225 | 60.809 | 185191100 | 4 | 240 | +24759440 | cpu, bytes, compute, draws |
| high | 1280×720 | 5.265 | 71.418 | 195560124 | 4 | 240 | +24873104 | cpu, bytes, compute, draws |
| ultra | 390×844 | 8.835 | 58.094 | 189170588 | 4 | 275 | +24368208 | cpu, compute, draws |
| ultra | 844×390 | 8.845 | 57.359 | 184648572 | 4 | 275 | +24326864 | cpu, compute, draws |
| ultra | 768×1024 | 8.970 | 127.948 | 238297660 | 4 | 275 | +24792208 | cpu, bytes, compute, draws |
| ultra | 1024×768 | 9.005 | 128.756 | 235752636 | 4 | 275 | +24770704 | cpu, bytes, compute, draws |
| ultra | 1280×720 | 9.060 | 153.562 | 248842172 | 4 | 275 | +24884368 | cpu, gpu, bytes, compute, draws |
