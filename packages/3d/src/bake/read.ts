import { predictor } from '../appearance/png-predictor.ts'
import { unzlibSync } from 'fflate'
import { joinBytes } from './bytes.ts'
import { ModelError } from '../glb/read.ts'

const jpegStart = 0xffd8
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10]
const signatureBytes = pngSignature.length
const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1
  return value
})
export function crc32(bytes: Uint8Array) {
  let checksum = 0xffffffff
  for (const byte of bytes) checksum = crcTable[(checksum ^ byte) & 255]! ^ (checksum >>> 8)
  return ~checksum >>> 0
}

// unzlibSync skips the zlib trailer. Check it before undoing the PNG filters.
function adler32(bytes: Uint8Array) {
  let sum = 1
  let total = 0
  for (const byte of bytes) {
    sum = (sum + byte) % 65521
    total = (total + sum) % 65521
  }
  return total * 65536 + sum
}

const chunk = { type: 4, payload: 8, checksumBytes: 4 } as const
const chunkOverhead = chunk.payload + chunk.checksumBytes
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
  const decoder = new TextDecoder()
  const chunkName = (offset: number) => decoder.decode(bytes.subarray(offset + chunk.type, offset + chunk.payload))
  if (bytes.length >= 2 && data.getUint16(0) === jpegStart) throw new ModelError('is a JPEG')
  const invalid = new ModelError('is not a valid PNG')
  if (
    bytes.length < signatureBytes + chunkOverhead + header.length ||
    pngSignature.some((byte, index) => bytes[index] !== byte) ||
    chunkName(signatureBytes) !== 'IHDR' ||
    data.getUint32(signatureBytes) !== header.length
  )
    throw invalid
  const fields = bytes.subarray(signatureBytes + chunk.payload)
  const width = data.getUint32(signatureBytes + chunk.payload + header.width),
    height = data.getUint32(signatureBytes + chunk.payload + header.height)
  if (fields[header.bitDepth] !== 8) throw new ModelError('needs 8 bits per channel')
  if (fields[header.interlace]) throw new ModelError('is interlaced')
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
  for (let offset = signatureBytes; ;) {
    if (offset + chunkOverhead > bytes.length) throw invalid
    const end = offset + chunk.payload + data.getUint32(offset)
    if (
      end + chunk.checksumBytes > bytes.length ||
      crc32(bytes.subarray(offset + chunk.type, end)) !== data.getUint32(end)
    )
      throw invalid
    const name = chunkName(offset)
    const part = bytes.subarray(offset + chunk.payload, end)
    if (name === 'IEND') break
    if (name === 'tRNS') transparency = part
    if (name === 'PLTE') palette = part
    if (name === 'IDAT') pieces.push(part)
    offset = end + chunk.checksumBytes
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
  const rgb = new Uint8Array(width * height * (alpha ? 4 : 3))
  let output = 0
  for (let row = 0; row < rows.length; row += stride) {
    if (rows[row]! > 4) throw new ModelError('has an invalid PNG filter')
    for (let index = row + 1; index < row + stride; index++) {
      const previous = index - channels > row
      rows[index] =
        rows[index]! +
        predictor(
          rows[row]!,
          previous ? rows[index - channels]! : 0,
          rows[index - stride] ?? 0,
          previous ? (rows[index - stride - channels] ?? 0) : 0,
        )
    }
    for (let index = row + 1; index < row + stride; index += channels) {
      for (let channel = 0; channel < 3; channel++) {
        const value =
          type === indexedColour ? palette?.[3 * rows[index]! + channel] : rows[index + (channels >= 3 ? channel : 0)]
        if (value === undefined) throw invalid
        rgb[output++] = value
      }
      if (alpha)
        rgb[output++] =
          type === indexedColour
            ? (transparency?.[rows[index]!] ?? 255)
            : channels === 2 || channels === 4
              ? rows[index + channels - 1]!
              : 255
    }
  }
  return { width, height, rgb }
}
