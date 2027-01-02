# M4B.4e marks and Station 5

These Chromium captures are provisional. Run `pnpm test:browser --project=small-phone decals-board.spec.ts station-materials.spec.ts` with `AUTOMATA_CAPTURE_DIR` set to an empty directory. Compare the JSON digests with the matching records in [frames-m4b-4.snap](../../../../../tests/characterization/frames-m4b-4.snap).

The 320 by 200 sphere shows the difference between a [projected box](webgl2-physical-decals-visible.png) and a [biased quad](webgl2-retro-decals-visible.png). The box clips where the sphere curves beyond the projection volume. The tests also move a mark off the surface, cover it, let it expire, clear the pool and wrap the last slot. An opaque mark must retain its colour when the frame is read back.

The 640 by 360 [WebGL2](webgl2-station-materials.png) and [WebGPU](webgpu-station-materials.png) views show `/modern/?station=materials`. The left block uses parallax and detail. The right uses triplanar mapping, a height layer and weathering. High and Ultra enable physical finishes. The diamonds are runtime marks. The board ends the menu run and starts a new game before capture. It checks for enamel on both blocks so a stale preview cannot hide missing marks during play. The figure uses the outline recipe with a linked, grown back face. Add `&recipe=rim-highlight` to try the rim recipe.

## Starting from the menu

The following Chromium screenshots show the built example after tapping Play at Low quality. These touch viewports check framing and mark placement. Physical phone and tablet measurements remain due.

![Station 5 during play at 360 by 640](play-360x640.png)

![Station 5 during play at 640 by 360](play-640x360.png)

![Station 5 during play at 768 by 1024](play-768x1024.png)

![Station 5 during play at 1024 by 768](play-1024x768.png)
