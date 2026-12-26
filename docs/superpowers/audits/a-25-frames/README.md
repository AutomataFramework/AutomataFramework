# A-25 display filter comparisons

**Independent visual review: `PASS`** at `c59d9ff8`, with zero blockers. The reviewer noted slight stair-stepping along the curved CRT edges. At `[!]` Gate A the owner should check those edges and the amount of warp. The CRT and LCD stills remain provisional until that sign-off.

Compare each filter with the same unfiltered frame on the left. Open the PNGs at full resolution to judge the RGB stripes and gaps. A still shows the LCD grid. The [3D browser test](../../../../packages/3d/tests/features/render-graph/editor.ts) renders a portrait between captures to check that an offscreen draw cannot advance LCD history. Only a new frame in that view should advance it.

| Scene and size | Off | CRT | LCD |
| --- | --- | --- | --- |
| 2D computer-1920 | ![2D computer-1920 off](2d-off-computer-1920.png) | ![2D computer-1920 crt](2d-crt-computer-1920.png) | ![2D computer-1920 lcd](2d-lcd-computer-1920.png) |
| 2D phone-390 | ![2D phone-390 off](2d-off-phone-390.png) | ![2D phone-390 crt](2d-crt-phone-390.png) | ![2D phone-390 lcd](2d-lcd-phone-390.png) |
| 3D computer-1920 | ![3D computer-1920 off](3d-off-computer-1920.png) | ![3D computer-1920 crt](3d-crt-computer-1920.png) | ![3D computer-1920 lcd](3d-lcd-computer-1920.png) |
| 3D phone-390 | ![3D phone-390 off](3d-off-phone-390.png) | ![3D phone-390 crt](3d-crt-phone-390.png) | ![3D phone-390 lcd](3d-lcd-phone-390.png) |

## Reproduce

With Node 24, pnpm 10 and Playwright Chromium installed, run these commands from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm build
node scripts/a-25-shots.ts
```

The [capture script](../../../../scripts/a-25-shots.ts) bundles a [2D harbour and a 3D lighthouse](../../../../scripts/a-25-scene.ts) and runs `automata shot` with software GL for each combination. Both scenes use seed 1, tick 0 and default filter settings. The 3D scene uses the plain look. Each off image is shared by two comparisons.

- `computer-1920` captures 1920 by 1080 at device scale 1.
- `phone-390` captures 390 by 844 at device scale 3, giving a 1170 by 2532 PNG.
