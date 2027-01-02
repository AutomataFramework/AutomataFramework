# M4B.4d material board

These 384 by 192 Chromium readbacks are provisional. Run `pnpm test:browser --project=small-phone layers-lobes-weathering-board.spec.ts` with `AUTOMATA_CAPTURE_DIR` set to an empty directory. Compare the presented pixel digests in the resulting JSON files with the records in [frames-m4b-4.snap](../../../../../tests/characterization/frames-m4b-4.snap).

## Figure comparisons

The mesh is on the left and the splat figure on the right. Compare [WebGPU](webgpu-materials-lobes.png) and [WebGL2](webgl2-materials-lobes.png) with the matching `without-` pictures. Removing each lobe must change pixels on both sides. Checking each half separately catches a missing splat binding even when the mesh changes. The two figures use different geometry and pigment, so compare each figure with itself.

The roughness and metallic pictures change one overlay channel at a time. The full board uses a point light. The away and spot pictures turn a spotlight away from the figures and back towards them. Subsurface uses wrapped diffuse lighting. Transmission samples the refracted probe or sky direction.

## Scene comparisons

The layers picture applies the red vertex paint channel, a height ramp over the first world metre and the slope in that order. The Modern map picture replaces the slope with the mask texture's red channel. Vintage skips map layers to fit the WebGL2 texture limit. Its weathered picture must match the same material with the map layer removed. Wear, dirt and growth appear alone and together. Omitted weather channels use sector defaults on materials that opt into weathering or layers.

Off and omitted must match byte for byte, as must the two Vintage pictures with and without lobes and the repeated combined surface. Direct-only lighting must match with lobes enabled and disabled. Both backend runs must release every tracked buffer and texture.
