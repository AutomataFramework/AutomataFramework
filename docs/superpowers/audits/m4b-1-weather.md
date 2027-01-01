# M4B.1f Phase 2 measurements

**Gate open.** The Day walkthrough kept the frozen pass counts and draw counts. Station 2 exceeded the compute ceiling by one group on Medium, High and Ultra. It also exceeded the tracked memory ceiling on every tier. Keep the [draft ceilings](m4b-1-budget.md) unchanged.

## Method and limits

Measured on 2027-01-01 from the implementation based on `fbd52bb549c410758bbe29a790acfde39b3e2ce3`. The host used native WebGPU on integrated RDNA 2 graphics, touch input, a device scale factor of 1 and the browser build used for the [frame inventory](../../../tests/characterization/frames-unify.snap). These are desktop viewport measurements. The [original baseline](m4b-0-baseline.md) used different hardware. Other verification jobs shared this host during capture.

Use the baseline procedure with the compiled gallery. Start each viewport and tier on a fresh page, hold the selected tier and check it on every sample. Keep the mesh figure. In Day, walk through Bay, Hall, Pool and Box. In a separate run open `/modern/?station=weather` with the initial switches. Allow at least 22 consecutive settled draws per stop and keep the last 15. Resolve GPU timestamps before advancing to the next draw. The 20 Day walks yielded 1,200 frames and the 20 weather stops yielded 300. All had forward draws and finite node totals. One automatic icon request returned 404.

Each row reports the medians of the per-frame CPU and GPU node sums, the maximum tracked GPU bytes and the draw count. GPU intervals can overlap. The sums cannot establish elapsed frame time. **Bold** values exceed the corresponding viewport and tier in the original Day walkthrough.

Compare Day first. All 20 CPU and memory values and seven GPU values exceeded the matching baseline. The current shell gave the renderer 62 extra rows at 390 by 844 and 30 extra rows at the other four sizes. The target and host differences prevent attributing those changes to weather. A repeat on the reference computer at identical target sizes, physical reference phone and tablet measurements, and owner approval remain outstanding.

Station 2 exceeded all 20 CPU and memory values and 11 GPU values. Compared with Day on this same host and target, the station added 64 bytes on Low, 4,444,304 on Medium, 31,688,400 to 32,245,904 on High and 31,699,664 to 32,257,168 on Ultra.

## Submissions

Count each submitting node once for compute. The shared atmosphere node runs several steps within that group. The trace totals below include each step and each shadow view. The precipitation draws share the existing late card pass.

| Tier | Day passes / smaller / groups | Station 2 passes / smaller / groups | Day trace steps | Station 2 trace steps | Atmosphere steps | Day / station draws |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Low | 5 / 0 / 0 | 5 / 0 / 0 | 6 | 6 | 0 | 63 / 65 |
| Medium | 8 / 14 / 1 | 8 / 14 / 2 | 25 | 28 | 3 | 106 / 109 |
| High | 9 / 20 / 3 | 9 / 20 / 4 | 41 | 48 | 7 | 236 / 239 |
| Ultra | 9 / 28 / 3 | 9 / 28 / 4 | 50 | 57 | 7 | 271 / 274 |

## Viewport measurements

### Day

| Tier | Viewport | Baseline target | Measured target | CPU ms | GPU ms | GPU bytes | Draws |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 390×844 | 390×696 | 390×758 | **7.600** | **8.661** | **38623512** | 63 |
| Low | 844×390 | 844×274 | 844×304 | **6.400** | **8.740** | **37842632** | 63 |
| Low | 768×1024 | 768×908 | 768×938 | **6.750** | **10.320** | **47118792** | 63 |
| Low | 1024×768 | 1024×652 | 1024×682 | **9.300** | **15.295** | **46678472** | 63 |
| Low | 1280×720 | 1280×604 | 1280×634 | **7.500** | **11.386** | **48941512** | 63 |
| Medium | 390×844 | 390×696 | 390×758 | **14.400** | **16.454** | **60020920** | 106 |
| Medium | 844×390 | 844×274 | 844×304 | **12.000** | 13.878 | **56950824** | 106 |
| Medium | 768×1024 | 768×908 | 768×938 | **17.150** | 24.286 | **93361448** | 106 |
| Medium | 1024×768 | 1024×652 | 1024×682 | **14.600** | 17.318 | **91633960** | 106 |
| Medium | 1280×720 | 1280×604 | 1280×634 | **16.750** | 20.652 | **100517160** | 106 |
| High | 390×844 | 390×696 | 390×758 | **30.000** | **27.869** | **123933676** | 236 |
| High | 844×390 | 844×274 | 844×304 | **29.900** | 26.206 | **120391180** | 236 |
| High | 768×1024 | 768×908 | 768×938 | **23.650** | 22.086 | **162425900** | 236 |
| High | 1024×768 | 1024×652 | 1024×682 | **16.600** | 16.495 | **160431660** | 236 |
| High | 1280×720 | 1280×604 | 1280×634 | **23.700** | 30.365 | **170687020** | 236 |
| Ultra | 390×844 | 390×696 | 390×758 | **50.900** | 49.400 | **164802380** | 271 |
| Ultra | 844×390 | 844×274 | 844×304 | **43.000** | 37.491 | **160321708** | 271 |
| Ultra | 768×1024 | 768×908 | 768×938 | **43.500** | 43.715 | **213505452** | 271 |
| Ultra | 1024×768 | 1024×652 | 1024×682 | **47.100** | 45.820 | **210981932** | 271 |
| Ultra | 1280×720 | 1280×604 | 1280×634 | **45.750** | 46.285 | **223957804** | 271 |

### Station 2

| Tier | Viewport | Baseline target | Measured target | CPU ms | GPU ms | GPU bytes | Draws |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Low | 390×844 | 390×696 | 390×758 | **8.500** | **10.064** | **38623576** | 65 |
| Low | 844×390 | 844×274 | 844×304 | **13.200** | **10.744** | **37842696** | 65 |
| Low | 768×1024 | 768×908 | 768×938 | **10.300** | **11.841** | **47118856** | 65 |
| Low | 1024×768 | 1024×652 | 1024×682 | **8.800** | **11.488** | **46678536** | 65 |
| Low | 1280×720 | 1280×604 | 1280×634 | **9.800** | **14.616** | **48941576** | 65 |
| Medium | 390×844 | 390×696 | 390×758 | **17.600** | **15.254** | **64465224** | 109 |
| Medium | 844×390 | 844×274 | 844×304 | **19.500** | **20.888** | **61395128** | 109 |
| Medium | 768×1024 | 768×908 | 768×938 | **29.100** | 36.894 | **97805752** | 109 |
| Medium | 1024×768 | 1024×652 | 1024×682 | **21.300** | 21.485 | **96078264** | 109 |
| Medium | 1280×720 | 1280×604 | 1280×634 | **17.400** | 20.584 | **104961464** | 109 |
| High | 390×844 | 390×696 | 390×758 | **35.500** | **37.045** | **155663420** | 239 |
| High | 844×390 | 844×274 | 844×304 | **40.500** | **37.849** | **152079580** | 239 |
| High | 768×1024 | 768×908 | 768×938 | **38.900** | 43.941 | **194579644** | 239 |
| High | 1024×768 | 1024×652 | 1024×682 | **39.700** | 38.168 | **192563900** | 239 |
| High | 1280×720 | 1280×604 | 1280×634 | **37.800** | 44.870 | **202932924** | 239 |
| Ultra | 390×844 | 390×696 | 390×758 | **77.500** | **101.382** | **196543388** | 274 |
| Ultra | 844×390 | 844×274 | 844×304 | **57.000** | 61.139 | **192021372** | 274 |
| Ultra | 768×1024 | 768×908 | 768×938 | **60.800** | 66.260 | **245670460** | 274 |
| Ultra | 1024×768 | 1024×652 | 1024×682 | **59.300** | 61.753 | **243125436** | 274 |
| Ultra | 1280×720 | 1280×604 | 1280×634 | **172.400** | **154.468** | **256214972** | 274 |

## Reproduction and provisional evidence

At Station 2 use Mood to select sky, fog, clouds, rain, wetness, snow cover, glints and halo, spindrift or falling sheets. Splat toggles the selection and Walk returns to Bay. Use Medium or higher for the atmosphere passes. The lower tiers and WebGL2 keep their normal fallbacks.

The [weather board](../../../packages/3d/tests/engine/weather-snow-board.spec.ts) saves PNGs and hashes of the presented RGBA buffers. Set `AUTOMATA_CAPTURE_DIR` to collect them in one directory. The [provisional captures](../../../tests/characterization/frames-m4b-1.snap) cover 25 states in each lighting mode on both backends. Compare the overhead sun pair for glints and the low sun pair for backlighting. The reduced-motion frames at three and eight seconds match byte for byte. The test also compares a sheltered strip with the dry frame.

The base and branch produced the same 4,280 compiled shader rows in the same order. The compact inventory had SHA-256 `209d01ac7a8d073ab3a1502fc5307b2744d294e28950a29a44da72eabeab8f95` in both runs. The [14 additional programs](../../../tests/characterization/shaders-m4b-1-weather.snap) belong to the weather board. Keeping that set separate preserves the sky test's exact program list.
