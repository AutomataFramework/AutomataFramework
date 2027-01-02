# M4B.4e marks and Station 5

These Chromium captures are provisional. Run `pnpm test:browser --project=small-phone decals-board.spec.ts station-materials.spec.ts` with `AUTOMATA_CAPTURE_DIR` set to an empty directory. Compare the JSON digests with the matching records in [frames-m4b-4.snap](../../../../../tests/characterization/frames-m4b-4.snap).

The 320 by 200 sphere shows the difference between a [projected box](webgl2-physical-decals-visible.png) and a [biased quad](webgl2-retro-decals-visible.png). The box clips where the sphere curves beyond the projection volume. The tests also move a mark off the surface, cover it, let it expire, clear the pool and wrap the last slot. The tests sample the opaque mark after each look's display transform. Vintage also wraps a three-slot pool and checks the centre of a 50-line frame inside a 100-line target.

The 640 by 360 [WebGL2](webgl2-station-materials.png) and [WebGPU](webgpu-station-materials.png) views show `/modern/?station=materials`. The left block uses parallax and detail. The right uses triplanar mapping, a height layer and weathering. High and Ultra enable physical finishes. The diamonds are runtime marks. At the centres of both diamonds, the copper pixels read (221, 162, 84) on WebGL2 and (221, 161, 84) on WebGPU. The board ends the menu run and starts a new game before capture. It checks for enamel on both blocks so a stale preview cannot hide missing marks during play. The figure uses the outline recipe with a linked, grown back face. At High, both renderers show the authored outline at RGB (5, 10, 26). The test rejects the blue halo at (26, 45, 90).

Add `&recipe=rim-highlight` to see the cyan Fresnel rim on [WebGL2](webgl2-station-materials-rim.png) and [WebGPU](webgpu-station-materials-rim.png). Compare with `&recipe=off`, which sets the same pass to zero strength. The test counts pixels on the figure where green and blue brighten more than red. It also checks the HDR target for non-finite samples before releasing the scene.

## Starting from the menu

The following Chromium screenshots show the built example at Low quality. Tap **Tap to try**, confirm the language with **Go on**, then tap **Start**. These touch viewports check framing and mark placement. Physical phone and tablet measurements remain due.

![Station 5 during play at 360 by 640](play-360x640.png)

![Station 5 during play at 640 by 360](play-640x360.png)

![Station 5 during play at 768 by 1024](play-768x1024.png)

![Station 5 during play at 1024 by 768](play-1024x768.png)
