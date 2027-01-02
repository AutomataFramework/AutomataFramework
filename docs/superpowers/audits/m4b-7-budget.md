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

The Apple M1 four-tier × five-viewport walkthrough remains due at the Mac M1 Phase 8 Gate. Compare each existing view with its own baseline before evaluating the new station. Report any overrun. Physical reference phone and tablet measurements and the owner's approval remain owed at the stop.
