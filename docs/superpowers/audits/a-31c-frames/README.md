# A-31c • Beacon Bay

**Gate A awaits independent visual review and owner approval.** These are Chromium captures of `df1901a0450c569d97f1e18af47429776ae3620f`, stacked on #624.

Open each picture at full size. The [theme](../../../../examples/beacon-bay/theme.json) doubles each corner pixel and repeats the outer edges. Look for a two-by-two ivory square in each brass corner as the panel changes width. The lighthouse has its own rounded tiles. The Settings button picks the largest whole scale that fits.

| View | Viewport and PNG | Menu |
| --- | --- | --- |
| Phone portrait | 390 × 844 | ![Portrait phone](phone-portrait.png) |
| Phone landscape | 844 × 390 | ![Landscape phone](phone-landscape.png) |
| Tablet portrait | 768 × 1024 | ![Portrait tablet](tablet-portrait.png) |
| Tablet landscape | 1024 × 768 | ![Landscape tablet](tablet-landscape.png) |
| Desktop | 1280 × 720 | ![Desktop](desktop.png) |

## Set sail

Each desktop capture keeps the same text and changes the picture behind it. The journey moves the mouse over the button, holds it down, releases outside the button, toggles its native disabled state, then focuses it in keyboard mode.

| Hover | Pressed | Disabled | Focus |
| --- | --- | --- | --- |
| ![Hover](hover.png) | ![Pressed](pressed.png) | ![Disabled](disabled.png) | ![Focus](focus.png) |

## Reproduce

The run used macOS, Node 24.22.3, pnpm 10.34.9, Playwright 1.65.1 and Chromium 159.0.8154.6. The computer project resizes one browser window and captures one PNG pixel per CSS pixel. Phone and tablet sizes are emulated. These captures provide no physical device performance measurements.

1. From the repository root run `pnpm install --frozen-lockfile` and `pnpm build`.
2. Run `pnpm test:browser packages/shell/tests/journeys/skins.spec.ts --project=computer --workers=2`.
3. Open `test-results/*skins*computer/*.png`. The [journey](../../../../packages/shell/tests/journeys/skins.spec.ts) checks at least three distinct panel widths, the corner pixels and the fill colour of every button state. It waits for the selected picture to decode and paint because computed CSS can change a frame earlier.

The journey prepares the [menu](../../../../examples/beacon-bay/menu.json) before starting the development server. Keep the development check separate from production builds so its connection to `screens.check` is available. The two deliberate contrast faults on the win screen exist only in the test. Play the clean example at `/beacon-bay/` on the pull request preview.
