# M4B.5 budget for Modern phase 6

**Draft adopted as a ceiling under D1.** Lights, shadows, mirrors and shafts. No preset may raise a setting or increase the cost of an existing frame. These limits grant no permission to spend.

| Tier | CPU ms | GPU ms | GPU bytes | Passes | Smaller passes | Compute groups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 2.152 | 8.032 | 48173512 | 5 | 0 | 0 |
| Medium | 3.092 | 45.215 | 97501480 | 8 | 14 | 1 |
| High | 5.000 | 85.929 | 167205420 | 9 | 20 | 3 |
| Ultra | 8.820 | 135.120 | 219552684 | 9 | 28 | 3 |

The [M4B.0a baseline](m4b-0-baseline.md) gives the matching viewport limits, target sizes, node measurements and counting rules. CPU and GPU columns are the largest viewport medians of per-frame node sums on the Apple M1 Mac, rounded to 0.001 ms. GPU intervals can overlap. Use the same metric at the gate. GPU bytes are the highest tracked total. K23 freezes the observed pass counts, including existing overruns. Ultra uses the measured ceiling in this note.

Report shadow atlas steps separately. Count the mirror view at its own tier and measure the shafts pass when enabled.

Compare each existing view with its own baseline before evaluating Station 6. Report any overrun.

## M4B.5e Station 6

Open `/modern/?station=lighting` to see the window portals, masked spot, panel light, static, soft and capsule shadows, mirror and still water. Compare `&shafts=off` with the half-size screen pass. It samples the sun shadow 16 times per pixel, or 32 at Ultra. With `&fog=froxel` on a supported renderer, the trace records `froxel` and the screen march is skipped. All presets leave shafts off.

Windows CPU functional checks are complete. The [WebGPU](m4b-5-frames/M4B.5e/webgpu-station-6.png) and [WebGL2](m4b-5-frames/M4B.5e/webgl2-station-6.png) captures are provisional. The off frames match their baselines byte for byte. Browser viewport captures document layout only.

## Phase 6 walkthrough on M1

At `4e713ecc`, the walkthrough retained 2,400 frames across four tiers and five viewports. Memory returned to baseline in 20/20 pairs. Day exceeded the tier ceilings in 8/20 pairs and Station 6 in 18/20. The browser sweeps passed 129/131 checks. The two failures are documented under RST-87 and predate #882. All 196/196 raw RGBA hashes and 693/693 checksums matched.

### Revision 3 at `190ea209`

The delta passed 10/10 browser tests and 647/647 focused unit tests. Both decoders confirmed 44/44 opaque PNGs and all 134/134 checksums matched. No `null.targets` errors occurred.

Before renderer recovery, a live switch in Auto mode went from Ultra to Low. Follow up on that transition separately. After recovery, native Metal matched Low, Medium, High, Ultra and Low with 0, 16, 16, 32 and 0 march steps. Teardown left no buffers or textures.

Independent visual review found no blocking defects. The delta did not repeat the full timing walkthrough. Physical phone and tablet timings and the owner's Gate 1 review remain open.
