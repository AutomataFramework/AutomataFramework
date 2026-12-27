import { deflate } from '../codecs/deflate.ts'
import { checkPixels, type Picture } from './picture.ts'

const checksums = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0)
  return value
})

function joinBytes(pieces: Uint8Array[]) {
  const bytes = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length, 0))
  let offset = 0
  for (const piece of pieces) {
    bytes.set(piece, offset)
    offset += piece.length
  }
  return bytes
}

function word(value: number) {
  const bytes = new Uint8Array(4)
  new DataView(bytes.buffer).setUint32(0, value)
  return bytes
}
function chunk(name: 'IHDR' | 'PLTE' | 'tRNS' | 'IDAT' | 'IEND', data: Uint8Array) {
  const body = joinBytes([new TextEncoder().encode(name), data])
  let crc = 0xffffffff
  for (const byte of body) crc = checksums[(crc ^ byte) & 255]! ^ (crc >>> 8)
  return joinBytes([word(data.length), body, word(~crc >>> 0)])
}

function paeth(left: number, above: number, corner: number) {
  const estimate = left + above - corner
  const horizontal = Math.abs(estimate - left)
  const vertical = Math.abs(estimate - above)
  const nearest = Math.min(horizontal, vertical, Math.abs(estimate - corner))
  return nearest === horizontal ? left : nearest === vertical ? above : corner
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
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    chunk('IHDR', joinBytes([word(width), word(height), Uint8Array.of(8, indexed ? 3 : alpha ? 6 : 2, 0, 0, 0)])),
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
  const rows = filterRows(pixels, width, height, indexed ? 1 : alpha ? 4 : 3)
  return joinBytes([...chunks, chunk('IDAT', deflate(rows)), chunk('IEND', new Uint8Array(0))])
}

function magnitude(value: number) {
  // Score the low byte as a signed residual, including differences outside [-128, 127].
  return Math.abs((value << 24) >> 24)
}

function filterRows(pixels: Uint8Array, width: number, height: number, channels: 1 | 3 | 4) {
  const stride = width * channels
  const rows = new Uint8Array((stride + 1) * height)
  // A zero pixel before each raw row supplies the left edge for all three layouts.
  let previous = new Uint8Array(stride + channels)
  let current = new Uint8Array(stride + channels)
  const candidates = new Uint8Array(4 * stride)
  let source = 0
  for (let y = 0; y < height; y++) {
    let none = 0
    let sub = 0
    let up = 0
    let average = 0
    let paethScore = 0
    for (let i = 0; i < stride; i++) {
      const value = pixels[source++]!
      if (channels === 3 && (source & 3) === 3) source++
      const left = current[i]!
      const above = previous[i + channels]!
      const corner = previous[i]!
      const horizontal = value - left
      const vertical = value - above
      const mean = value - ((left + above) >> 1)
      const predicted = value - paeth(left, above, corner)
      current[i + channels] = value
      candidates[i] = horizontal
      candidates[stride + i] = vertical
      candidates[2 * stride + i] = mean
      candidates[3 * stride + i] = predicted
      none += magnitude(value)
      sub += magnitude(horizontal)
      up += magnitude(vertical)
      average += magnitude(mean)
      paethScore += magnitude(predicted)
    }
    const scores = [none, sub, up, average, paethScore]
    const best = scores.indexOf(Math.min(...scores))
    const offset = y * (stride + 1)
    rows[offset] = best
    const row = best === 0 ? current.subarray(channels) : candidates.subarray((best - 1) * stride, best * stride)
    rows.set(row, offset + 1)
    const swap = current
    current = previous
    previous = swap
  }
  return rows
}
