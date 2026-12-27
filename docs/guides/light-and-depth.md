# Light and depth in 2D and 3D

![Lantern Bay at dusk](pictures/light-and-depth.png)

Open Lantern Bay and tap the lighthouse or press Space. Compare the lamp with its reflection.
Press B to isolate the reflected light.

Register a 3D look beside `module2D` and choose `shading: 'lit'` for the receiving sprites.
At 16 pixels per metre a three-metre light reaches 48 pixels across the stage. Give the foreground
and background different plane depths. Move the lamp towards the camera and check which surfaces
brighten. In a 3D scene use the same light and distances in metres directly.

[Reproduce](../guides.md#reproduce-a-picture) state [`light-and-depth`](states.json) from [`lit2d`](../../examples/lit2d/src/main.ts)
with `automata shot --tick 0 --size computer --file light-and-depth.png`.

## Set a standalone 2D lighting budget

Add `lightModule2D()` from `@automataframework/2d/light` beside `module2D({ shading: 'lit' })`.
Call `setLightQuality2D(renderer, 'low')` before drawing. At low quality up to eight radial lights
shine and four cast crisp shadows. Smooth mode computes the light at half resolution. Pixel art
keeps the stage grid. A mounted look controls its own level.

Read `lightReport2D(renderer).lowered` after the frame. Each entry names the affected object or light
and the limit it hit. Tile blocks use a zero-based index such as `walls[1]`. A device that cannot fit
the requested shadow map reports its texture limit under `quality`. Frame timing never changes the level.
Run `automata check` to see how far a scene exceeds the low caps before culling.

Open the [budget page](../../examples/budget/index.html) at `/budget/` in the preview. Choose Reference
or Cap stress and run each in Pixel art and Smooth. Enter the device model before measuring. Keep the
page visible and the orientation fixed for 600 frames. Compare fitted times only with other fitted times.
