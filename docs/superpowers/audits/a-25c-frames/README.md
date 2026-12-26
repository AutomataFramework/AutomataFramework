# A-25c Lantern Bay

**These pictures show [`76e8cf882093beb80fd821108c9f7f3503f69e0e`](https://github.com/AutomataFramework/AutomataFramework/commit/76e8cf882093beb80fd821108c9f7f3503f69e0e). They remain provisional until the owner signs off at `[!]` Gate A.**

Open a PNG at full size. Check the moon, the lighthouse flag and the lamps along the steps in both orientations. When you switch off the beacon, the wall below it darkens and the doorway stays lit. The lighthouse stays in the same place. With reflected light off, look for darker railings below the beacon and less glow along the water.

| View | CSS pixels | PNG pixels | Vintage, medium |
| --- | --- | --- | --- |
| Desktop landscape | 1280 × 720 | 1280 × 720 | ![Desktop landscape](desktop.png) |
| Desktop portrait | 720 × 1280 | 720 × 1280 | ![Desktop portrait](desktop-portrait.png) |
| Tablet portrait | 768 × 1024 | 1536 × 2048 | ![Tablet portrait](tablet-portrait.png) |
| Tablet landscape | 1024 × 768 | 2048 × 1536 | ![Tablet landscape](tablet-landscape.png) |
| Phone portrait | 390 × 844 | 780 × 1688 | ![Phone portrait](phone-portrait.png) |
| Phone landscape | 844 × 390 | 1688 × 780 | ![Phone landscape](phone-landscape.png) |

## Compare the same desktop view

Each picture measures 1280 × 720 pixels. Only the named setting changes from the first picture.

| Lighthouse off | Reflected light off | Low quality |
| --- | --- | --- |
| ![Inactive beacon with path lamps still lit](inactive.png) | ![Active beacon without light bounce](no-bounce.png) | ![Lighthouse and path at low quality](low.png) |

## Reproduce

The captures used macOS 27.0.1 on Apple M1, Node 24.22.3, pnpm 10.34.9, Playwright 1.65.1 and Chromium 159.0.8154.6 with hardware WebGPU. The phone and tablet captures are emulated. Each uses a fresh touch context with `isMobile: true` and device scale 2. Desktop uses scale 1.

1. Check out the capture commit. Run `pnpm install --frozen-lockfile` and `pnpm build` from the repository root.
2. Run `node scripts/preview.ts build <empty-output-directory>` and serve the result on localhost. The [harbour test](../../../../packages/3d/tests/features/sprites/harbour.spec.ts) uses the same [example builder](../../../../scripts/preview.ts).
3. Set the viewport before opening `/lit2d/`. Wait for `data-renderer="webgpu"`, `data-quality="medium"` and the first painted frame. The scene uses seed 317. Capture the viewport at device scale with the canvas filling the CSS viewport and visual viewport scale 1.
4. On desktop, press Space and capture the inactive beacon. Press Space again to restore it, then B to disable reflected light. Capture again. Open `/lit2d/?quality=low` in a fresh desktop context for the low preset.
5. Run `AUTOMATA_GPU=hardware pnpm test:browser:3d 3d --workers=2 --grep=A-25c` and `pnpm test:browser:3d:webkit --workers=2 --grep=A-25c`. The mobile cases start in each orientation, check framing after rotation and verify the 2× backing buffer cap on a 3× display.
