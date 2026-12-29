import { adler32, joinBytes, readPngChunks, unfilterPng } from '@automataframework/core'
import { unzlibSync } from 'fflate'
import { ModelError } from '../glb/read.ts'

const jpegStart = 0xffd8
const header = {
  length: 13,
  width: 0,
  height: 4,
  bitDepth: 8,
  colourType: 9,
  compression: 10,
  filter: 11,
  interlace: 12,
} as const
const maxPixels = 64 * 1024 * 1024
const channelsByType = [1, 0, 3, 1, 2, 0, 4] as const
const indexedColour = 3
export function readPng(bytes: Uint8Array) {
  return decode(bytes, false)
}
/**
 * Decodes an image into dimensions and RGBA pixels.
 * @param bytes - Encoded image contents.
 */
export function readRgba(bytes: Uint8Array) {
  const { width, height, rgb: pixels } = decode(bytes, true)
  return { width, height, pixels }
}
function decode(bytes: Uint8Array, alpha: boolean) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  if (bytes.length >= 2 && data.getUint16(0) === jpegStart) throw new ModelError('is a JPEG')
  const invalid = new ModelError('is not a valid PNG')
  // Report unsupported formats before a damaged header checksum masks the reason.
  if (bytes.length >= 33 && data.getUint32(12) === 0x49484452) {
    if (bytes[16 + header.bitDepth] !== 8) throw new ModelError('needs 8 bits per channel')
    if (bytes[16 + header.interlace]) throw new ModelError('is interlaced')
  }
  let chunks
  try {
    chunks = readPngChunks(bytes)
  } catch {
    throw invalid
  }
  const first = chunks[0]
  if (first?.type !== 'IHDR' || first.data.length !== header.length) throw invalid
  const fields = first.data
  const dimensions = new DataView(fields.buffer, fields.byteOffset, fields.length)
  const width = dimensions.getUint32(header.width)
  const height = dimensions.getUint32(header.height)
  const type = fields[header.colourType]!
  const channels = channelsByType[type]
  if (
    !width ||
    !height ||
    width * height > maxPixels ||
    !channels ||
    fields[header.compression] ||
    fields[header.filter]
  )
    throw invalid
  const pieces: Uint8Array[] = []
  let transparency: Uint8Array | undefined
  let palette: Uint8Array | undefined
  for (const { type: name, data: part } of chunks) {
    if (name === 'tRNS') transparency = part
    if (name === 'PLTE') palette = part
    if (name === 'IDAT') pieces.push(part)
  }
  const stride = width * channels + 1
  let rows: Uint8Array
  try {
    const compressed = joinBytes(pieces)
    rows = unzlibSync(compressed, { out: new Uint8Array(stride * height + 1) })
    if (
      rows.length !== stride * height ||
      adler32(rows) !== new DataView(compressed.buffer).getUint32(compressed.length - 4)
    )
      throw invalid
  } catch {
    throw invalid
  }
  let pixels
  try {
    pixels = unfilterPng(rows, width, height, channels)
  } catch {
    throw new ModelError('has an invalid PNG filter')
  }
  const rgb = new Uint8Array(width * height * (alpha ? 4 : 3))
  let output = 0
  for (let index = 0; index < pixels.length; index += channels) {
    for (let channel = 0; channel < 3; channel++) {
      const value =
        type === indexedColour ? palette?.[3 * pixels[index]! + channel] : pixels[index + (channels >= 3 ? channel : 0)]
      if (value === undefined) throw invalid
      rgb[output++] = value
    }
    if (alpha)
      rgb[output++] =
        type === indexedColour
          ? (transparency?.[pixels[index]!] ?? 255)
          : channels === 2 || channels === 4
            ? pixels[index + channels - 1]!
            : 255
  }
  return { width, height, rgb }
}
