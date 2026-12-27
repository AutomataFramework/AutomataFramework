# M4A.0i solid and sorted splats

## Opacity at preparation

The [histogram](../../../../../packages/3d/tests/features/splat-surface/opacity.test.ts) reads the opacity of each splat before projection. The boundary belongs to the solid group.

| Figure | Opacity at least 0.9 | Below 0.9 |
| --- | ---: | ---: |
| automata-boy | 20,000 | 0 |
| automata-girl | 20,000 | 0 |
| Total | 40,000 | 0 |

Neither shipped figure can exhibit an error from sorting see-through splats in their rest pose. For other figures, a joint can carry a splat past its neighbour without changing the order. This trade-off keeps a walk from uploading an order on every frame. The [figure example](../../../../../packages/examples-3d/figure/README.md) adds an overlapping pair for inspecting the blend.

## Chromium on Windows

The [vertex test](../../../../../packages/3d/tests/features/splat-surface/order.spec.ts) changes only an unsigned index and observes the selected colour on WebGPU and WebGL2. The [render test](../../../../../packages/3d/tests/features/splat-surface/sorted.spec.ts) checks the following on each backend.

- At twelve angles the front colour contributes half and the back colour a quarter. The owner and depth buffers stay clear.
- A fixed camera gives identical colour bytes and flat figure memory over 60 frames. A 120-frame walk sorts once. Turns of 1 and 3 degrees from the last sort produce zero and one sorts respectively.
- Moving the camera beyond the distance threshold uploads one 65,536-byte order for 16,384 splats. Each index costs four bytes. The [split test](../../../../../packages/3d/tests/features/splat-surface/sort.test.ts) checks that instance and skin rows together keep their original byte count.
- At low quality and with 16,385 splats at medium quality, ordered coverage keeps eight of sixteen central pixels at half opacity and reports a reduction for `translucentSplats`.

The solid contour uses half coverage. A baked radius stores a standard deviation, so its quad needs a scale of 1.18 divided by the square root of 0.75. The baked Wave check covers four poses and catches a hole if that conversion is omitted.

## Provisional replacements

The [frame record](../../../../../tests/characterization/frames-m4a-0.snap) preserves each M4A.0h entry and its full hash. These are the SHA-256 prefixes.

| Picture | Previous | Provisional |
| --- | --- | --- |
| camera | `3e729977c232` | `8091cd2d45f9` |
| orbit | `709c6fbc9c31` | `c4fc39b37986` |
| sample-3d | `da45948a4c34` | `9fcd007313fd` |
| statue.txt | `0906ec4cbb12` | `a5e734c96114` |
| crate.txt | `3b4b962cac32` | `4b7d4c098723` |
| plain/statue | `f95d9cf90d26` | `4899e04366c0` |
| plain/crate | `3fc10ee310fb` | `2d593df049ff` |

R1 still needs Apple WebKit 27.2 on Mac with both backends, before, after and difference images for all seven replacements, and independent visual review. Device performance remains unmeasured.
