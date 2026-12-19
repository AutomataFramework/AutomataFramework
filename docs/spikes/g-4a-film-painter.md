# G-4a · Saving the replay frame

**Throwaway spike on 225333f. Keep this branch unmerged.** [Step 14, §5 and G30/G45](../superpowers/specs/2026-12-19-step-14-game-api-follow-ups-design.md).

Use a synchronous Canvas 2D painter for G-4. Keep the page in charge of layout. Both engines saved the test game's stage upright with the correct text, count, bars, sign, caption and red edge. The largest discrepancy came from the **flash glow**. At the Spanish reference size, copying the CSS blur number into Canvas changed 28.022% of WebKit pixels by more than 16 levels. Limiting that one blur to 128 CSS px brought the share to 0.918%. Chromium's unmodified result was 0.808%.

**Proposed G45 bound for the Spanish reference at tick 91** — fewer than **1.00%** of pixels with a maximum absolute RGB channel difference above 16, and fewer than **0.25%** above 64. Use the same fixture, sizes, loaded fonts and engine-specific reference screenshots below. The largest observed counts with the adjusted WebKit glow were 15,040 and 1,977 out of 1,638,400. With exact RGB inequality, use a 55% ceiling here only as a diagnostic. A one-level change across the glow counts as much as a missing chip by that measure. Keep the 2 px geometry checks, per-part crops and the hidden-word check independent of the frame-wide bound. The phone runs are stress cases with different bounds.

## What ran

Playwright 1.65.1, headless Chromium 159.0.8154.6 and WebKit 27.2 on macOS 27.0.1, Apple M1. Two workers, a busy host. All eight journeys passed. The two touch cases emulate viewport, pixel ratio and touch. They do not measure phone hardware.

| Scene | Viewport in CSS px | Saved frame in pixels | Settings |
| --- | --- | --- | --- |
| english | 1280 × 960 | 1280 × 896 | English, normal text, contrast 1, 1× |
| spanish | 1280 × 1344 | 1280 × 1280 | Spanish, Bigger text 2, More contrast 2, 1× |
| portrait | 400 × 844 | 800 × 1448 | Spanish, Bigger text 2, More contrast 2, 2× touch |
| landscape | 844 × 424 | 1688 × 720 | English, normal text, contrast 1, 2× touch |

The [test fixture](../../packages/shell/tests/fixtures/g-4a/compare.experiment.ts) builds a copy of the real game, lets a four-second round expire, opens its replay and stops the live loop. A [test-only build plugin](../../packages/shell/tests/fixtures/g-4a/instrument.ts) exposes the stage, clock and HUD refresh in memory. It adds the same events to play and replay. The HUD reads seconds as both a text value and three filled stars out of four. Health starts at 100. Tick 90 sets it to 40, giving an ordinary bar and an amber temporary bar with two marks. That tick also shows the bridge sign and the star caption with its arrow. Tick 91 adds a flash at opacity 0.8 and a 9 px red edge.

The spike sizes the replay layer to the room from the existing fit, excluding the bar and its two 8 px gaps. The cross, save controls and bar retain their boxes with visibility hidden. Both images use this arrangement. There are no safe insets or letterbox edges here. The stage fills the room. The renderer rounds its resolution in quarter steps with a minimum of one game pixel. The first phone probes at 390 × 844 and 844 × 390 at 1× gave densities of 1.641 and 1.104. The selected 2× sizes align the file grid with the browser grid without resampling.

[Shown frame](../../packages/shell/tests/fixtures/g-4a/shown-frame.ts) starts its clock at tick 88, clears captions and resets the feel state on the first filmed feedback. Each normal-speed viewer step runs the real port step and drain with feedback retained. Take the returned effects off the sound queue, emit the lines, show cues as words, set the drawn tick, run due waits and refresh the HUD. Flush Svelte and inspect mutation records. Changed layers get an animation frame and the following task for resize observers. Unchanged layers get a task boundary. In **one synchronous call** draw the stage, copy it with drawImage and paint the layer.

The still path flushes and draws at the paused tick without a seek, step or drain. Each pair checks the viewer tick, state tick and unchanged state hash. Replacing the temporary bar's screen-reader announcement with a sentinel gave byte-identical PNGs. The browser reference is a clipped page screenshot taken at the same paused tick. No reference pixels enter the painter.

## Measurements

The [comparison](../../packages/shell/tests/fixtures/g-4a/measure.ts) decodes both opaque PNGs at native size. Each percentage is a share of **all** pixels. No masks, color correction, alignment search or antialias exclusions. Each row names the file stem. The cap variant repeats tick 91 with only the painter's blur limited. Both pairs of WebKit reference PNGs were byte-identical across that change.

Times in ms use performance.now around the synchronous calls. Paint includes DOM reads, text measurement and Canvas commands. Total includes stage draw and copy as well. Each row uses 40 repeated stills at that tick after six warmups, each in a separate task. P95 is the 38th sorted observation. All 720 timed samples matched the expected game and viewer ticks. These timings exclude stepping, layout waits, PNG encoding, video and explicit GPU readback. A graphics queue can defer work into a later copy. WebKit's coarse timer and shared host load limit precision. Do not infer frame rate or device performance from these samples.

| Capture | Any RGB change | >16 | >64 | Paint mean | Paint p95 | Total mean |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| chromium-english-90 | 3.508% | 0.151% | 0.126% | 0.75 | 1.60 | 15.18 |
| chromium-english-91 | 53.858% | 0.852% | 0.126% | 0.93 | 1.60 | 15.77 |
| chromium-landscape-90 | 6.800% | 0.389% | 0.197% | 0.85 | 1.70 | 16.66 |
| chromium-landscape-91 | 43.653% | 1.821% | 0.256% | 0.85 | 1.60 | 15.38 |
| chromium-portrait-90 | 6.847% | 0.151% | 0.056% | 0.74 | 1.40 | 28.03 |
| chromium-portrait-91 | 32.309% | 2.932% | 0.055% | 0.80 | 1.50 | 37.25 |
| chromium-spanish-90 | 3.807% | 0.083% | 0.009% | 0.91 | 1.60 | 61.89 |
| chromium-spanish-91 | 54.204% | 0.808% | 0.009% | 0.93 | 1.80 | 41.74 |
| webkit-english-90 | 3.001% | 0.245% | 0.182% | 1.52 | 3.00 | 4.38 |
| webkit-english-91-cap | 51.547% | 0.889% | 0.182% | 1.45 | 3.00 | 5.22 |
| webkit-english-91 | 58.907% | 2.446% | 0.182% | 1.75 | 3.00 | 5.80 |
| webkit-landscape-90 | 6.426% | 0.521% | 0.285% | 1.70 | 3.00 | 5.88 |
| webkit-landscape-91 | 48.780% | 1.898% | 0.344% | 1.55 | 2.00 | 6.08 |
| webkit-portrait-90 | 8.295% | 2.158% | 1.582% | 1.52 | 2.00 | 4.17 |
| webkit-portrait-91 | 36.915% | 4.714% | 1.578% | 1.50 | 2.00 | 4.62 |
| webkit-spanish-90 | 3.418% | 0.263% | 0.121% | 1.82 | 3.00 | 6.78 |
| webkit-spanish-91-cap | 46.606% | 0.918% | 0.121% | 2.20 | 4.00 | 6.50 |
| webkit-spanish-91 | 62.481% | 28.022% | 0.121% | 1.80 | 4.00 | 5.50 |

An independent decode of the files reproduced all pixel counts. At 1×, comparing solid page-color extents in each chip and sign box with 3 px padding, the amber fill, and the caption's dark background gave a maximum position or size delta of 1 px in Spanish and 2 px in English. The top and bottom red strips were 9 pixels deep in both images at x = 1100. These are spot checks of visible bounds. G45 still needs automated checks for every part. Both touch layouts already put the caption over part of the sign in the browser. The file preserves that overlap. WebKit portrait shows the most drift in glyph and shape edges at 2×.

## What to carry into G-4

1. Keep the same-task draw, copy and paint. Yield between ticks. Reset the display-clock state before the first tick. During development a live flash read against the restarted clock reached opacity 1 instead of 0.8. Test the first saved frame after a live flash and the first tick after a chip changes size.
2. Use the existing SVG body path via Path2D and the viewport transform from getScreenCTM. Round the viewport translation on the output pixel grid. Snapping whole CSS pixels in this prototype helped at 1× and is too coarse at 2×. The count's viewBox, filled stars, empty stroked star, sign rect, warning paths and circle all matter. Skip the separate focus ring. Measure word ranges on the page and group by line. Check font baselines independently in WebKit.
3. Clip the bar before painting its children. Both engines expanded the two CSS color ranges into four stops. Reading the first two as different colors made the stripes solid. Use the first and last colors and repeat hard 4 px and 2 px stops along the 135° axis. Paint the inset 2 px outline before the fill, the fill's offset 2 px edge behind it, then the cut marks. In the Spanish reference the temporary track had 2 pixels above 16 in Chromium and 86 in WebKit.
4. Give the glow its own filmed painter. The experiment casts an off-canvas frame's shadow through a hole. The 128 px cap is an empirical fit on this WebKit build. The browser may change it. Prefer a shared, calibrated glow for screen and file, cached per size and color. Check multiple densities before selecting it. Show the narrower glow and the omitted sign shadow in mockup 4 and name the substitutions in G-4's review. Keep the red border and its inner outline separate.
5. Keep per-part checks even when the total is green. Pair the flash frame with tick 90 to expose chip regressions. For G44 measure a running export with the encoder, layout waits and changing HUD on target hardware. The slowest total here was dominated by draw and copy.

[The painter](../../packages/shell/tests/fixtures/g-4a/film-layer.ts) only traverses the known replay layers in their stacking order. It handles this scene's fills, uniform borders, hard shadows, rounded clips, translation and opacity. It omits drop shadows, focus, pointer and the blurred stage surround. It cannot reproduce arbitrary CSS stacking, nested group compositing, general gradients, pseudo-elements, complex text shaping or arbitrary SVG effects. It has no death tint, save lifecycle, restore path or encoder. The clock only covers this short forward run. It does not prove expiry, cancellation, hidden-page waits, or the still-only overlays.

## SVG image probe

**No taint in the tested WebKit data URL case.** One decoded 160 × 48 SVG carried an XHTML div with the live “Time 3” chip text and a #13579b background inside foreignObject. Drawing it on a fresh canvas returned RGBA [19, 87, 155, 255] at (150, 40), a PNG data URL beginning with `data:image/png;base64,iVBORw0K`, and a 1,555-byte PNG blob. The matching marker rules out a blank decode. The probe records the serialized SVG and results in `foreign-object.json`. The test covers Playwright WebKit 27.2. The installed Safari application, blob URL images, external resources and embedded web fonts remain untested. The historical taint concern did not reproduce here. Building a self-contained image with fonts and waiting for decode every frame still conflicts with synchronous painting.

## Reproduce

From the repository root after a frozen install, with the pinned browsers available, run

```sh
G4A_PROBE=1 pnpm test:browser --config packages/shell/tests/fixtures/g-4a/playwright.config.ts --workers=2
```

Set `G4A_OUTPUT` to choose an output directory. The default is `test-results/frames`. Omit `G4A_PROBE` to skip the separate SVG trial. Each stem has browser, paint and diff PNGs plus JSON with counts, region boxes and samples. Black is exact, blue is a difference of 1–16, red through yellow is above 16. Images stay outside the branch.
