# Materials and lights

![The material gallery under one set of lights](pictures/materials-and-lights.png)

Use two copies of the same mesh under one lamp. Give them the same base colour and change only
the roughness of the second material. Move the camera. A rough surface spreads the highlight over
more of the object.

Vintage and Modern use the stock material named by each built mesh. Fifteen stock materials have colour,
normal and roughness maps. A brick wall takes its tint from `linearColour` or `colour`. With
`tintMask: true`, the mortar keeps the colour in the picture. Set `condition` to `pristine`
to see the wall without grime. Omit it for a weathered wall.

In the gallery press Space to walk from the Bay to the Hall. Change mood with M and quality
with T. Watch the lantern light on the walls. If your materials do not respond to light, check for `unlit` or `raw`
shading and confirm that the active look supports the light.

[Reproduce](../guides.md#reproduce-a-picture) state [`materials-and-lights`](states.json) from [`modern`](../../packages/examples-3d/modern/src/main.ts)
with `automata shot --tick 0 --size computer --file materials-and-lights.png`.
