# M4A.0h splat guards

All replacements are provisional. [The frame record](../../../../../tests/characterization/frames-m4a-0.snap) pairs each replacement with its previous SHA-256. R1 will add before, after and difference captures, an independent visual verdict and the Apple WebKit 27.2 result on Mac. Owner review follows M4B.

## Motion

The [near walk](../../../../../packages/3d/tests/fixtures/splats/near-walk.ts) moves 0.025 m per frame through a 0.1 m depth radius. At 320 ? 180 on Chromium, WebGL2 and WebGPU covered 16, 12, 8, 4, 0 and 0 samples of the central 4 ? 4 cell. The largest opacity step was 0.25 against a limit of 0.26. The largest RGB channel change was 199 of 255 for an individual sample and 49.75 for a cell average. The [browser test](../../../../../packages/3d/tests/features/splat-surface/mixed.spec.ts) limits these changes to 200 and 50.

At the edge of the picture, the last covered sample stayed within 0.432 device coordinates of the centre across the pan. The footprint limit is 0.45. Changing the orthographic near plane from 0.2 to 2 metres preserved all 788 covered pixels.

## Coverage

The baked Wave test checks four poses for holes and spill. Baked skin axes store standard deviations. The plain look preserves their half-height support before applying the common pixel floor and cap. The single pass retains the filtered cutout until M4A.0i splits solid and see-through splats. Classify solid opacity before interpolation so a value on the threshold stays in the same class across the quad.

## Replaced pictures

The camera, orbit and sample-3d entries move from the A-24d record. The two palette files store indexed pixels. The plain entries hash the raw RGBA bytes. The table shows SHA-256 prefixes.

| Picture | Previous | Provisional |
| --- | --- | --- |
| camera | `c9c2aeb0a8b5` | `3e729977c232` |
| orbit | `823a338f3cbb` | `709c6fbc9c31` |
| sample-3d | `21ec430dbffa` | `da45948a4c34` |
| statue.txt | `c6450e95c18b` | `0906ec4cbb12` |
| crate.txt | `171bc0bc257a` | `3b4b962cac32` |
| plain/statue | `c7dc2790ebf2` | `f95d9cf90d26` |
| plain/crate | `a319e8090697` | `3fc10ee310fb` |
