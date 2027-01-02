# M4B.2j · Optional Rust light baker

## One second in a sunlit alcove

Sun enters through a glazed arch at left. With four material bounces, the terracotta gives the
whole white sphere a warm magenta cast. Its mean RGB shifts from (145, 156, 176) to (186, 130, 160)
on native WebGPU. Blue skylight still catches the right edge.

The window bars already cast soft shadows on the floor in the TypeScript frame. The transition
widens modestly from about 4–5 pixels to 5–6 pixels in the Rust frame. The visual review measured
a 43% drop in the 99th percentile of the edge gradient. These frames are provisional.

| Renderer | Before · TypeScript | After · Rust | Changed pixels | Mean absolute RGB change | Black splat pixels before / after | Remaining buffers / textures |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| WebKit WebGPU | ![WebKit WebGPU before](m4b-2-frames/M4B.2j/webkit-webgpu-before-ts.png) | ![WebKit WebGPU after](m4b-2-frames/M4B.2j/webkit-webgpu-after-rust.png) | 214,502 | 15.4581 | 123 / 123 | 0 / 0 |
| WebKit WebGL2 | ![WebKit WebGL2 before](m4b-2-frames/M4B.2j/webkit-webgl2-before-ts.png) | ![WebKit WebGL2 after](m4b-2-frames/M4B.2j/webkit-webgl2-after-rust.png) | 214,017 | 15.7066 | 0 / 0 | 0 / 0 |
| Chromium WebGPU | ![Chromium WebGPU before](m4b-2-frames/M4B.2j/chromium-webgpu-before-ts.png) | ![Chromium WebGPU after](m4b-2-frames/M4B.2j/chromium-webgpu-after-rust.png) | 214,505 | 15.4620 | 124 / 124 | 0 / 0 |
| Chromium WebGL2 | ![Chromium WebGL2 before](m4b-2-frames/M4B.2j/chromium-webgl2-before-ts.png) | ![Chromium WebGL2 after](m4b-2-frames/M4B.2j/chromium-webgl2-after-rust.png) | 214,014 | 15.7037 | 0 / 0 | 0 / 0 |

WebKit WebGPU ran on the Apple M1 with `fallback: false`. Chromium WebGPU reported Google
SwiftShader with `fallback: true`. The mean RGB change averages absolute channel differences across the
640 × 360 display on a 0–255 scale. The WebGPU robot outline keeps the same count of
zero-RGB pixels, but their positions change. In WebKit 18 pixels switch between black and
near-black blue, and in Chromium 20 do. Most switch by one blue level and the largest change
is three levels. Neither WebGL2 pair has any zero-RGB pixels.

The board preserves the blended RGB and sets alpha to 255 before hashing and encoding.
This keeps the page background out of the glass. Each decoded PNG matches its recorded RGBA
SHA-256. A second capture reproduced all eight PNGs byte for byte.

| Native WebGPU mask | Pixels | Before mean RGB | After mean RGB |
| --- | ---: | --- | --- |
| Rear wall and arch | 92,223 | 96.51, 66.48, 70.48 | 129.27, 54.89, 58.65 |
| Dynamic sphere | 13,815 | 144.56, 156.18, 176.00 | 185.63, 130.28, 160.33 |
| Splat robot | 17,035 | 63.13, 74.49, 95.11 | 99.73, 81.55, 102.73 |

Both sides use the same shell, materials, exposure, camera, day key, seed 7 and no lamps.
Both trace every covered texel. The floor and arch trim use 16 texels/m, walls use 8 and the
hidden ceiling and front wall use 2. TypeScript could afford full coverage at 64 samples.
The comparison changes sampling, reflectance, filtering and probe density together.

| Alcove setting | TypeScript | Rust |
| --- | ---: | ---: |
| Workers | 1 | 8 |
| Samples | 64 | 256 |
| Indirect bounces | 2 grey | 4 material |
| Probe spacing | 2 m | 0.75 m |
| L2 probes | 18 | 280 |
| Sun | Single direction | Sampled disc |
| Filter | None | À trous |
| Rays | 2,750,046 | 23,460,140 |
| Median `report.seconds` | 0.973683 s | 0.984015 s |
| Median `keepBake` | 1.014095 s | 1.019137 s |
| Wall range | 0.999935–1.065013 s | 1.017722–1.218417 s |

The medians cover five interleaved pairs. Every replay matched its captured intermediate digest.
The wall times overlap. Browser startup and rendering are outside both timers.

## Same work at three worker counts

Five interleaved rounds on macOS arm64 used an eight-core Apple M1, Node 24.22.3 and Rust 1.95.0
in release mode. The closed 6 × 5 × 3.5 m room uses two area lights, 64 samples, seed 7,
18 probes on a 2 m grid and two grey bounces. Each run traced 21,335,370 rays.
The tracer column uses `report.seconds`, which includes reading the job and building the field.
Wall time covers the whole `keepBake` call, including file preparation, native process startup,
readback and PNG encoding. Each speedup divides the TypeScript median by the corresponding median.

| Baker | Workers | Tracer median (range), s | Tracer speedup | Wall median (range), s | Wall speedup |
| --- | ---: | ---: | ---: | ---: | ---: |
| TypeScript | 1 | 4.782450 (4.744394–4.905636) | 1.00× | 4.820794 (4.782632–4.953394) | 1.00× |
| Rust | 1 | 1.046015 (1.043084–1.053342) | 4.57× | 1.075795 (1.073171–1.083170) | 4.48× |
| Rust | 4 | 0.282194 (0.277266–0.291509) | 16.95× | 0.312276 (0.307668–0.321678) | 15.44× |
| Rust | 8 | 0.206726 (0.205073–0.223393) | 23.13× | 0.236421 (0.234609–0.252714) | 20.39× |

Full rectangular outer panels can bound a ray with one slab intersection. This particularly
benefits the closed room. The alcove also traverses a flat 12-bin surface-area hierarchy for
the arch, glazing, trim and other triangles. A separate single-worker profile of the alcove
found the most active samples in closest-hit traversal. The closed-room speedup should not
be extrapolated to arbitrary meshes. CI requires at least 6× wall speedup on four workers.

## Reproducibility

| Job | Intermediate SHA-256 |
| --- | --- |
| TypeScript room | `3deee213e473cda5025e91c85ba9aae2c88c18bd7205935f6a2028382be5b9bc` |
| Rust room | `fd845b0729da330d7b27f30bc0f0e5983413eab276d9e62b5f7f95711be7f0c3` |
| TypeScript alcove | `a72501af10f23d2d6cddb5948efd6d3e33550ee929d9ec85acdf936a37b04e06` |
| Rust alcove | `d156fe4c8986c287d34a9966c950ba3a8abd56942246966f69c8ddbf0412a31d` |

The checker compares intermediate bytes at one, four and all available workers and pins both
Rust digests for Linux CI. The local measurements cover macOS arm64. In the neutral room the
entire runtime payload after the 32-byte cache identity also matched TypeScript. Alternate
settings include a tracing revision and omit worker count. The default preview kept all 273
digest entries and 116 stamps on Node 24.19.0.

Keep both fixtures when changing the kernel. The closed room alone cannot catch errors in
triangle traversal or the material filter. The anatomy test traces through moving leaves
and shutters to a fixed glass pane and opaque frame. A separate regression rejects charts
whose rounded bounds contain no texel before gutter extension.

Follow the [package build steps](../../../packages/rust-baker/README.md), then run these checks
from the repository root. The board writes the two bake reports to `timings.json`.

```sh
node scripts/check-rust-baker.ts
BAKER_FRAMES="$PWD/frames" pnpm test:browser -c packages/rust-baker/tests/playwright.config.ts
```
