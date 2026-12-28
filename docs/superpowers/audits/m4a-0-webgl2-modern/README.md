# Should Modern offer medium on WebGL2?

**Keep low as the WebGL2 ceiling.** Desktop runs show that medium draws all eight routes. The decision requires measurements on every reference phone. These Playwright results on a desktop Mac are **NOT evidence for reference phones**.

[Base f4e2387cae36e9387c506479abfb409ad3e98215](https://github.com/AutomataFramework/AutomataFramework/commit/f4e2387cae36e9387c506479abfb409ad3e98215) and unmerged spike `spike/m4a0r-webgl2-modern-medium` at [abfa1a50822c122c214f973cd1e1c58f3e8d8cd2](https://github.com/AutomataFramework/AutomataFramework/commit/abfa1a50822c122c214f973cd1e1c58f3e8d8cd2). See [§8.1](../../specs/2026-12-27-m4a0-flat-look-splats-surfaces-screen-design.md#81-may-modern-draw-more-than-low-on-webgl2).

## What ran

- Apple M1, macOS 27.0.1, 640 × 360 at DPR 1. WK is Apple WebKit 27.2 (`Apple GPU`), Cr is Chromium 159.0.8154.6 (`ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)`). Both reported exactly `webgl2` with navigator.gpu hidden. The three reference pictures used Apple WebKit 27.2 with `webgpu` verified. No console or page errors.
- One production build of each example from the spike, with the repository's `AUTOMATA_CHARACTERIZE=1` fixed-tick driver. No candidate URL flag. The same build served both tiers. Low keeps the base preset unchanged. New contexts, pages, stages and programs on each cold navigation, no HTTP cache. Browser process and driver caches can persist. Three paired runs in low/medium, medium/low, low/medium order per scene. No retries.
- Select Modern before opening, set quality explicitly and check the active tier and lamp budget on every draw. WebGL2 low has four lights, area exposure and `lowered: []`. Medium runs a plain 16-light loop with `exposure: 'reduction'` already in the preset. Its `lowered` list reports `[{"pass":"clusteredLights","from":true,"to":false,"reason":"WebGL2 supports up to medium without compute."}]`. No exposure change to report at medium. High and ultra cap at medium and report histogram to reduction. WebGPU medium has `lowered: []`. An initial prototype suppressed grid construction but still sampled a placeholder. The corrected WebGL2 fragment programs on both engines loop over the point count without the cluster-mask branch. All measurements and pictures here use the corrected build. The spike changes the A4 low-only test expectations for the tier helper, menu and fitted presets.
- At the Modern day and dusk stations, WebGL2 medium used `pixelRatio: 1.5`, matching low. WebGPU medium kept `pixelRatio: 2`. The example's [modern.json](https://github.com/AutomataFramework/AutomataFramework/blob/abfa1a50822c122c214f973cd1e1c58f3e8d8cd2/packages/examples-3d/modern/public/content/modern.json#L23-L35) sets low to 1.5 and medium to 2. On WebGL2, [`sizeLook()`](https://github.com/AutomataFramework/AutomataFramework/blob/abfa1a50822c122c214f973cd1e1c58f3e8d8cd2/packages/examples-3d/modern/src/main.ts#L38-L43) sets every tier to 1.5 for non-plain looks when the stage connects or the look changes. This example override is absent from `lowered`. The [`modernLook()` fit callback](https://github.com/AutomataFramework/AutomataFramework/blob/abfa1a50822c122c214f973cd1e1c58f3e8d8cd2/packages/3d/src/modern.ts#L42-L56) skips `pixelRatio` when it records pass adjustments.
- The stage's [`fit()`](https://github.com/AutomataFramework/AutomataFramework/blob/abfa1a50822c122c214f973cd1e1c58f3e8d8cd2/packages/3d/src/stage/stage.ts#L214-L228) caps the device pixel ratio at the active tier's setting. At desktop DPR 1 both backends draw 1× the base pixel count. At DPR 3 and full dynamic scale, the 1.5 cap draws 2.25× the base pixels, while 2 draws 4×. The desktop pictures cannot establish visual parity or fill cost at those phone resolutions.
- Seed 20261222. Advance the examples with recorded inputs in 60 animation intervals after 12 draws at tick zero. Modern uses three ticks per draw and Walk at input ticks 0, 54 and 108 (Bay, Hall, Pool, Box). Set the six physical atmospheres directly, including day-outdoors. World uses eight ticks per draw, Walk at 0 and 240 for market to pier and back. Troupe uses eight ticks per draw, Scene at 240, Cue at 120 and 360, Hold two ticks after each cue. This bounded route includes simulation work and compresses game time.
- Dynamic resolution gets stage draw CPU milliseconds through the look's frameTime callback after each route draw. The examples do not enable the optional adaptive clock themselves. Scale is the last reading. Thermal equilibrium remains untested. Floor 0.67. TTFF measures navigation start through a one-pixel readback on the first draw. Build is the sum of synchronous WebGL compileShader, linkProgram and program/shader parameter calls through draw 12. It includes blocking status checks but misses asynchronous driver work. Links count linkProgram calls. GPU bytes use gpuBytes3D at route end, excluding driver allocations. Heap is usedJSHeapSize with precise memory reporting. WebKit exposes no such counter here.

## Frame intervals

Every row has three runs of 60 intervals. Durations give each run in order, in ms. Other cells give the median [minimum–maximum] of three readings, or one value if constant after rounding. Nearest-rank percentiles use each run independently. At 60 samples p99 is the maximum. CPU is the draw-only p95 in ms.

| Browser and route | Tier | Durations (ms) | p50 (ms) | p95 (ms) | p99 (ms) | >33 ms | Scale | CPU |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| WK day | low | 979 / 990 / 990 | 17 | 18 | 24 [19–27] | 0 | 1 | 4 |
| WK day | medium | 983 / 983 / 993 | 17 | 18 [17–18] | 19 [19–20] | 0 | 1 | 5 |
| WK dusk | low | 987 / 1009 / 993 | 17 | 18 [17–18] | 19 [19–26] | 0 | 1 | 4 |
| WK dusk | medium | 983 / 983 / 1005 | 17 | 18 | 19 [19–26] | 0 | 1 | 5 |
| WK night | low | 987 / 984 / 988 | 17 | 18 [17–18] | 19 [19–28] | 0 | 1 | 4 |
| WK night | medium | 1017 / 991 / 992 | 17 | 18 [17–18] | 23 [21–33] | 0 | 1 | 5 |
| WK rain | low | 983 / 990 / 991 | 17 | 18 | 21 [19–23] | 0 | 1 | 4 |
| WK rain | medium | 992 / 986 / 1006 | 17 | 18 | 19 [19–23] | 0 | 1 | 5 |
| WK fog | low | 988 / 987 / 1012 | 17 | 18 [17–19] | 27 [19–29] | 0 | 1 | 4 |
| WK fog | medium | 1011 / 986 / 979 | 17 | 18 | 26 [19–28] | 0 | 1 | 5 |
| WK day-outdoors | low | 989 / 986 / 989 | 17 | 18 | 27 [27–29] | 0 | 1 | 4 |
| WK day-outdoors | medium | 992 / 983 / 984 | 17 | 18 | 21 [20–21] | 0 | 1 | 5 |
| WK world | low | 980 / 990 / 992 | 17 | 17 | 25 [22–25] | 0 | 1 | 7 |
| WK world | medium | 988 / 990 / 983 | 17 | 17 [17–18] | 24 [23–26] | 0 | 1 | 10 |
| WK troupe | low | 1019 / 1022 / 1054 | 17 [16–17] | 21 [20–25] | 38 [37–40] | 2 [2–3] | 1 | 11 [11–12] |
| WK troupe | medium | 1130 / 1065 / 1078 | 17 | 24 [24–29] | 42 [38–47] | 2 [2–3] | 1 | 15 |
| Cr day | low | 983.4 / 984.3 / 983.1 | 16.7 [16.6–16.7] | 17.7 [17.7–18.2] | 18.4 [18.3–18.6] | 0 | 1 | 3.1 [2.9–3.1] |
| Cr day | medium | 988.2 / 982.8 / 984.1 | 16.7 [16.6–16.7] | 18.1 [16.8–18.2] | 18.5 [18.4–18.6] | 0 | 1 | 3.6 [3.6–3.8] |
| Cr dusk | low | 981.2 / 984.7 / 988.7 | 16.7 | 16.9 [16.8–16.9] | 17.5 [17–18.3] | 0 | 1 | 3.2 [3.1–3.3] |
| Cr dusk | medium | 980.3 / 976.9 / 988.2 | 16.7 | 17.9 [17.7–18.1] | 18.6 [18.2–18.7] | 0 | 1 | 3.5 [3.1–3.5] |
| Cr night | low | 984.1 / 979.3 / 987 | 16.3 [16–16.7] | 18.3 [18.2–18.7] | 18.4 [18.3–18.7] | 0 | 1 | 3.1 [3.1–3.2] |
| Cr night | medium | 982.4 / 976.7 / 972.8 | 16.7 [16.6–16.7] | 18.1 [18–18.4] | 18.4 [18.2–18.6] | 0 | 1 | 3.5 [3.5–3.6] |
| Cr rain | low | 987.8 / 983.2 / 979.5 | 16.7 | 18.1 [17.4–18.2] | 18.6 [18.5–18.7] | 0 | 1 | 3.2 [3.1–3.5] |
| Cr rain | medium | 985.4 / 986.5 / 976.2 | 16.6 [16.3–16.7] | 18 [17.3–18.4] | 18.4 [17.3–18.6] | 0 | 1 | 3.4 [3.3–3.7] |
| Cr fog | low | 977.4 / 979.3 / 984.1 | 16.7 [16.6–16.7] | 17.7 [16.9–17.8] | 18.3 [18.2–18.3] | 0 | 1 | 3.2 [2.3–3.2] |
| Cr fog | medium | 982.4 / 973.1 / 988.7 | 16.7 [16.6–16.7] | 17.9 [17.8–18.4] | 18.5 [18.1–18.6] | 0 | 1 | 3.5 [3.5–3.6] |
| Cr day-outdoors | low | 984.1 / 976.9 / 978.8 | 16.6 [16.2–16.7] | 17.6 [17.4–18.3] | 18.5 [17.4–18.7] | 0 | 1 | 3.3 [3.2–3.5] |
| Cr day-outdoors | medium | 980.7 / 980.6 / 984.2 | 16.7 [16.6–16.7] | 17.7 [17–17.8] | 18.5 [18.4–18.6] | 0 | 1 | 3.7 [3.4–3.7] |
| Cr world | low | 989.5 / 985.5 / 982.3 | 16.7 [16.6–16.7] | 18.2 [18.1–18.5] | 18.7 [18.4–18.7] | 0 | 1 | 4 [4–4.1] |
| Cr world | medium | 981 / 987.2 / 985.7 | 16.7 | 16.8 [16.8–18.1] | 16.9 [16.9–18.5] | 0 | 1 | 5.4 [5.2–5.4] |
| Cr troupe | low | 992.1 / 996 / 991.5 | 16.5 [16.3–16.7] | 17.4 [16.8–18.3] | 26.3 [26.2–26.4] | 0 | 1 | 6.9 [6.4–7.5] |
| Cr troupe | medium | 981.6 / 986.9 / 995.7 | 16.6 | 18.3 [18–18.3] | 27.2 [27–27.4] | 0 | 1 | 9.5 [9.3–9.7] |

## Startup and resources

| Browser and route | Tier | TTFF (ms) | Build (ms) | Links | GPU bytes | Heap bytes | Final draws |
| --- | --- | --- | --- | --- | --- | --- | --- |
| WK day | low | 2597 [2568–3695] | 87 [81–429] | 25 | 37241288 | n/a | 63 |
| WK day | medium | 2736 [2699–4062] | 108 [106–1222] | 34 | 54782936 | n/a | 105 |
| WK dusk | low | 2576 [2545–2598] | 84 [79–85] | 25 | 37241288 | n/a | 63 |
| WK dusk | medium | 2710 [2689–2735] | 106 [103–110] | 34 | 54782936 | n/a | 105 |
| WK night | low | 2584 [2549–2613] | 83 [83–84] | 25 | 37241288 | n/a | 63 |
| WK night | medium | 2718 [2697–2741] | 107 [105–108] | 34 | 54782936 | n/a | 105 |
| WK rain | low | 2570 [2562–2574] | 84 [81–87] | 25 | 37241288 | n/a | 63 |
| WK rain | medium | 2723 [2707–2745] | 110 [107–113] | 34 | 54782936 | n/a | 105 |
| WK fog | low | 2578 [2555–2612] | 84 [83–87] | 25 | 37241288 | n/a | 63 |
| WK fog | medium | 2700 [2695–2700] | 106 [105–107] | 34 | 54782936 | n/a | 105 |
| WK day-outdoors | low | 2552 [2551–2570] | 83 [83–85] | 25 | 37241288 | n/a | 63 |
| WK day-outdoors | medium | 2696 [2695–2710] | 109 [107–109] | 34 | 54782936 | n/a | 105 |
| WK world | low | 2507 [2492–3108] | 134 [132–722] | 27 | 42266040 | n/a | 239 |
| WK world | medium | 2535 [2532–3348] | 156 [152–958] | 36 | 60331976 | n/a | 364 |
| WK troupe | low | 2743 [2742–2769] | 94 [90–96] | 26 | 66561696 | n/a | 249 |
| WK troupe | medium | 2805 [2802–2818] | 116 [114–117] | 35 | 84627632 | n/a | 361 |
| Cr day | low | 2278.9 [2275.7–3408.5] | 68.4 [68.2–723.8] | 25 | 37241288 | 229479720 [229223240–231623416] | 63 |
| Cr day | medium | 2317.9 [2314.5–3807.5] | 90.3 [90.2–1586.3] | 34 | 54782936 | 218950736 [218837852–228384364] | 105 |
| Cr dusk | low | 2262.5 [2258.9–2272.8] | 68.7 [67.2–68.8] | 25 | 37241288 | 229503364 [229218080–231639708] | 63 |
| Cr dusk | medium | 2306.2 [2298.6–2336.5] | 89 [89–89.9] | 34 | 54782936 | 218851300 [218825488–220987792] | 105 |
| Cr night | low | 2250 [2244.1–2308.5] | 67.6 [67.2–68.8] | 25 | 37241288 | 229601620 [229126836–235403836] | 63 |
| Cr night | medium | 2290 [2287.1–2301.9] | 88.8 [88.4–93] | 34 | 54782936 | 218832720 [216699692–226255884] | 105 |
| Cr rain | low | 2242.7 [2240.3–2276.2] | 66.7 [66.5–66.8] | 25 | 37241288 | 229224316 [229151276–235412164] | 63 |
| Cr rain | medium | 2293.7 [2164.4–2312.6] | 90.3 [89.9–91] | 34 | 54782936 | 223785988 [219292712–223849436] | 105 |
| Cr fog | low | 2281.3 [2260.3–2288.2] | 68.1 [67.9–68.3] | 25 | 37241288 | 229131808 [225963528–230708452] | 63 |
| Cr fog | medium | 2319.9 [2157.1–2329.6] | 89.1 [89–93.7] | 34 | 54782936 | 218827472 [218818884–233902452] | 105 |
| Cr day-outdoors | low | 2250.1 [2245–2267.8] | 67.9 [67.4–68.1] | 25 | 37241288 | 235416864 [208998884–235421636] | 63 |
| Cr day-outdoors | medium | 2300.2 [2237.8–2319] | 89.6 [89.3–89.9] | 34 | 54782936 | 218825684 [218813004–226302608] | 105 |
| Cr world | low | 2272.2 [2265.2–2898.3] | 107.5 [106.8–773.6] | 27 | 42266040 | 198877631 [197307145–201547645] | 239 |
| Cr world | medium | 2293.6 [2144.1–3109.8] | 127.1 [127–1018] | 36 | 60331976 | 188904402 [185139796–202510855] | 364 |
| Cr troupe | low | 2352.7 [2327.9–2360.1] | 73.8 [73.3–74] | 26 | 66561696 | 246611722 [246348350–265243750] | 249 |
| Cr troupe | medium | 2393.9 [2374.4–2416] | 98.6 [98.5–99.5] | 35 | 84627632 | 256733985 [251814097–256748961] | 361 |

## Fixed stations

Capture the canvas after the twelfth manual updateFrame and draw at tick zero. No reduced-motion override. Keep the example's own jitter setting. Day and dusk show Bay, World shows the market start. The two differences per station use the same WebKit engine. Count pixels where any absolute RGB channel difference exceeds 16. Mean absolute difference averages all RGB bytes. Alpha stays 255. The maps multiply each absolute channel difference by eight and clamp at 255.

| Station | Pair | Largest byte | Pixels >16 | % >16 | Mean absolute byte |
| --- | --- | --- | --- | --- | --- |
| day | webgl2_medium / webgpu_medium | 2 | 0 | 0 | 0.0012282986111111112 |
| day | webgl2_low / webgl2_medium | 99 | 7424 | 3.2222222222222223 | 1.0450231481481482 |
| dusk | webgl2_medium / webgpu_medium | 3 | 0 | 0 | 0.0006322337962962963 |
| dusk | webgl2_low / webgl2_medium | 92 | 6547 | 2.841579861111111 | 0.7475708912037037 |
| world | webgl2_medium / webgpu_medium | 36 | 9 | 0.00390625 | 0.006345486111111111 |
| world | webgl2_low / webgl2_medium | 114 | 4572 | 1.984375 | 2.1373596643518518 |

## What limited the runs

- Neither engine dropped below scale 1 in any run. There is no fill-bound signal at 640 × 360. Draw CPU time alone drives this feedback, so a busy GPU can escape it. Modern and World sit close to display cadence. Their small p95 differences do not isolate a draw or fill bottleneck.
- Troupe shows the clearest draw-side pressure on WebKit. The final scene goes from 249 to 361 draws, draw CPU p95 from 11 to 15 ms and frame p95 from 21 to 24 ms. Scale holds and the runs include the ensemble switch. This suggests a draw-bound workload, though simulation shares the same interval. Chromium moves from 6.9 to 9.5 ms of draw CPU p95 and 17.4 to 18.3 ms of frame p95. Its run ranges overlap.
- Program builds limit first use more than steady play. The first day loads cost 429 → 1,222 ms on WebKit and 723.8 → 1,586.3 ms on Chromium, both over 2×. Median medium/low ratios across routes range from 1.164 to 1.313 on WebKit and 1.182 to 1.354 on Chromium. A fresh page cannot clear driver caches. Keep the first-load spikes in view even though the medians look comfortable.
- Medium adds 17,541,648 tracked bytes in Modern and 18,065,936 in World and Troupe. At DPR 1 the WebGL2 medium pictures track WebGPU much more closely than low. Only nine pixels across all three medium comparisons cross the 16-level threshold. These stations do not stress a scene with all 16 lamps lit.

The external capture packet holds 15 PNGs in `webgl2-modern/`, including both 8× difference maps per station. The shared `manifest.json` has SHA-256 `813825a1b803b5e89e67299e7f5f74de6c6c4f5a9d52b82d9cd27112508fc5fe`.

## OWED on real reference phones

Use each A-21 reference phone in its own browser on WebGL2 with `automata dev --lan` and `develop.monitors` over `Remote`. Keep the device off charger at fixed brightness. Cold-start each of three 60 s runs per route and tier on the same build in the same session. Record median and spread of frame p50/p95/p99, frames over 33 ms, settled dynamic scale, TTFF, program build time, GPU bytes, JS heap and lowered passes. Repeat the stations and classify fill, draw and build cost. Run ten minutes for heat and compare p95 in minutes 9–10 with minutes 1–2.

At the Modern day and dusk stations, record device DPR, configured `pixelRatio`, actual canvas dimensions and settled scale. Compare WebGL2 medium at 1.5 and 2 against WebGPU medium at 2 where available. Check picture detail and measure fill cost at both caps.

Every phone must reach p95 ≤16.7 ms, scale ≥ minimumScale + 0.1, build time ≤2× low and heat growth ≤15%. All four phone gates remain open. Keep the spike unmerged. The next owner decision is whether to schedule the device pass. A promotion PR must either raise WebGL2 medium to `pixelRatio: 2` and measure 4× fill on a DPR 3 phone, or keep 1.5 and report the cap in `lowered`.
