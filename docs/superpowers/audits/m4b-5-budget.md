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

At `M4B.5e`, add the phase 6 station to `/modern/` and repeat the four-tier walkthrough at all five viewports. Compare each existing view with its own baseline before evaluating the new station. Report any overrun. Physical reference phone and tablet measurements and the owner's approval remain owed at the stop.

## M4B.5e Station 6

Open `/modern/?station=lighting` to see the window portals, masked spot, panel light, static, soft and capsule shadows, mirror and still water. Compare `&shafts=off` with the half-size screen pass. It samples the sun shadow 16 times per pixel, or 32 at Ultra. With `&fog=froxel` on a supported renderer, the trace records `froxel` and the screen march is skipped. All presets leave shafts off.

Windows CPU functional checks are complete. The [WebGPU](m4b-5-frames/M4B.5e/webgpu-station-6.png) and [WebGL2](m4b-5-frames/M4B.5e/webgl2-station-6.png) captures are provisional. The off frames match their baselines byte for byte. Browser viewport captures document layout only.

**Phase 6 gate pending.** Repeat the walkthrough on the Apple M1 Mac at all four tiers and five viewports. Compare existing views with their baselines first, then measure Station 6. Report atlas steps separately, the mirror at its own tier, the shaft pass and any overrun. Physical phone and tablet measurements and owner approval remain due.
