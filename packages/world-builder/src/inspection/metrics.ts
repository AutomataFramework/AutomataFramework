import { z } from 'zod'
import { checkPixels, type Picture } from '../pictures/picture.ts'
import { resurrect64 } from '../picture-materials/palette.ts'
const whiteRgb = 0xffffff

const palette = new Set(resurrect64.map((hex) => parseInt(hex.slice(1), 16)))
const renderCount = z.int().nonnegative()
const byteArray = z.instanceof(Uint8Array)
const inspectionLayers = z.object({
  owners: z.array(z.string().min(1)).nonempty(),
  ownerIds: byteArray.or(z.instanceof(Uint16Array)),
  depth: byteArray,
  background: byteArray,
  figure: z.string().min(1),
  lights: renderCount,
  triangles: renderCount,
  drawCalls: renderCount,
})
export type Layers = z.infer<typeof inspectionLayers>

function value(bytes: Uint8Array, offset: number) {
  return Math.round((2126 * bytes[offset]! + 7152 * bytes[offset + 1]! + 722 * bytes[offset + 2]!) / 10000)
}

export function metrics(image: Picture, layers: Layers) {
  checkPixels(image)
  const { width, height, pixels } = image
  if (!inspectionLayers.safeParse(layers).success)
    throw new Error('Supply owner names, figure, depth, background and nonnegative render counts.')
  const { owners, ownerIds, depth, background, figure, lights, triangles, drawCalls } = layers
  const size = width * height
  checkPixels({ width, height, pixels: background })
  if (ownerIds.length !== size || depth.length !== size) throw new Error('Supply one owner and depth per pixel.')
  const histogram = Array<number>(256).fill(0)
  const colours = new Set<number>()
  const counts = new Map<string, number>()
  let dark = 0,
    light = 0,
    near = 0,
    far = 0,
    black = 0,
    white = 0,
    members = 0,
    contrast = 0,
    edges = 0
  for (let index = 0; index < size; index++) {
    const offset = index * 4
    const colour = (pixels[offset]! << 16) | (pixels[offset + 1]! << 8) | pixels[offset + 2]!
    colours.add(colour)
    if (palette.has(colour)) members++
    if (colour === 0) black++
    if (colour === whiteRgb) white++
    const brightness = value(pixels, offset)
    histogram[brightness]!++
    if (brightness < 85) dark++
    if (brightness >= 170) light++
    if (depth[index]! < 85) near++
    if (depth[index]! >= 170) far++
    const id = ownerIds[index]!
    const owner = owners[id]
    if (!owner) throw new Error('Name every owner in the frame.')
    counts.set(owner, (counts.get(owner) ?? 0) + 1)
    if (
      owner === figure &&
      ((index % width > 0 && ownerIds[index - 1] !== id) ||
        (index % width < width - 1 && ownerIds[index + 1] !== id) ||
        (index >= width && ownerIds[index - width] !== id) ||
        (index < size - width && ownerIds[index + width] !== id))
    ) {
      contrast += Math.abs(brightness - value(background, offset))
      edges++
    }
  }
  return {
    histogram,
    bands: { dark: dark / size, mid: (size - dark - light) / size, light: light / size },
    distinctColours: colours.size,
    paletteColours: [...colours].filter((colour) => palette.has(colour)).length,
    paletteShare: members / size,
    ownerShares: Object.fromEntries(Array.from(counts, ([name, count]) => [name, count / size])),
    silhouetteContrast: edges ? contrast / (edges * 255) : 0,
    blackShare: black / size,
    whiteShare: white / size,
    depth: { near: near / size, middle: (size - near - far) / size, far: far / size },
    lights,
    triangles,
    drawCalls,
  }
}
