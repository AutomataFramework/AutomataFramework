# A-25k night library

**These pictures await independent visual review of `9c1c106baf085084e58751b3e14effb581963225`. They remain provisional until the owner signs off at `[!]` Gate A.**

Open a PNG at full size to compare the same view in Vintage and Modern. Check the keeper’s eyes, the shadows under both pairs of boots and the sky behind the window when the camera turns. Both figures should fit from hat to sole in either phone orientation.

| View | CSS pixels | PNG pixels | Vintage | Modern |
| --- | --- | --- | --- | --- |
| Desktop | 1280 × 720 | 1280 × 720 | ![Desktop in Vintage](desktop-vintage.png) | ![Desktop in Modern](desktop-modern.png) |
| Desktop, turned | 1280 × 720 | 1280 × 720 | ![Desktop, turned in Vintage](turned-vintage.png) | ![Desktop, turned in Modern](turned-modern.png) |
| Tablet portrait | 820 × 1180 | 1640 × 2360 | ![Tablet portrait in Vintage](tablet-portrait-vintage.png) | ![Tablet portrait in Modern](tablet-portrait-modern.png) |
| Tablet landscape | 1180 × 820 | 2360 × 1640 | ![Tablet landscape in Vintage](tablet-landscape-vintage.png) | ![Tablet landscape in Modern](tablet-landscape-modern.png) |
| Phone portrait | 390 × 844 | 780 × 1688 | ![Phone portrait in Vintage](phone-portrait-vintage.png) | ![Phone portrait in Modern](phone-portrait-modern.png) |
| Phone landscape | 844 × 390 | 1688 × 780 | ![Phone landscape in Vintage](phone-landscape-vintage.png) | ![Phone landscape in Modern](phone-landscape-modern.png) |

## Reproduce

The captures used macOS 27.0.1 on Apple M1, Node 24.22.3, pnpm 10.34.9, Playwright 1.65.1 and Chromium 159.0.8154.6 with hardware WebGPU. The phone and tablet are emulated. Each uses a fresh touch context with `isMobile: true` and device scale 2. Desktop uses scale 1.

1. Run `pnpm install --frozen-lockfile` and `pnpm build` from the repository root.
2. Run `node scripts/preview.ts build <empty-output-directory>` and serve the output on localhost. The [library test](../../../../packages/3d/tests/features/sprites/library.spec.ts) uses the same [example builder](../../../../scripts/preview.ts).
3. Set the viewport before opening `/hd2d/`. Wait for the canvas to report `data-look="vintage"`. The scene uses seed 1, tick 0 and quality 1. For the turned pair only, press ArrowRight six times for `data-angle="1.5"`.
4. Capture the viewport at device scale. Press Space once, wait for `data-look="modern"` and capture again. The canvas must fill the CSS viewport at a visual viewport scale of 1.
5. To check rotation on the same page, run `pnpm test:browser:3d 3d --workers=2 --grep=A-25k`. The mobile test loads in portrait, turns to landscape and returns to portrait. It checks canvas size, zoom and both figures’ hats and boots at each step.
