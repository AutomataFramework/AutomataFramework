# M4A.0q2 look captures

Independent visual review of the [45 stills and 12 motion strips](../README.md) found two cross-family lighting defects for Look Parity. Owner approval of the full provisional batch is pending.

## Read the evidence

Each named JSON file holds the Chromium request, applied look, renderer, adjustments, rain growth, final draw trace and SHA-256 of the presented RGBA bytes. Find the same name in the `mixes` section of the [frame record](../../../../../tests/characterization/frames-m4a-0.snap). These first captures have no predecessor.

The [Apple WebKit 27.2 summary](webkit.json) gives the corresponding hashes and counts of matching fields. Chromium 159.0.8154.6 used `webgpu` and WebKit used `webgpu`. Both passed all 57 cases with zero console or page errors. Each picture was opaque and non-uniform, had a positive draw count and kept the requested lighting and atmosphere in look metadata. No adjustment lowered lighting. The full Chromium repeat matched 57 of 57 RGBA hashes on the same Mac. Between browsers, 0 of 57 images had identical RGBA bytes.

The capture driver draws and copies each motion pose in its own animation frame. Copying every pose in one browser frame produced 30 copies of the first tile on WebKit. Both browsers now have 24 distinct views across the walk, turn and moving crossing, plus six distinct settled views. A settled view may match the moving view at the same pose.

The external review packet keeps each PNG beside its full JSON record under `chromium/` or `webkit/`. The manifest gives both file and pixel hashes. Each PNG stores unfiltered, uncompressed 8-bit RGBA rows. The public repository keeps only the records and hashes.

## Known baseline defects and capture notes

The owner approved keeping all 45 mixes as evidence of rendering before Look Parity. The owner will review the full provisional batch at the milestone stop. Both fixes below are queued for Look Parity after that stop.

### Physical lighting overexposes Vintage atmospheres

Chromium and Apple WebKit 27.2 both overexpose `still-28`, `still-30`, `still-34`, `still-37` and `still-44`. All five report `lowered: []`.

- In [still-37](still-37.json), `vintage-night` looks like bright daylight. Mean luma is 175, compared with 119 for physical `day` and 29 for retro `vintage-night`.
- In [still-34](still-34.json), `vintage-fog` leaves four distinct colours at mean luma 226. At least one RGB channel reaches 254 or higher in 68% of pixels. The same measure gives 42% clipping in `still-28` and 49% in `still-44`.

Physical lighting ignores `atmosphere.sky` and `atmosphere.lightKey`. The `vintage-*.json` files supply retro-only `daylight`, `knee` and `lightKey` fields but omit `sun` and `grade.exposure`. Their `gains.exterior` is 1, or 12.5 times the physical `day` value of 0.08.

### Retro lighting crushes shadows with Modern rain and CRT

In [still-24](still-24.json), retro lighting uses Modern `rain`, `ultra` quality and `crt`. In both browsers, 23.3% of pixels in the central 1120 × 600 crop inside the CRT border are exactly RGB (0, 0, 0). Mean luma for the full still is 15, below retro `night` at 25.

The `sun.lux` value of 11500 in `rain.json` gives retro lighting a sun strength of 0.115. Vintage defaults to 0.43. Retro ignores `gains.exterior` and `sun.kelvin`. The dark rain grade (`exposure: -0.6`, `contrast: +0.36`, `shadows: -0.28`) combines with `crt` to crush the darks.

### Plain stills

In this set, `plain` ignores atmosphere, textures, quality tier and rain. Only `edges` and screen filters change its pixels. Even `night` shows a daytime sky. Rain growth is invisible in `still-22`, `still-23`, `still-41` and `still-43`.

Each browser produced 29 distinct stills. The 21 Plain stills fall into six groups with identical pixels within each group. The groups by `still-` number are
`{07,11,13,23,36,40}`, `{26,29,35,43}`, `{04,22,31,38}`, `{05,10,17}`, `{02,14,27}` and `{18,41}`.

### Motion strips

Each browser produced nine distinct strips out of 12. The `plain` medium, high and ultra strips are byte-identical. So are `vintage` low and medium.

Moving and settled rows match byte for byte on nine strips, covering all four `plain` tiers, all four `vintage` tiers and `modern-low`. On `modern` medium, high and ultra, differences stay near outlines and temporal anti-aliasing (TAA) edges. Across tile pairs, the mean absolute RGB difference ranges from 2.3 to 3.5. A channel differs by more than 16 in 3.8% to 5.5% of pixels. Review found no smearing or NaN glitches.

### Browser comparison

Between Chromium and Apple WebKit 27.2, fewer than 0.92% of pixels in each still and fewer than 0.1% in each strip differ by more than 16 in any RGB channel. Review found no browser-specific defects. With physical `day`, backlit faces in `still-08` and the `modern` strips are near black at about RGB (7, 8, 6) without clipping. Both browsers preserve the dithering, rain streaks and checker textures in `still-45`.

## Reproduce the captures

Run each command separately. Copy both test output directories named `q2/` into a browser-specific folder before the next command clears the test output. Repeat the first command to check Chromium determinism.

```sh
pnpm test:browser --workers=1 --retries=0 packages/3d/tests/fixtures/mixes/record.spec.ts
pnpm test:browser:3d:webkit --workers=1 --retries=0 packages/3d/tests/fixtures/mixes/record.spec.ts
```

Compare the decoded, row-major RGBA bytes with `presented`. The trace describes the last draw of a strip. Read the six columns from left to right, starting with the walk, then two rows of turns, then moving and settled views of the same shadow crossing.
