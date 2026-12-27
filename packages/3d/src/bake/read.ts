import { inflateSync, crc32 } from 'node:zlib'
import { ModelError } from '../glb/read.ts'

const jpegStart = 0xffd8
const pngSignature = '89504e470d0a1a0a'
const signatureBytes = pngSignature.length / 2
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
const filterType = { none: 0, sub: 1, up: 2, average: 3, paeth: 4 } as const

const distance = (value: number) => (value < 0 ? -value : value)
function predictor(filter: number, left: number, above: number, corner: number) {
  if (filter === filterType.none) return 0
  if (filter === filterType.sub) return left
  if (filter === filterType.up) return above
  if (filter === filterType.average) return Math.floor((left + above) / 2)
  if (filter !== filterType.paeth) throw new ModelError('has an invalid PNG filter')
  const a = distance(above - corner),
    b = distance(left - corner),
    c = distance(left + above - 2 * corner)
  return a <= b && a <= c ? left : b <= c ? above : corner
}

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
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length)
  if (data.length >= 2 && data.readUInt16BE(0) === jpegStart) throw new ModelError('is a JPEG')
  const invalid = new ModelError('is not a valid PNG')
  if (
    data.length < signatureBytes + chunkOverhead + header.length ||
    data.toString('hex', 0, signatureBytes) !== pngSignature ||
    data.toString('ascii', signatureBytes + chunk.type, signatureBytes + chunk.payload) !== 'IHDR' ||
    data.readUInt32BE(signatureBytes) !== header.length
  )
    throw invalid
  const fields = data.subarray(signatureBytes + chunk.payload)
  const width = fields.readUInt32BE(header.width),
    height = fields.readUInt32BE(header.height)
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
  const pieces: Buffer[] = []
  let transparency: Buffer | undefined
  let palette: Buffer | undefined
  for (let offset = signatureBytes; ;) {
    if (offset + chunkOverhead > data.length) throw invalid
    const end = offset + chunk.payload + data.readUInt32BE(offset)
    if (
      end + chunk.checksumBytes > data.length ||
      crc32(data.subarray(offset + chunk.type, end)) !== data.readUInt32BE(end)
    )
      throw invalid
    const name = data.toString('ascii', offset + chunk.type, offset + chunk.payload)
    const part = data.subarray(offset + chunk.payload, end)
    if (name === 'IEND') break
    if (name === 'tRNS') transparency = part
    if (name === 'PLTE') palette = part
    if (name === 'IDAT') pieces.push(part)
    offset = end + chunk.checksumBytes
  }
  const stride = width * channels + 1
  let rows: Buffer
  try {
    rows = inflateSync(Buffer.concat(pieces), { maxOutputLength: stride * height })
  } catch {
    throw invalid
  }
  if (rows.length !== stride * height) throw invalid
  const rgb = new Uint8Array(width * height * (alpha ? 4 : 3))
  let output = 0
  for (let row = 0; row < rows.length; row += stride) {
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
