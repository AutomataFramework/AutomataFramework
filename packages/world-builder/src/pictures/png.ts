import { deflate } from '../codecs/deflate.ts'
import { checkPixels, type Picture } from './picture.ts'

const checksums = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0)
  return value
})

function word(value: number) {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32BE(value)
  return bytes
}
function chunk(name: 'IHDR' | 'PLTE' | 'tRNS' | 'IDAT' | 'IEND', data: Uint8Array) {
  const body = Buffer.concat([Buffer.from(name), data])
  let crc = 0xffffffff
  for (const byte of body) crc = checksums[(crc ^ byte) & 255]! ^ (crc >>> 8)
  return Buffer.concat([word(data.length), body, word(~crc >>> 0)])
}

type IndexedPicture = {
  width: number
  height: number
  indices: Uint8Array
  palette: Uint8Array
  transparency?: Uint8Array
}

/**
 * Write RGB or RGBA from RGBA, or one byte per palette index with optional alpha per entry.
 * @param image - Raster or indexed picture.
 * @param alpha - Whether to include transparency.
 */
export function writePng(image: Picture | IndexedPicture, alpha = false): Uint8Array {
  const { width, height } = image
  const indexed = 'indices' in image
  const pixels = indexed ? image.indices : image.pixels
  checkPixels({ width, height, pixels }, indexed ? 1 : 4)
  const chunks = [
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([word(width), word(height), Buffer.from([8, indexed ? 3 : alpha ? 6 : 2, 0, 0, 0])])),
  ]
  if (indexed) {
    const { palette, transparency } = image
    const entries = palette.length / 3
    if (!Number.isInteger(entries) || entries > 256 || pixels.some((index) => index >= entries))
      throw new Error('Supply an RGB palette with an entry for each index and at most 256 colours.')
    chunks.push(chunk('PLTE', palette))
    if (transparency) {
      if (!transparency.length || transparency.length > entries)
        throw new Error('Supply alpha values for palette entries only.')
      chunks.push(chunk('tRNS', transparency))
    }
  }
  const channels = indexed ? 1 : alpha ? 4 : 3
  const rows = Buffer.alloc((width * channels + 1) * height)
  let target = 0,
    source = 0
  for (let y = 0; y < height; y++) {
    rows[target++] = 1 // Sub filter
    for (let x = 0; x < width; x++) {
      for (let channel = 0; channel < channels; channel++) {
        const left = x ? pixels[source - (indexed ? 1 : 4)]! : 0
        rows[target++] = pixels[source++]! - left
      }
      if (!indexed && !alpha) source++
    }
  }
  return Buffer.concat([...chunks, chunk('IDAT', deflate(rows)), chunk('IEND', Buffer.alloc(0))])
}
