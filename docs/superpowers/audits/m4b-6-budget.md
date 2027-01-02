# M4B.6 budget for Modern phase 7

**Draft adopted as a ceiling under D1.** Camera and per-view atmosphere. No preset may raise a setting or increase the cost of an existing frame. These limits grant no permission to spend.

| Tier | CPU ms | GPU ms | GPU bytes | Passes | Smaller passes | Compute groups |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 2.152 | 8.032 | 48173512 | 5 | 0 | 0 |
| Medium | 3.092 | 45.215 | 97501480 | 8 | 14 | 1 |
| High | 5.000 | 85.929 | 167205420 | 9 | 20 | 3 |
| Ultra | 8.820 | 135.120 | 219552684 | 9 | 28 | 3 |

The [M4B.0a baseline](m4b-0-baseline.md) gives the matching viewport limits, target sizes, node measurements and counting rules. CPU and GPU columns are the largest viewport medians of per-frame node sums on the Apple M1 Mac, rounded to 0.001 ms. GPU intervals can overlap. Use the same metric at the gate. GPU bytes are the highest tracked total. K23 freezes the observed pass counts, including existing overruns. Ultra uses the measured ceiling in this note.

Check photo and motion effects separately from the ordinary walk. Include history targets in GPU bytes and verify the less-motion fallback.

## Phase 7 gate status

Windows CPU and Chromium checks for [Station 7](/modern/?station=camera) are complete. The [comparison](m4b-6-upscale.md) records the scale, per-tier texture totals, history reset and software-rendered pictures. The ordinary walk keeps upscaling off. The station, physical exposure and lens comparisons are opt-in. No ceiling changes.

The Apple M1 Phase 7 Gate remains open. Repeat Low, Medium, High and Ultra at 390 × 844, 844 × 390, 768 × 1024, 1024 × 768 and 1280 × 720. Compare each existing view with its own baseline before evaluating the station. Record per-tier timings for off, spatial and each permitted temporal run. Include the two spatial scratch targets and temporal history in their respective totals. Report any overrun. Real phone timings are **owed at the stop**. The physical tablet walkthrough and owner approval are also outstanding.
