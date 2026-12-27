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
