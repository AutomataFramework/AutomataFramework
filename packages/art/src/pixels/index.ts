import { type PixelArtRequest, validateRequest } from './request.ts'
import { processImage } from './unfake/pixel.js'
import { tiledEdgeDetect } from './unfake/edge-detect.js'
import type { Picture } from '../lib/picture.ts'
export { glbPictures } from '../lib/glb.ts'
export { resurrect64 } from '../palette/resurrect64.ts'
export type { Picture }
export type { PixelArtRequest }
/** Reports pixel grid dimensions, palette use and partial transparency. */
export type PixelArtReport = {
  readonly cell: { readonly width: number; readonly height: number }
  readonly width: number
  readonly height: number
  readonly uniqueColours: number
  readonly palette: readonly string[]
  readonly partlyClearPixels: number
}
/** Not a `ContentProblem`: `art` knows nothing of files and paths in a project. The caller adds them. */
export type PixelArtProblem = {
  readonly rule: 'colours' | 'palette' | 'alpha' | 'cell'
  readonly message: string
  readonly fix: string
}
/** What `<name>.art.json` says about a picture that went through the pipeline. The other fields of today stay. */
export type PixelArtMark = PixelArtRequest & { readonly cell: number }

function validate(picture: Picture, request: PixelArtRequest) {
  const { width, height, rgba } = picture
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    rgba.length !== 4 * width * height
  )
    throw Error('Supply one RGBA pixel for each place in the picture.')
  validateRequest(request)
}
function imageOf({ width, height, rgba }: Picture) {
  return { width, height, data: new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.length) }
}
function statistics({ rgba }: Picture) {
  let partlyClearPixels = 0
  const colours = new Set<number>()
  for (let i = 0; i < rgba.length; i += 4) {
    if (!rgba[i + 3]) continue
    if (rgba[i + 3] !== 255) partlyClearPixels++
    colours.add((rgba[i]! << 16) | (rgba[i + 1]! << 8) | rgba[i + 2]!)
  }
  return {
    uniqueColours: colours.size,
    partlyClearPixels,
    palette: Array.from(colours, (colour) => '#' + colour.toString(16).padStart(6, '0')),
  }
}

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
  const { imageData, manifest } = await processImage({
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

// Every transition must coincide with a cell boundary. Invisible RGB values do
// not distinguish two clear pixels. Count evidence only when no size was given.
function enlarged(picture: Picture, known?: number) {
  if (known === 1) return false
  const { width, height, rgba } = picture
  const cell = known ?? tiledEdgeDetect(imageOf(picture))
  if (cell < 2 || (known === undefined && (!Number.isInteger(cell) || cell < 3))) return false
  const changed = (a: number, b: number) =>
    rgba[a + 3] !== rgba[b + 3] ||
    (!!rgba[a + 3] && (rgba[a] !== rgba[b] || rgba[a + 1] !== rgba[b + 1] || rgba[a + 2] !== rgba[b + 2]))
  const border = (position: number) => Math.round(Math.round(position / cell) * cell) === position
  let changes = 0
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4
      if (x && changed(index, index - 4)) {
        if (!border(x)) return false
        changes++
      }
      if (y && changed(index, index - width * 4)) {
        if (!border(y)) return false
        changes++
      }
    }
  return changes >= (known === undefined ? 64 : 1)
}

/**
 * Checks a picture against pixel art constraints.
 * @param picture - Image to inspect.
 * @param request - Expected pixel and colour properties.
 */
export function checkPixelArt(picture: Picture, request: PixelArtRequest): readonly PixelArtProblem[] {
  validate(picture, request)
  const { uniqueColours, palette, partlyClearPixels } = statistics(picture)
  const allowed = request.palette && new Set(request.palette.map((value) => value.toLowerCase()))
  const problems: PixelArtProblem[] = []
  if (uniqueColours > request.maxColours)
    problems.push({
      rule: 'colours',
      message: `The picture has ${uniqueColours} colours. The limit is ${request.maxColours}.`,
      fix: 'Reduce the picture to the requested number of colours.',
    })
  if (allowed && palette.some((value) => !allowed.has(value)))
    problems.push({
      rule: 'palette',
      message: 'The picture uses colours outside its palette.',
      fix: 'Map every solid pixel to its nearest palette colour.',
    })
  if (partlyClearPixels)
    problems.push({
      rule: 'alpha',
      message: 'The picture has partly clear pixels.',
      fix: 'Make each pixel fully clear or fully solid.',
    })
  if (enlarged(picture, request.cell))
    problems.push({
      rule: 'cell',
      message: 'The picture still looks enlarged. Use cell: 1 only for a finished picture.',
      fix: 'Shrink to one pixel per cell, or set cell: 1 if this size is intentional.',
    })
  return problems
}
