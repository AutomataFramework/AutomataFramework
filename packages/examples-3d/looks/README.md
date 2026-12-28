# Shadows in the courtyard

Open the courtyard at `/looks/?look=vintage`. Compare the shaded ground beside the walls at Medium and High.
High uses a half-resolution depth search. Ultra samples at full resolution. Both apply 60% of the
ambient darkening before the palette and screen effects. The marks under the watchmen are contact pools
placed by the game and stay visible at every level.

Switch to Modern on WebGPU and look at the foot of a crate in sunlight. High takes eight steps toward
the sun and Ultra takes sixteen. Set `contactShadows` to zero in the chosen quality level to isolate
the ambient contribution. Modern on WebGL2 keeps the Low preset.

The [room test](../../3d/tests/features/render-graph/occlusion.spec.ts) measures the two effects separately.
On the shadowed strip beside the box, the 60% setting lowered the average displayed channel by 12.97
out of 255. The test checks the colour before grading against the ambient multiplier to within one byte.
Changing the retro contact step count from zero to sixteen left every pixel unchanged.

## Outlines

Open `/looks/?look=vintage&edges=1&seams=1` and compare it with `/looks/?look=vintage&edges=1`.
Look for single lines along the masonry and at clothing boundaries. The figures' eyes and lips
keep their painted detail. In `/looks/?look=modern&edges=1`, the ink goes on after bloom and temporal
anti-aliasing. Use the same quality level for both sides of a comparison. At night, Low lights
the courtyard with four of its five lanterns. Medium draws all five.
