# A-31c • Beacon Bay

**Gate A awaits independent visual review and owner approval.** These Chromium captures show the second review pass on #626, stacked on #624. The pictures and the code that produced them share this commit.

Open each picture at full size. The [theme](../../../../examples/beacon-bay/theme.json) doubles each corner pixel and repeats the outer edges. Look for a two-by-two ivory square in each brass corner as the panel changes width. The lighthouse has its own rounded tiles. Settings sits centred under Set sail. Both buttons use 2× corners and fit whole tiles along the edges.

| View | Viewport and PNG | Menu |
| --- | --- | --- |
| Phone portrait | 390 × 844 | ![Portrait phone](phone-portrait.png) |
| Phone landscape | 844 × 390 | ![Landscape phone](phone-landscape.png) |
| Tablet portrait | 768 × 1024 | ![Portrait tablet](tablet-portrait.png) |
| Tablet landscape | 1024 × 768 | ![Landscape tablet](tablet-landscape.png) |
| Desktop | 1280 × 720 | ![Desktop](desktop.png) |

## Set sail

Each desktop capture keeps the same text and changes the picture behind it. The journey moves the mouse over the button, holds it down, releases outside the button, toggles its native disabled state, then uses Tab to reach Set sail. Only keyboard focus should show the mint face and ring.

| Hover | Pressed | Disabled | Focus |
| --- | --- | --- | --- |
| ![Hover](hover.png) | ![Pressed](pressed.png) | ![Disabled](disabled.png) | ![Focus](focus.png) |

## Reproduce

The run used macOS, Node 24.22.3, pnpm 10.34.9, Playwright 1.65.1 and Chromium 159.0.8154.6. The computer project resizes one browser window and captures one PNG pixel per CSS pixel. Phone and tablet sizes are emulated. These captures provide no physical device performance measurements.

1. From the repository root run `pnpm install --frozen-lockfile` and `pnpm build`.
2. Run `pnpm test:browser packages/shell/tests/journeys/skins.spec.ts --project=computer --workers=2`.
3. Open `test-results/*skins*computer/*.png`. The [journey](../../../../packages/shell/tests/journeys/skins.spec.ts) checks at least three distinct panel widths, the corner pixels and the fill colour of every button state. It waits for the selected picture to decode and paint because computed CSS can change a frame earlier.

The journey also checks the interiors of Set sail and Settings at 125% and 150% display scaling. It scans across the slice joins on both axes, away from text, the arrow and the corner studs. The Sound check tabs to a slider and verifies the ring around its label. The contrast checks cover both startup prompts, Menu, Pause, Settings, Sound and Win with the normal theme, both raised contrast levels and all three colour-blind palettes.

The journey prepares the [menu](../../../../examples/beacon-bay/menu.json) before starting the development server. Keep the development check separate from production builds so its connection to `screens.check` is available. The two deliberate contrast faults on the win screen exist only in the test. Play the clean example at `/beacon-bay/` on the pull request preview.
