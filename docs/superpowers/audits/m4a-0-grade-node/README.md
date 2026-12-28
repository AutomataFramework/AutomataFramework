# Should 3D grading become a separate node?

**Keep grading in the four existing tone passes.** 19 of 23 stills exceed the p99 ΔE₀₀ limit of 0.5. GPU allocations exceed one additional half-float picture at the grade input size in 7 cases. Filter ordering works, but two independent requirements fail. These desktop Mac Playwright measurements are **NOT evidence for reference phones**.

[Base f4e2387cae36e9387c506479abfb409ad3e98215](https://github.com/AutomataFramework/AutomataFramework/commit/f4e2387cae36e9387c506479abfb409ad3e98215) and unmerged spike `spike/m4a0r-3d-grade-node` at [e0cf116bbd839ca87903c8dea702580558b430b9](https://github.com/AutomataFramework/AutomataFramework/commit/e0cf116bbd839ca87903c8dea702580558b430b9). See [§8.2](../../specs/2026-12-27-m4a0-flat-look-splats-surfaces-screen-design.md#82-does-the-grade-of-3d-become-a-node-of-its-own).

## Experiment

Modern forward surfaces, bloom composition, late cards and the Vintage screen retain exposure, temperature, tint and the curve. A scene step named `filter:grade` reads a toned RGBA16F image. It applies brilliance, contrast, highlights, shadows, whites, blacks, vibrance, saturation, lift, gamma, gain, vignette, grain, sharpness and deband. It uses the existing grade shader with neutral exposure and white balance and no second curve.

- Apple M1, macOS 27.0.1, Playwright Chromium 159.0.8154.6, `webgpu` on both sides, default fixture launch (google swiftshader). Fresh page per capture, alternating which side went first. The [mix generator](../../../../packages/3d/tests/fixtures/mixes/mixes.ts) identifies 12 retro (Vintage) and 11 physical (Modern) rows. The 22 plain rows do not use these passes.
- The [q2 fixture](../../../../packages/3d/tests/fixtures/mixes/page.ts) used a zero clock, seed 20261227, settled weather, station 2, 1280 × 720, DPR 1, `frameAutoUpdate = false` and one `updateFrame()` before each of 12 draws. Copy the canvas on draw 12. Both bundles used the same instrumentation. 23/23 baseline RGBA hashes matched the [archived q2 captures](../m4a-0-frames/q2/README.md). The palette snapped still-34 to exactly the same four distinct RGBA colours on both sides. A preliminary check for more than ten distinct byte values flagged that case incorrectly. Both have eight byte values, four colours and nonuniform pixels. All frames drew geometry with the requested lighting and atmosphere, opaque alpha and no page or console errors.
- Compare all 921,600 pixels, including exact matches. Decode sRGB, convert to D65 XYZ and CIELAB, then evaluate CIEDE2000 with unit weights and the nearest-rank p99. The calculation checked all 34 [Sharma, Wu and Dalal test pairs](https://hajim.rochester.edu/ece/sites/gsharma/ciede2000/) before reading the frames. Maximum error against the four-decimal values was 0.000049498977271467126. Count a pixel once if any RGB byte differs. Byte max is the largest absolute channel difference.

## All q2 pairs

Filter names follow the fixture. Both paletteSnap and crt follow grade. Worst p99 by family was still-01 (1.009) for Vintage and still-15 (25.936) for Modern.

| Still | Lighting | Tier | Atmosphere | Filters | Byte max | Pixels changed | % changed | ΔE₀₀ mean | p99 | Max |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| still-01 | retro | low | day-outdoors | grade | 6 | 170927 | 18.546766493055557 | 0.11353273355430109 | 1.0092176007652915 | 2.122297003862309 |
| still-03 | physical | high | day-outdoors | grade | 12 | 174885 | 18.976236979166668 | 0.24864351602642656 | 2.454041789712386 | 5.7532836501597275 |
| still-06 | retro | medium | day | crt | 10 | 20881 | 2.2657335069444446 | 0.012418428053669486 | 0.5457294698983401 | 3.0881149564953985 |
| still-08 | physical | ultra | day | grade | 13 | 210931 | 22.88747829861111 | 0.1737236870486837 | 2.0779746494274995 | 5.104872372055767 |
| still-09 | physical | low | dusk | grade | 75 | 909038 | 98.63693576388889 | 2.235884417084983 | 4.320945386585948 | 23.899105398093187 |
| still-12 | retro | ultra | dusk | crt | 4 | 97878 | 10.620442708333334 | 0.05997468097154103 | 0.8657137292126822 | 2.649146279967515 |
| still-15 | physical | high | fog | paletteSnap | 82 | 371202 | 40.277994791666664 | 6.490684024780393 | 25.936132658026047 | 29.50449227474368 |
| still-16 | retro | ultra | fog | grade | 9 | 47345 | 5.137261284722222 | 0.03922538730577277 | 0.907870597376605 | 3.0170045007186284 |
| still-19 | retro | high | night | grade | 2 | 44601 | 4.839518229166667 | 0.03486580174442761 | 0.9488277793737849 | 1.8471181680352697 |
| still-20 | physical | ultra | night | grade | 18 | 921600 | 100 | 3.466104720844383 | 5.031244054141863 | 5.388948521699673 |
| still-21 | physical | low | rain | grade | 29 | 921597 | 99.99967447916667 | 3.430507398344637 | 5.886831462540786 | 8.952348502552802 |
| still-24 | retro | ultra | rain | crt | 4 | 69159 | 7.504231770833333 | 0.04408377480176588 | 0.7966565752536168 | 2.3417064180750025 |
| still-25 | retro | low | vintage-day | grade | 8 | 33079 | 3.5893012152777777 | 0.01900936457835983 | 0.5976078450254979 | 3.1111505703935727 |
| still-28 | physical | ultra | vintage-day | paletteSnap | 122 | 13072 | 1.4184027777777777 | 0.26533614046574794 | 14.206554088545573 | 39.32835789114155 |
| still-30 | physical | medium | vintage-dusk | crt | 25 | 167940 | 18.22265625 | 0.33113139049315293 | 4.123058653971925 | 9.43868362743856 |
| still-32 | retro | ultra | vintage-dusk | grade | 6 | 171196 | 18.57595486111111 | 0.083894682821516 | 0.8478274103329878 | 2.0486203021180525 |
| still-33 | retro | low | vintage-fog | crt | 10 | 18081 | 1.9619140625 | 0.01089063667963655 | 0.4289497109293985 | 2.7134391411866488 |
| still-34 | physical | medium | vintage-fog | paletteSnap | 56 | 17360 | 1.8836805555555556 | 0.40627379157400356 | 24.3979057372589 | 24.3979057372589 |
| still-37 | physical | low | vintage-night | crt | 9 | 277034 | 30.06011284722222 | 0.13670188410496734 | 0.8794466442654482 | 3.141688227494983 |
| still-39 | retro | high | vintage-night | grade | 3 | 3210 | 0.3483072916666667 | 0.001831775593952637 | 0 | 1.2680897876397634 |
| still-42 | retro | medium | vintage-rain | grade | 7 | 11623 | 1.2611762152777777 | 0.007399185089832364 | 0.4108239490379148 | 2.3376721569654637 |
| still-44 | physical | ultra | vintage-rain | paletteSnap | 56 | 10332 | 1.12109375 | 0.1877700735965287 | 8.646193633839957 | 24.3979057372589 |
| still-45 | retro | ultra | vintage-rain | paletteSnap | 82 | 2028 | 0.22005208333333334 | 0.03710859625645999 | 0 | 29.50449227474368 |

## Programs and memory

The Chromium [shader inventory](../../../../scripts/characterization/inventory.ts) built WebGPU then WebGL2. The base matched all 2,014 entries of `shaders-m4a-0.snap` in order. The spike recorded 2,014 (delta 0), with 212 records differing from the base (106 per backend). The inventory already enumerates grade variants. It counts fixed program choices and formats, so an extra live pass need not add a record. Every fixture pair added one live pipeline creation call.

Build time sums the observed shader-module and render/compute pipeline creation calls, including promise completion for asynchronous calls. This is API time. Overlap, driver caches and deferred compilation limit its use as a wall clock. Across the 23 captures the medians were 1051.2 ms and 1043.2 ms. The median paired change was -8.4 ms. These single observations per still include startup noise. Some fixture captures overlapped local build or test work. The separate hardware run below had no such overlap.

| Still | Grade input | Base GPU bytes | Node GPU bytes | Δ bytes | Base build ms | Node build ms | Δ ms | Base pipelines | Node pipelines |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 01 | 1280×720 | 15776408 | 23149208 | 7372800 | 1069.7 | 1034.1 | -35.6 | 24 | 25 |
| 03 | 1280×720 | 132695012 | 143754212 | 11059200 | 1051.2 | 1086.7 | 35.5 | 39 | 40 |
| 06 | 1280×720 | 27884160 | 35256960 | 7372800 | 1052 | 1052.5 | 0.5 | 24 | 25 |
| 08 | 1280×720 | 99805948 | 107178748 | 7372800 | 1050.8 | 1040.9 | -9.9 | 38 | 39 |
| 09 | 1280×720 | 24328832 | 35388032 | 11059200 | 1242.1 | 1341.5 | 99.4 | 23 | 24 |
| 12 | 1280×720 | 20384412 | 27757212 | 7372800 | 1048.1 | 1040.8 | -7.3 | 26 | 27 |
| 15 | 1280×720 | 131646460 | 139019260 | 7372800 | 1142 | 1407.9 | 265.9 | 39 | 40 |
| 16 | 1280×720 | 31570560 | 38943360 | 7372800 | 1047.9 | 1042 | -5.9 | 25 | 26 |
| 19 | 1280×720 | 16006808 | 23379608 | 7372800 | 1293.8 | 1275.8 | -18 | 25 | 26 |
| 20 | 1280×720 | 100854500 | 108227300 | 7372800 | 1432.7 | 1410.5 | -22.2 | 38 | 39 |
| 21 | 1280×720 | 14985880 | 23280280 | 8294400 | 1171.6 | 1039.6 | -132 | 23 | 24 |
| 24 | 1280×720 | 20384412 | 27757212 | 7372800 | 1050.2 | 1071.3 | 21.1 | 27 | 28 |
| 25 | 1280×720 | 27884160 | 35256960 | 7372800 | 1048.9 | 1040.5 | -8.4 | 24 | 25 |
| 28 | 640×360 | 99932900 | 102697700 | 2764800 | 1045 | 1031.9 | -13.1 | 40 | 41 |
| 30 | 1280×720 | 80664056 | 91723256 | 11059200 | 1056.9 | 1042.3 | -14.6 | 35 | 36 |
| 32 | 1280×720 | 16698012 | 24070812 | 7372800 | 1052.7 | 1038.6 | -14.1 | 25 | 26 |
| 33 | 1280×720 | 31570560 | 38943360 | 7372800 | 1048 | 1070.6 | 22.6 | 25 | 26 |
| 34 | 640×360 | 30160608 | 32003808 | 1843200 | 1047.7 | 1027.4 | -20.3 | 34 | 35 |
| 37 | 1280×720 | 18672280 | 26966680 | 8294400 | 1058.2 | 1043.2 | -15 | 24 | 25 |
| 39 | 1280×720 | 28805760 | 36178560 | 7372800 | 1058.9 | 1043.5 | -15.4 | 25 | 26 |
| 42 | 1280×720 | 23149212 | 30522012 | 7372800 | 1047.6 | 1041.8 | -5.8 | 24 | 25 |
| 44 | 640×360 | 98884348 | 101649148 | 2764800 | 1049.8 | 1044.8 | -5 | 40 | 41 |
| 45 | 640×360 | 14854812 | 16698012 | 1843200 | 1048 | 1051.3 | 3.3 | 27 | 28 |

Read `gpuBytes3D()` after draw 12. Inspected texture descriptions and Three texture types. The old RGBA8 screen (1009) becomes RGBA16F (HalfFloatType, 1016) and the grade output is RGBA8. Together they add eight bytes per pixel when those are the only changes. That is 7,372,800 bytes at 1280 × 720 or 1,843,200 at 640 × 360. A scene filter such as paletteSnap can keep the picture at grid resolution. Modern low must also widen its forward colour buffer before fast anti-aliasing. With edges the toned intermediate before outlines must stay float too. Each widened RGBA8 image costs another four bytes per pixel at its own resolution. The over-budget rows are 03, 09, 21, 28, 30, 37, 44. Even using 7,372,800 bytes as a flat ceiling, 5 rows exceed it. This measures tracked allocations, excluding driver-private storage.

## Low on desktop hardware

A separate full Chromium run used `webgpu` (apple metal-3) for the same six low cases. Each fresh page drew the same 12 warm-up frames, then 48 successive animation-frame intervals at the fixed pose. Times are ms. Each triple gives p50 / p95 / mean. The median of the six p50 changes was 0 ms. The display cadence and one short sample per side cannot resolve a 0.3 ms phone budget. Build columns use the same pipeline timing method as above on the hardware adapter. The first node build on still-01 took 1,292.2 ms against 207.8 ms on the base. Every other low node build fell below 184 ms. That first-use outlier makes a build-time gain inconclusive.

| Still | Lighting | Base | Node | Δ p50 | Δ p95 | Base build | Node build |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 01 | retro | 16.7 / 17.1 / 16.133 | 16.7 / 17.1 / 16.238 | 0 | 0 | 207.8 | 1292.2 |
| 09 | physical | 16.7 / 18 / 16.065 | 16.6 / 17.3 / 16.329 | -0.1 | -0.7 | 185.5 | 183.5 |
| 21 | physical | 16.7 / 17.2 / 16.083 | 16.7 / 17.9 / 16.271 | 0 | 0.7 | 184.4 | 181.7 |
| 25 | retro | 16.7 / 17.7 / 16.35 | 16.7 / 17.3 / 16.162 | 0 | -0.4 | 186.3 | 180.2 |
| 33 | retro | 16.7 / 16.9 / 16.25 | 16.7 / 18.2 / 16.098 | 0 | 1.3 | 185.8 | 182.1 |
| 37 | physical | 16.6 / 17.9 / 16.285 | 16.7 / 17.2 / 16.135 | 0.1 | -0.7 | 185.7 | 182.6 |

## Filter order and limits

Both orders use still-09 with grade contrast 0.5 and a colour matrix with rows [0.8, 0.1, 0, 0], [0.05, 0.9, 0, 0] and [0, 0.2, 0.7, 0.1].

| Comparison | Pixels changed | Byte max | ΔE₀₀ mean | p99 | What it measures |
| --- | --- | --- | --- | --- | --- |
| Matrix → grade (`before`), base vs candidate | 921,600 | 72 | 8.20 | 14.83 | Node drift plus the change in effective order |
| Grade → matrix (`after`), base vs candidate | 834,973 | 78 | 3.43 | 7.21 | Node drift with the same effective order |
| Base, `before` vs `after` | 0 | 0 | 0 | 0 | The tone pass always grades first |
| Candidate, `before` vs `after` | 921,600 | 27 | 6.51 | 11.55 | The filter-order effect alone |

The spike traced `filter:matrix → filter:grade` and the reverse in authored order. The matrix output before grade was float. The two orderings used 42,760,832 and 39,074,432 tracked bytes respectively on the spike, versus 28,015,232 for each on the base. The [CLI test](../../../../packages/tools/tests/features/check/looks.test.ts) still emitted the note for a preceding scene filter and no such note for CRT. The spike leaves the CLI alone. Retire that note only if the ordered node ships.

## Why the pictures change

The candidate for still-15 looks darker and cooler. Both images use the same 15 `automata56` swatches, but 40.3% of pixels switch swatches. The bright floor in the fog turns a darker lavender-grey and the rust-coloured box turns dark purple.

Palette snapping amplifies drift that already occurs in the grade node. Even without palette snapping, 99–100% of pixels change in three Modern grade-only frames, rounded to whole percentages. The p99 ΔE₀₀ reaches 4.32 on still-09, 5.03 on still-20 and 5.89 on still-21.

The node applies luminance-based levels, lift, gamma and gain after the ACES curve and square root. The original shader applies them before that curve. On the HDR path, sharpening moves from before bloom composition to after it. On the low path, grading moves past FXAA. Where ink outlines are enabled, the node grades those edges too. Float storage avoids an eight-bit round trip but cannot preserve the original order. The extra full-screen read and write add bandwidth cost. This test cannot isolate GPU fill from submission or display pacing.

The external capture packet holds 26 PNGs in `grade-node/`. Eight triplets cover the worst p99 and worst single pixel per family, grade-only stills 39 and 08, and both matrix orders. Each triplet includes a base frame, a candidate frame and an absolute RGB difference map multiplied by eight and clamped to 255. Two more maps compare the orders within each version. The base map is black. The shared `manifest.json` has SHA-256 `813825a1b803b5e89e67299e7f5f74de6c6c4f5a9d52b82d9cd27112508fc5fe`.

## OWED on real reference phones

Use `automata dev --lan` and `develop.monitors` over `Remote` on every A-21 phone in its own browser. Keep brightness fixed, unplug the device and cold-start three paired 60 s low runs per case. Record frame p50/p95/p99, frames over 33 ms, scale, TTFF, build time, GPU bytes and JS heap. Compare minutes 9–10 with 1–2 over ten minutes. The ≤+0.3 ms per-frame gate is unmeasured. Even a pass would leave the image and memory failures.

Keep this spike unmerged and preserve the ordering note. The smallest owner decision is whether pre-grade scene filters justify a different design that preserves the existing order of colour operations.
