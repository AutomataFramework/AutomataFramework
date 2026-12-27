# Materials and lights

![The material gallery under one set of lights](pictures/materials-and-lights.png)

Use two copies of the same mesh under one lamp. Give them the same base colour and change only
the roughness of the second material. Move the camera. A rough surface spreads the highlight over
more of the object.

In the gallery press Space to start the walk. Change mood with M and quality with T. Compare
the same pair under both settings. If neither responds to light, check for `unlit` or `raw`
shading and confirm that the active look supports the light.

[Reproduce](../guides.md#reproduce-a-picture) state [`materials-and-lights`](states.json) from [`modern`](../../packages/examples-3d/modern/src/main.ts)
with `automata shot --tick 0 --size computer --file materials-and-lights.png`.
