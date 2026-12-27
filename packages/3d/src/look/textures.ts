import { predictor } from '../appearance/png-predictor.ts'
import type { TextureSource } from '../geometry/batches.ts'
type Pictures = Readonly<Record<string, TextureSource>>
/** Share one selection between Vintage textures and Modern material overrides. */
export function materialTextures({
  textures,
  source,
  palette,
}: {
  textures: 'source' | 'palette'
  source: Pictures
  palette: Pictures
}) {
  const selected = textures === 'palette' ? { ...source, ...palette } : source
  const materials = Object.fromEntries(Object.entries(selected).map(([name, texture]) => [name, { texture }]))
  return { textures: selected, materials }
}

/**
 * Load the material copies listed by the environment build.
 * @param read - Reads image resources.
 * @param folder - Directory containing material pictures.
 */
export async function loadMaterialPictures(read: (path: string) => Promise<Blob>, folder: string) {
  const { outputs } = JSON.parse(await (await read(folder + '/manifest.json')).text()) as {
    outputs: { path: string }[]
  }
  const palette: Record<string, TextureSource> = {}
  await Promise.all(
    outputs.map(async ({ path }) => {
      const name = /\/materials\/([^/]+)\.palette\.png$/.exec(path)?.[1]
      if (!name) return
      const picture = await createImageBitmap(await read(folder + '/materials/' + name + '.palette.png'), {
        colorSpaceConversion: 'none',
      })
      const { width, height } = picture
      const context = new OffscreenCanvas(width, height).getContext('2d')!
      context.drawImage(picture, 0, 0)
      picture.close()
      palette[name] = { width, height, bytes: new Uint8Array(context.getImageData(0, 0, width, height).data.buffer) }
    }),
  )
  return palette
}

// Stock textures and baked lightmaps use one RGBA stream. Canvas loses RGB at zero alpha.
export async function decodeRgba(png: Uint8Array) {
  const view = new DataView(png.buffer, png.byteOffset, png.length)
  if (png.length < 45 || 41 + view.getUint32(33) > png.length) throw Error('Invalid RGBM PNG')
  const width = view.getUint32(16),
    height = view.getUint32(20),
    stride = width * 4
  if (width > 2048 || height > 2048 || view.getUint32(37) !== 0x49444154 || png[25] !== 6)
    throw Error('Invalid RGBM PNG')
  const stream = new Blob([Uint8Array.from(png.subarray(41, 41 + view.getUint32(33)))]).stream()
  const rows = new Uint8Array(await new Response(stream.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())
  if (rows.length !== height * (stride + 1)) throw Error('Invalid RGBM rows')
  const bytes = new Uint8Array(height * stride)
  for (let y = 0; y < height; y++) {
    const filter = rows[y * (stride + 1)]!
    if (filter > 4) throw Error('Invalid RGBM filter')
    for (let i = y * stride; i < (y + 1) * stride; i++) {
      const previous = i % stride >= 4
      bytes[i] =
        rows[i + y + 1]! +
        predictor(
          filter,
          previous ? bytes[i - 4]! : 0,
          bytes[i - stride] ?? 0,
          previous ? (bytes[i - stride - 4] ?? 0) : 0,
        )
    }
  }
  return { width, height, bytes }
}

/**
 * Reads the unique map names of built materials from the stock textures folder.
 * @param read - Reads a PNG relative to the textures folder.
 * @param names - Map keys such as 'brick-colour' from the material's maps.
 */
export async function loadStockTextures(read: (path: string) => Promise<Blob>, names: Iterable<string>) {
  const pictures: Record<string, TextureSource> = {}
  await Promise.all(
    Array.from(new Set(names), async (name) => {
      const blob = await read(name.replace(/-(colour|roughness|normal)$/, '.$1') + '.png')
      pictures[name] = await decodeRgba(new Uint8Array(await blob.arrayBuffer()))
    }),
  )
  return pictures
}
