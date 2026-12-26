# Beacon Bay

Open `/beacon-bay/` on a pull request preview. The [menu](menu.json) replaces the shell test game's main menu.
Choose **Set sail** to play or **Settings** to try the other shell screens. The test game supplies English and Spanish words.

The [theme](theme.json) draws the outer panel at twice the picture size and repeats the edges.
The lighthouse sits in a panel called `window`. Its picture tiles round to fit the available space.
Settings uses the default slate `button` skin. Set sail chooses `sunrise`. Both use 2× corners,
round tiles and four pictures for hover, press, keyboard focus and disabled controls.
**Go on**, **OK, let's play** and **Resume** use the gold main-button colour.
Choose More contrast or a colour-blind palette to see the shell draw the controls with the selected colours. The scene behind the menu comes from [bay.css](bay.css).

To run the example on a local copy of the test game, install and build from the repository root.
Run `pnpm test:browser packages/shell/tests/journeys/skins.spec.ts --project=computer --workers=3 --headed`.
The [journey](../../packages/shell/tests/journeys/skins.spec.ts) exercises all four button states.
It also disables the scene stylesheet to check the shell's slice joins and right-to-left layout at four display scales.
It puts light text on a light panel and dark text on a dark button on the win screen to test `screens.check`.
Those faults exist only in the test.
