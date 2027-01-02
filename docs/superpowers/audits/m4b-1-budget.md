# M4B.1 budget for Modern phase 2

**Draft adopted as a ceiling under D1.** Sky, fog, clouds and weather. No preset may raise a setting or increase the cost of an existing frame. These limits grant no permission to spend.

| Tier | CPU ms | GPU ms | GPU bytes | Passes | Smaller passes | Compute groups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 2.152 | 8.032 | 48173512 | 5 | 0 | 0 |
| Medium | 3.092 | 45.215 | 97501480 | 8 | 14 | 1 |
| High | 5.000 | 85.929 | 167205420 | 9 | 20 | 3 |
| Ultra | 8.820 | 135.120 | 219552684 | 9 | 28 | 3 |

The [M4B.0a baseline](m4b-0-baseline.md) gives the matching viewport limits, target sizes, node measurements and counting rules. CPU and GPU columns are the largest viewport medians of per-frame node sums on the Apple M1 Mac, rounded to 0.001 ms. GPU intervals can overlap. Use the same metric at the gate. GPU bytes are the highest tracked total. K23 freezes the observed pass counts, including existing overruns. Ultra uses the measured ceiling in this note.

Keep scattering, froxel fog, cloud layers and weather opt-in. Count shared atmosphere work once per submitting node.

At `M4B.1f`, add the phase 2 station to `/modern/` and repeat the four-tier walkthrough at all five viewports. Compare each existing view with its own baseline before evaluating the new station. Report any overrun. Physical reference phone and tablet measurements and the owner's approval remain owed at the stop.

The [M4B.1f measurements](m4b-1-weather.md) record the Day and Station 2 results, overruns and remaining reference checks. The gate remains open.
