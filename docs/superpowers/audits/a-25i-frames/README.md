# A-25i Lantern Bay

These captures show [`1e4958b91ff33bc30731feb6a1c21c86f1700396`](https://github.com/AutomataFramework/AutomataFramework/commit/1e4958b91ff33bc30731feb6a1c21c86f1700396). They remain provisional until the owner signs off at `[!]` Gate A.

## Compare the pictures

Each link opens a 1280 × 720 screenshot. Start with the [unchanged A-25c view](../a-25c-frames/desktop.png).

| View | What to check |
| --- | --- |
| [Group](group.png) | Three overlapping cloud sprites cross the moon. The whole cloud has half opacity, including the overlaps. |
| [Water](water.png) | The ripples mirror the tower, village and hills above the water line. The shader samples the copy made before the water quad. |
| [Shadow](shadow.png) | A gull casts a sharp shadow across the tower. Press O to remove the shadow and again to restore it. No bird sprite appears. |

The [example](../../../../examples/lit2d/src/effects.ts) uses the same seed, 317, for all three views. Water covers the steps and omits the path lamps. The shadow view uses a brighter sun and less ambient light for contrast.

## Reproduce

1. Check out the capture commit. Run `pnpm install --frozen-lockfile` and `pnpm build` with Node 24.
2. Run `node scripts/preview.ts build <empty-output-directory>` and serve the build on localhost.
3. Open `/lit2d/?cold&effect=group`, `/lit2d/?cold&effect=water` and `/lit2d/?cold&effect=shadow` in Chromium. Use hardware WebGPU, a 1280 × 720 viewport and device scale 1.
4. Wait for the canvas to report `data-renderer="webgpu"` and `data-quality="medium"`. Capture the viewport after two animation frames.
5. Open `/lit2d/?cold&effect=shadow&budget`. Read `canvas.dataset.budget` when the [frame counter](../../../../examples/lit2d/src/budget.ts) finishes.

## Desktop frame budget

**Real-device performance not measured**

The desktop run used Apple M1, macOS 27.0.1, Chromium 159.0.8154.6 and the Vintage look at medium quality. The scene contains three planes, a sun with shadows, eight point lights and one occluder. Each page load discarded 60 warmup frames and measured 600 consecutive animation frame intervals. GPU time includes the scene and shadow passes. The browser reported all 3,000 GPU samples and no page or console errors.

| Run | Frame median (ms) | Frame p95 (ms) | GPU median (ms) | GPU p95 (ms) | GPU maximum (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 16.7 | 16.8 | 1.035 | 1.082 | 1.141 |
| 2 | 16.7 | 16.7 | 1.036 | 1.081 | 1.120 |
| 3 | 16.7 | 16.7 | 1.031 | 1.079 | 1.161 |
| 4 | 16.7 | 16.8 | 1.031 | 1.079 | 1.151 |
| 5 | 16.7 | 16.8 | 1.023 | 1.075 | 1.118 |

All five desktop runs met the §3.10 limits of 16.7 ms median, 20 ms p95 and 5 ms for the scene and shadows on the GPU. The animation intervals reflect the display's 60 Hz cadence. The owner still needs to measure the target phone.

## Rendering evidence

The first proof used three 64 × 32 RGBA8 targets with the shared renderer. Four frames on each backend returned the same bytes. Red sprites at half group opacity over blue gave `[128, 0, 128, 255]` at both ends and in the overlap. The copy kept its blue background after the stage turned green. Tracked texture bytes returned from 4 to 4 after disposal.

The [composition test](../../../../packages/2d/tests/features/run/composition.spec.ts) checks both APIs with nested groups, a filter, a crop, a later draw, a stable state hash and texture counts. The [shadow test](../../../../packages/3d/tests/features/sprites/stage.spec.ts) checks covered and clear pixels within two channel values. With no effect, all six desktop, tablet and phone screenshots match the [A-25c files](../a-25c-frames/README.md) byte for byte. The tablet and phone viewports are emulated.

With a look, the first group or copy starts a display pass after lighting. Subsequent cards retain draw order and use display colours. Put cards that need light or shadow before the first group or copy.

## Compatibility checks

The comparison build used [the pinned base](https://github.com/AutomataFramework/AutomataFramework/commit/e9d3ae866f46dc36a13e9c45bfe9b819621371dc) on the same Mac. The starter, shell and camera frames matched that build, as did all 247 bake digests and 103 stamps. The Linux reference differs on the shell and camera frames and the keeper model on both revisions. The recorded state hashes, plain data and shader inventory matched. No reference picture, state hash or bake digest changed.

The two JavaScript files that the 2D starter requests at startup total 1,844,991 bytes, down from 1,845,263. Gzip gives 561,936 bytes, down from 561,942. The complete set of JavaScript files emitted by the build grew from 3,601,349 to 3,606,038 bytes. This includes the optional scene code that the starter does not request.

To check those counts, use the [game builder](../../../../packages/shell/tests/lib/test-game.ts) on a fresh copy of the 2D starter. Sum the JavaScript files in the output assets directory. For startup, count the files requested at the first play prompt. Compress each file separately with Node 24's `gzipSync` defaults.
