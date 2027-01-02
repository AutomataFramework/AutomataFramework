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

### Station 7 gate at r5

On the baseline machine, 178 of 178 unit tests, 10 of 10 browser tests and 10 of 10 native Metal captures passed with zero retries. Independent visual review passed.

- At f/1.4 the grey wedge on the watchman fell to zero pixels in WebKit, Chromium and native Metal. After eroding the watchman mask by three pixels, the 99th percentile of the difference from sharp was at most 1/255. The mean difference was 0.10 channel levels.
- At f/8 the pillar probes at (296, 0) and (983, 0) each differed from sharp by one level. From one to seven pixels inside each pillar, the difference stayed within two RGB levels on every row. The single outer column on each side (x = 297 and x = 982) blends with the sky and differed by up to about 21 levels, down from 68–93.
- Background lamp blur at f/1.4 exceeded 4.11 times the blur at f/8. Bright lamp area grew from 1,366 pixels in the sharp view to 1,742 at f/8 and 4,183 at f/1.4.
- All 433 checksums matched. Two decoders verified all 312 PNGs. Minimum alpha was 255 and no magenta pixels were present.

Physical phone and tablet measurements and Owner Gate 1 remain open. Compare each view with its own baseline across all four tiers at 390 × 844, 844 × 390, 768 × 1024, 1024 × 768 and 1280 × 720. Record timings with reconstruction off, with spatial reconstruction and with temporal reconstruction where supported. Include both spatial scratch targets and temporal history in the respective totals. Report any overrun.
