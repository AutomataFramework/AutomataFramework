import { joinBytes, readPngChunks, unfilterPng } from '@automataframework/core'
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
  const invalid = Error('Invalid RGBM PNG')
  let chunks
  try {
    chunks = readPngChunks(png)
  } catch {
    throw invalid
  }
  const header = chunks[0]
  if (header?.type !== 'IHDR' || header.data.length !== 13) throw invalid
  const fields = header.data
  const view = new DataView(fields.buffer, fields.byteOffset, fields.length)
  const width = view.getUint32(0)
  const height = view.getUint32(4)
  if (
    !width ||
    !height ||
    width > 2048 ||
    height > 2048 ||
    fields[8] !== 8 ||
    fields[9] !== 6 ||
    fields[10] ||
    fields[11] ||
    fields[12]
  )
    throw invalid
  const parts = chunks.filter((chunk) => chunk.type === 'IDAT').map((chunk) => chunk.data)
  if (!parts.length) throw invalid
  const stream = new Blob([Uint8Array.from(joinBytes(parts))]).stream()
  const rows = new Uint8Array(await new Response(stream.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())
  if (rows.length !== height * (width * 4 + 1)) throw Error('Invalid RGBM rows')
  try {
    return { width, height, bytes: unfilterPng(rows, width, height, 4) }
  } catch {
    throw Error('Invalid RGBM filter')
  }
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
