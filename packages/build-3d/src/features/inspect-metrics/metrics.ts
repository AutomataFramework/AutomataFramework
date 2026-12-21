import { z } from 'zod'
import { checkPixels, type Picture } from '../pictures/picture.ts'

// Resurrect 64, in palette order.
const palette = new Set(
  `2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2
   c7dcd0 ffffff 6e2727 b33831 ea4f36 f57d4a ae2334 e83b3b
   fb6b1d f79617 f9c22b 7a3045 9e4539 cd683d e6904e fbb954
   4c3e24 676633 a2a947 d5e04b fbff86 165a4c 239063 1ebc73
   91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65
   0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 4d9be6
   8fd3ff 45293f 6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f
   cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 fdcbb0`
    .split(/\s+/)
    .map((hex) => Number.parseInt(hex, 16)),
)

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
    if (colour === 0xffffff) white++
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
