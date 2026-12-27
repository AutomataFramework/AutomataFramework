// Node-only PNG input and output. The pixels entry works on decoded bytes.
import type { Picture } from './picture.ts'
import { deflateSync, inflateSync } from 'node:zlib'

const pngSignature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
const headerOffset = {
  width: 16,
  height: 20,
  bitDepth: 24,
  colourType: 25,
  compression: 26,
  filterMethod: 27,
  interlace: 28,
}
const colourType = { grey: 0, rgb: 2, indexed: 3, greyAlpha: 4, rgba: 6 }
const rowFilter = { none: 0, sub: 1, up: 2, average: 3, paeth: 4 }
const maxPaletteBytes = 768
const crc32Polynomial = 0xedb88320
const crc32XorMask = 0xffffffff

const table = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? crc32Polynomial ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

/** The CRC-32 every PNG chunk ends with. */
export function crc32(bytes: Uint8Array): number {
  let c = crc32XorMask
  for (const b of bytes) c = (table[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8)
  return (c ^ crc32XorMask) >>> 0
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  out.set(new TextEncoder().encode(type), 4)
  out.set(data, 8)
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)))
  return out
}

/**
 * An 8-bit RGBA PNG of `rgba` (four bytes a pixel, rows top to bottom).
 * @param width - Width in pixels.
 * @param height - Height in pixels.
 * @param rgba - RGBA bytes in row order.
 */
export function encodePng(width: number, height: number, rgba: Uint8Array): Uint8Array {
  return png(width, height, rgba, 4)
}

/** Opaque albedo textures must have no alpha channel. Keep it for transparent sprites. */
export function encodeCleanPng({ width, height, rgba }: Picture): Uint8Array {
  for (let index = 3; index < rgba.length; index += 4) if (rgba[index] !== 255) return encodePng(width, height, rgba)
  return png(width, height, rgba, 3)
}

function png(width: number, height: number, rgba: Uint8Array, channels: 3 | 4) {
  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  header.set([8, channels === 4 ? colourType.rgba : colourType.rgb, 0, 0, 0], 8)
  // Each row starts with filter type 0 (none).
  const stride = width * channels
  const rows = new Uint8Array(height * (stride + 1))
  for (let y = 0; y < height; y++) {
    let target = y * (stride + 1) + 1
    const start = y * width * 4
    if (channels === 4) rows.set(rgba.subarray(start, start + stride), target)
    else
      for (let source = start; source < start + width * 4; source += 4) {
        rows[target++] = rgba[source]!
        rows[target++] = rgba[source + 1]!
        rows[target++] = rgba[source + 2]!
      }
  }
  const parts = [pngSignature, chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', new Uint8Array())]
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}

const distance = (value: number) => (value < 0 ? -value : value)
function predictor(filter: number, left: number, above: number, corner: number) {
  if (filter === rowFilter.none) return 0
  if (filter === rowFilter.sub) return left
  if (filter === rowFilter.up) return above
  if (filter === rowFilter.average) return Math.floor((left + above) / 2)
  if (filter !== rowFilter.paeth) throw Error('The PNG has an invalid row filter.')
  const a = distance(above - corner),
    b = distance(left - corner),
    c = distance(left + above - 2 * corner)
  return a <= b && a <= c ? left : b <= c ? above : corner
}

/**
 * Reads non-interlaced eight-bit PNG files. Limit inflation before allocating the output.
 * @param bytes - Encoded PNG contents.
 */
export function decodePng(bytes: Uint8Array): Picture {
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length)
  const invalid = Error('The PNG is damaged or incomplete.')
  if (
    data.length < 33 ||
    !data.subarray(0, pngSignature.length).equals(pngSignature) ||
    data.readUInt32BE(pngSignature.length) !== 13 ||
    data.toString('latin1', 12, 16) !== 'IHDR'
  )
    throw invalid
  const width = data.readUInt32BE(headerOffset.width),
    height = data.readUInt32BE(headerOffset.height),
    type = data[headerOffset.colourType]!
  const channels = [1, 0, 3, 1, 2, 0, 4][type]
  if (!width || !height || !channels || data[headerOffset.compression] || data[headerOffset.filterMethod]) throw invalid
  if (width * height > 10_000_000) throw Error('Use a PNG with at most 10 million pixels.')
  if (data[headerOffset.bitDepth] !== 8)
    throw Error('Save the PNG with 8 bits per channel instead of ' + data[headerOffset.bitDepth] + ' bits.')
  if (data[headerOffset.interlace]) throw Error('Save the PNG without interlacing.')
  const parts: Buffer[] = []
  let palette: Buffer | undefined,
    alpha: Buffer | undefined,
    ended = false
  for (let offset = pngSignature.length; ;) {
    if (offset + 12 > data.length) throw invalid
    const end = offset + 8 + data.readUInt32BE(offset)
    if (end + 4 > data.length || crc32(data.subarray(offset + 4, end)) !== data.readUInt32BE(end)) throw invalid
    const name = data.toString('latin1', offset + 4, offset + 8),
      part = data.subarray(offset + 8, end)
    if (!/^[a-zA-Z]{2}[A-Z][a-zA-Z]$/.test(name)) throw invalid
    if (parts.length && name !== 'IDAT') ended = true
    if (name === 'IEND') {
      if (part.length || end + 4 !== data.length || !parts.length) throw invalid
      break
    } else if (name === 'PLTE') {
      if (
        palette ||
        alpha ||
        parts.length ||
        !part.length ||
        part.length % 3 ||
        part.length > maxPaletteBytes ||
        type === colourType.grey ||
        type === colourType.greyAlpha
      )
        throw invalid
      palette = part
    } else if (name === 'tRNS') {
      if (
        alpha ||
        parts.length ||
        type >= colourType.greyAlpha ||
        (type === colourType.indexed
          ? !palette || !part.length || part.length > palette.length / 3
          : part.length !== channels * 2)
      )
        throw invalid
      alpha = part
    } else if (name === 'IDAT') {
      if (ended || (type === colourType.indexed && !palette)) throw invalid
      parts.push(part)
    } else if (offset !== pngSignature.length && /^[A-Z]/.test(name)) throw invalid
    offset = end + 4
  }
  const stride = width * channels + 1
  let rows: Buffer
  try {
    rows = inflateSync(Buffer.concat(parts), { maxOutputLength: stride * height })
  } catch {
    throw invalid
  }
  if (rows.length !== stride * height) throw invalid
  const rgba = new Uint8Array(width * height * 4)
  let output = 0
  for (let row = 0; row < rows.length; row += stride) {
    for (let index = row + 1; index < row + stride; index++) {
      const left = index - channels > row
      rows[index] =
        rows[index]! +
        predictor(
          rows[row]!,
          left ? rows[index - channels]! : 0,
          rows[index - stride] ?? 0,
          left ? (rows[index - stride - channels] ?? 0) : 0,
        )
    }
    for (let index = row + 1; index < row + stride; index += channels) {
      let transparent = !!alpha
      for (let channel = 0; channel < 3; channel++) {
        const component = channels >= 3 ? channel : 0
        const value = type === colourType.indexed ? palette?.[3 * rows[index]! + channel] : rows[index + component]
        if (value === undefined) throw invalid
        rgba[output++] = value
        if (type !== colourType.indexed && value !== alpha?.readUInt16BE(component * 2)) transparent = false
      }
      rgba[output++] =
        type === colourType.indexed
          ? (alpha?.[rows[index]!] ?? 255)
          : type >= colourType.greyAlpha
            ? rows[index + channels - 1]!
            : transparent
              ? 0
              : 255
    }
  }
  return { width, height, rgba }
}
