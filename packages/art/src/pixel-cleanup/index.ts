import { processImage } from '../vendor/unfake/pixel.js'
import { operations } from './grid.ts'
import {
  validate,
  statistics,
  imageOf,
  type Picture,
  type PixelArtRequest,
  type PixelArtReport,
} from '../pixels/report.ts'
export {
  checkPixelArt,
  type PixelArtReport,
  type PixelArtProblem,
  type PixelArtMark,
  type PixelArtRequest,
  type Picture,
} from '../pixels/report.ts'
export { glbPictures } from '../lib/glb.ts'
export { resurrect64 } from '../palette/resurrect64.ts'
/**
 * Cleans raster pixels under a set of art constraints.
 * @param picture - Original image.
 * @param request - Cleanup rules and colour limits.
 */
export async function cleanPixelArt(
  picture: Picture,
  request: PixelArtRequest,
): Promise<{ readonly picture: Picture; readonly report: PixelArtReport }> {
  validate(picture, request)
  if ((request.cell ?? 1) > Math.min(picture.width, picture.height)) throw Error('Use a cell that fits in the picture.')
  const { imageData, manifest } = await processImage(operations, {
    image: imageOf(picture),
    maxColors: request.maxColours,
    manualScale: request.cell ?? null,
    fixedPalette: request.palette ?? null,
  })
  const { width, height, data } = imageData
  const result = { width, height, rgba: new Uint8Array(data) }
  const detection = manifest.processing_steps.scale_detection
  const period = detection.grid?.period
  const cell = { width: period?.[0] ?? detection.detected_scale, height: period?.[1] ?? detection.detected_scale }
  return { picture: result, report: { cell, width, height, ...statistics(result) } }
}
