# M4A.0c Vintage display

The [frame record](../../../../../tests/characterization/frames-m4a-0.snap) contains the 32 views that used the retired display mask. Each entry names its backend, scene and canvas dimensions. Both hashes cover row-major RGBA bytes before PNG compression. `replaces` identifies the capture from `c64bbb17`. The review set keeps the two PNGs and an absolute RGB difference at eight times gain outside the repository.

| Scene | Canvas sizes on each backend | Capture |
| --- | --- | --- |
| Dusk | 390 × 844, 844 × 390, 810 × 1080, 1080 × 810, 720 × 1280, 1280 × 720, 360 × 640, 640 × 360, 1537 × 865, 1920 × 1080 | [Courtyard example](../../../../../packages/examples-3d/looks/src/main.ts) with Vintage, dusk, edges and splats. Medium quality, seed 20261222, tick zero. Two successive draws must agree. |
| Courtyard | 1280 × 720 | [Dusk mesh fixture](../../../../../packages/3d/tests/vintage/vintage-atmospheres.spec.ts), bloom on |
| Reduced motion | 640 × 360 | Same fixture in rain with reduced motion and a flickering lamp |
| Sky | 640 × 360, 1280 × 720, 1537 × 865, 1920 × 1080 | [Sky fixture](../../../../../packages/3d/tests/vintage/environment-browser.ts) with no meshes or bloom |

Chromium rendered the views on a Mac using the repository launch settings for WebGPU and WebGL2. These are canvas sizes, not physical device measurements.

No entries leave `frames.snap` or `frames-a-24d.snap`. The preset leaves the mask off. The four Vintage quality levels on both backends produce identical presented, colour, owner and depth hashes before and after the change on this machine.

All replacements are provisional. Independent visual review is pending before merge. Owner review follows M4B.
