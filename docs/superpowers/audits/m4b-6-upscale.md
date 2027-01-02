# M4B.6e reconstruction and Station 7

Every preset keeps `upscale: 'off'`. The default walk retains its original presentation. The [camera station](/modern/?station=camera) is a separate cutscene shot in the Modern hall. Press Walk to switch between the focused and sharp pictures. Mood changes this camera's atmosphere. Pan to inspect the lamps against the leaves. The station starts on High. If automatic quality drops to Low, use Tier to return to Medium or High for focus. On the software renderer the live view fell to Low after startup. The fixed High captures below keep the aperture comparison repeatable.

## Windows Chromium comparison

The [board](../../../packages/3d/tests/engine/upscale-station7-board.spec.ts) holds the courtyard, camera and 75% scale fixed. It renders twice per setting from a fresh graph, with exposure adaptation and anti-aliasing off. The input is 480 × 270 and the display is 640 × 360. Explicit off matched the omitted choice byte for byte at all four tiers on both backends. Neither allocated an upscale target or ran an upscale pass.

These are tracked texture bytes after the second draw on WebGPU. Each number links to the provisional image. The spatial column excludes two internal half-float targets, which together add 3,686,400 bytes at this size. Include them when comparing memory at the gate.

| Tier | Off | Spatial | Temporal |
| --- | ---: | ---: | ---: |
| Low | [7,098,816](m4b-6-frames/M4B.6e/webgpu-low-off.png) | [7,617,216](m4b-6-frames/M4B.6e/webgpu-low-spatial.png) | Above cap |
| Medium | [16,013,124](m4b-6-frames/M4B.6e/webgpu-medium-off.png) | [16,531,524](m4b-6-frames/M4B.6e/webgpu-medium-spatial.png) | Above cap |
| High | [60,849,572](m4b-6-frames/M4B.6e/webgpu-high-off.png) | [61,367,972](m4b-6-frames/M4B.6e/webgpu-high-spatial.png) | [62,289,576](m4b-6-frames/M4B.6e/webgpu-high-temporal.png) |
| Ultra | [80,060,324](m4b-6-frames/M4B.6e/webgpu-ultra-off.png) | [80,578,724](m4b-6-frames/M4B.6e/webgpu-ultra-spatial.png) | [81,500,328](m4b-6-frames/M4B.6e/webgpu-ultra-temporal.png) |

WebGL2 uses the Low physical presenter at each requested tier. Tracked texture totals were [7,098,816 off](m4b-6-frames/M4B.6e/webgl2-high-off.png), [7,617,216 spatial](m4b-6-frames/M4B.6e/webgl2-high-spatial.png) and [8,538,820 temporal](m4b-6-frames/M4B.6e/webgl2-high-temporal.png). Only High and Ultra allow temporal. The station chooses spatial on lower tiers when the URL requests temporal. The settings schema rejects an out-of-tier value.

The spatial picture makes the lantern posts and the seams between floor tiles more distinct. Temporal softens the stair steps on the sloping parapet. Both backends kept the image upright. A pair of stills cannot establish motion quality. Check disocclusion behind the walking figure at the gate.

- Spatial wraps `FSR1Node` from the pinned renderer. It runs edge-adaptive upsampling followed by contrast-adaptive sharpening. Its internal targets require half-float rendering and match the drawing buffer. Smaller secondary views and devices without those targets use four neighbouring texels with bounded sharpening.
- `TAAUNode` expects a camera it can jitter and motion in clip space. The framework supplies its own projection and UV motion. The temporal path uses the framework's jitter, reprojects with velocity when present, clips history to the four input texels and reduces its weight as colour changes. Without velocity it compares the same screen position. History belongs to the view and advances on its frame counter. The first draw and the first draw after resizing have no history. The second draw has one previous picture.
- D7 keeps the dependency list unchanged. No new preset spends the additional memory. Both reconstruction boards released all tracked buffers and textures.

## Centre parapet joint

The dark line at display pixel (319, 215) in the High temporal pictures comes from the [courtyard masonry](../../../packages/3d/tests/engine/painted-board.ts). The second row has blocks 0.987 units wide on 1-unit centres. The blocks at x = -0.5 and x = 0.5 leave a 0.013-unit gap across the centre. The [second projection sample](../../../packages/3d/src/look-engine/surface/resolve.ts) shifts the image left by a quarter of an input pixel, exposing the gap.

On the second draw, read the red channel of the 480 × 270 `screen` target at (239, 161) before reconstruction. It measured 55 on WebGPU and 67 on WebGL2. With `jitter: false` and temporal reconstruction still active, it measured 194 and 195. In a separate control, moving only the two facing edges to x = 0 with jitter enabled gave 194 and 196. The line disappeared in both controls. The dark sample therefore precedes velocity reprojection, history sampling and colour clamping. The fixture and provisional pictures retain the joint.

## Station 7 review

Compare [f/1.4](m4b-6-frames/M4B.6e/station-f1.4.png), [f/8](m4b-6-frames/M4B.6e/station-f8.png) and [focus disabled](m4b-6-frames/M4B.6e/station-sharp.png) at full resolution. The aperture and shutter change together to hold exposure constant. The focus plane is 3.34 metres away. Check the near lamp on the left and the terrace bulbs on either side of the watchman. The board checks that the figure, near and far lamps and both sets of leaves contribute visible pixels.

At f/1.4 the watchman stays sharp while the lamp discs widen and the fronds soften. The small distant bulbs show visible grain in the [360 × 640 portrait](m4b-6-frames/M4B.6e/station-phone.png). Compare the [phone landscape](m4b-6-frames/M4B.6e/station-landscape.png), [tablet portrait](m4b-6-frames/M4B.6e/station-tablet.png) and [tablet landscape](m4b-6-frames/M4B.6e/station-tablet-landscape.png) before sign-off. The focus shader is unchanged. Both backends passed the existing focal-plane, disc overlap, hole and fringe checks.

Use [spatial](/modern/?station=camera&upscale=spatial), [temporal](/modern/?station=camera&upscale=temporal) and [off at the same scale](/modern/?station=camera&scale=reduced). The [combined shot](/modern/?station=camera&upscale=temporal&motion=on&flare=on&aberration=on&aa=edges&deband=strong) enables camera trails, flare, colour separation, edge smoothing and strong dithering. Less motion suppresses trails, separation and jitter. Try `deband=off` and `deband=light` for the other presets.

## Open measurements

The Windows run uses Chromium software rendering. Complete per-tier CPU and GPU timings for all permitted modes at the Apple M1 Phase 7 Gate. Follow the [budget](m4b-6-budget.md) for the four-tier walkthrough at all five baseline viewports, then measure the station separately. Real phone timings are **owed at the stop**, together with tablet measurements and owner review. All new captures remain provisional.
