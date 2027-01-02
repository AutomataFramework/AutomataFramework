# M4B.2j · Optional Rust light baker

## Speed and byte identity

Five interleaved runs on macOS arm64 (M1, eight cores, Node 24.22.3, Rust 1.95.0 release).
Each run bakes the same 6 × 5 × 3.5 m room with two area lights, seed 7, 64 samples, 2 m probe
spacing, 18 probes and two neutral 0.6 bounces. Both implementations trace at full texel resolution.
Wall time covers the whole `keepBake` call, including job files, process startup for Rust, atlas
readback and runtime PNG encoding. Speedup divides the two medians.

| Baker | Workers | Median seconds | Range in seconds | Speedup | Rays per bake | Intermediate SHA-256 |
| --- | ---: | ---: | --- | ---: | ---: | --- |
| TypeScript | 1 | 5.315490 | 4.843190–5.815314 | 1.00× | 21,335,370 | `3deee213e473cda5025e91c85ba9aae2c88c18bd7205935f6a2028382be5b9bc` |
| Rust | 1 | 2.444983 | 2.268000–2.624018 | 2.17× | 21,335,370 | `d938b272469ad37dc69b550e552e3c5331d0b9775a58877fe3ef9450e7a35701` |
| Rust | 4 | 0.651372 | 0.624926–0.881767 | 8.16× | 21,335,370 | `d938b272469ad37dc69b550e552e3c5331d0b9775a58877fe3ef9450e7a35701` |

The four-worker result clears the 5× threshold. All ten Rust `light.bin` files matched byte for
byte. The two bakers have distinct cache identities. After the 32-byte identity, the complete
encoded runtime payload matched TypeScript in every neutral run. The test pins the Rust SHA-256
above for every host. The local measurement covers macOS arm64. Linux x64 runs in the baker job.
A Windows x64 result is still outstanding.

The default preview build matched **273 of 273** digest entries and **116 of 116** stamps against
`4f6bcf19` on Node 24.19.0, including all 15 light files. Neither snapshot changed. An initial
Node 24.22.3 comparison differed on the generated keeper model alone. The reference run used
the same game build and sound deduplication as characterization.

## Indirect colour on static and moving subjects

The provisional pairs below use a fixed 640 × 360 view, the same two lamps, seed 7 and 192 samples.
The quality comparison changes three settings together. It does not isolate the contribution of each.

| Setting | Before · TypeScript | After · Rust |
| --- | --- | --- |
| Indirect bounces | 2 | 4 |
| Reflectance | 0.6 grey | Material albedo with a 0.6 fallback |
| Probe spacing | 2 m | 0.75 m |
| Volume samples | 18 | 280 |

The room uses baked lightmaps. The dynamic sphere and Gaussian splat robot sample the irradiance
volume from the same light field. The browser receives the shell and encoded lighting as binary
responses. Owner masks isolate each subject and keep the pixel counts equal within each pair.
Static sector floors, ceilings and walls carry IDs in AFLB. They remain occluders, while unbound
moving owners are excluded from tracing.

| Native WebGPU mask | Pixels | Before mean RGB | After mean RGB |
| --- | ---: | --- | --- |
| Back wall | 67,703 | 167.99, 168.93, 171.09 | 175.23, 171.45, 169.77 |
| Dynamic sphere | 18,318 | 205.49, 205.89, 206.88 | 212.27, 204.00, 202.40 |
| Splat character | 20,603 | 125.67, 118.26, 115.26 | 128.59, 122.09, 115.63 |

WebKit used native WebGPU with `fallback: false`. Chromium WebGPU reported a software adapter.
Mean absolute change averages display RGB differences over all pixels on a 0–255 scale.
Every capture released all tracked buffers and textures.

| Renderer | Before | After | Changed pixels | Mean absolute change | Remaining buffers / textures |
| --- | --- | --- | ---: | ---: | --- |
| WebKit WebGPU | ![WebKit WebGPU before](m4b-2-frames/M4B.2j/webkit-webgpu-before-ts.png) | ![WebKit WebGPU after](m4b-2-frames/M4B.2j/webkit-webgpu-after-rust.png) | 226,737 | 3.6224 | 0 / 0 |
| WebKit WebGL2 | ![WebKit WebGL2 before](m4b-2-frames/M4B.2j/webkit-webgl2-before-ts.png) | ![WebKit WebGL2 after](m4b-2-frames/M4B.2j/webkit-webgl2-after-rust.png) | 225,291 | 3.6230 | 0 / 0 |
| Chromium WebGPU | ![Chromium WebGPU before](m4b-2-frames/M4B.2j/chromium-webgpu-before-ts.png) | ![Chromium WebGPU after](m4b-2-frames/M4B.2j/chromium-webgpu-after-rust.png) | 226,689 | 3.6212 | 0 / 0 |
| Chromium WebGL2 | ![Chromium WebGL2 before](m4b-2-frames/M4B.2j/chromium-webgl2-before-ts.png) | ![Chromium WebGL2 after](m4b-2-frames/M4B.2j/chromium-webgl2-after-rust.png) | 225,296 | 3.6229 | 0 / 0 |

## Reproduce

Follow the [package build steps](../../../packages/rust-baker/README.md), then run the checks from
the repository root. The browser board requires installed Playwright engines and native WebKit WebGPU.

```sh
node scripts/check-rust-baker.ts
BAKER_FRAMES="$PWD/frames" pnpm exec playwright test -c packages/rust-baker/tests/playwright.config.ts
```
