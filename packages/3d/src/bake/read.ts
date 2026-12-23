import { inflateSync, crc32 } from 'node:zlib'
import { ModelError } from '../glb/read.ts'

const distance = (value: number) => (value < 0 ? -value : value)
function predictor(filter: number, left: number, above: number, corner: number) {
  if (filter === 0) return 0
  if (filter === 1) return left
  if (filter === 2) return above
  if (filter === 3) return Math.floor((left + above) / 2)
  if (filter !== 4) throw new ModelError('has an invalid PNG filter')
  const a = distance(above - corner),
    b = distance(left - corner),
    c = distance(left + above - 2 * corner)
  return a <= b && a <= c ? left : b <= c ? above : corner
}

export function readPng(bytes: Uint8Array) {
  return decode(bytes, false)
}
export function readRgba3D(bytes: Uint8Array) {
  const { width, height, rgb: pixels } = decode(bytes, true)
  return { width, height, pixels }
}
function decode(bytes: Uint8Array, alpha: boolean) {
  const data = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length)
  if (data[0] === 255 && data[1] === 216) throw new ModelError('is a JPEG')
  const invalid = new ModelError('is not a valid PNG')
  if (
    data.length < 33 ||
    data.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
    data.toString('ascii', 12, 16) !== 'IHDR' ||
    data.readUInt32BE(8) !== 13
  )
    throw invalid
  const width = data.readUInt32BE(16),
    height = data.readUInt32BE(20)
  if (data[24] !== 8) throw new ModelError('needs 8 bits per channel')
  if (data[28]) throw new ModelError('is interlaced')
  const type = data[25]!
  const channels = [1, 0, 3, 1, 2, 0, 4][type]
  if (!width || !height || width * height > 67108864 || !channels || data[26] || data[27]) throw invalid
  const pieces: Buffer[] = []
  let transparency: Buffer | undefined
  let palette: Buffer | undefined
  for (let offset = 8; ;) {
    if (offset + 12 > data.length) throw invalid
    const end = offset + 8 + data.readUInt32BE(offset)
    if (end + 4 > data.length || crc32(data.subarray(offset + 4, end)) !== data.readUInt32BE(end)) throw invalid
    const name = data.toString('ascii', offset + 4, offset + 8)
    const part = data.subarray(offset + 8, end)
    if (name === 'IEND') break
    if (name === 'tRNS') transparency = part
    if (name === 'PLTE') palette = part
    if (name === 'IDAT') pieces.push(part)
    offset = end + 4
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
        const value = type === 3 ? palette?.[3 * rows[index]! + channel] : rows[index + (channels >= 3 ? channel : 0)]
        if (value === undefined) throw invalid
        rgb[output++] = value
      }
      if (alpha)
        rgb[output++] =
          type === 3
            ? (transparency?.[rows[index]!] ?? 255)
            : channels === 2 || channels === 4
              ? rows[index + channels - 1]!
              : 255
    }
  }
  return { width, height, rgb }
}
