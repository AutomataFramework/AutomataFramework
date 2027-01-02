/**
 * Copies byte sequences into one array in the order supplied.
 * @param parts - Byte ranges to copy, which may be empty or share storage.
 * @returns A new array containing the joined bytes.
 */
export function joinBytes(parts: readonly Uint8Array[]): Uint8Array {
  const bytes = new Uint8Array(parts.reduce((length, part) => length + part.length, 0))
  let offset = 0
  for (const part of parts) {
    bytes.set(part, offset)
    offset += part.length
  }
  return bytes
}

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1
  return value
})
/**
 * Computes the unsigned CRC-32 used by PNG chunks.
 * @param bytes - Next bytes in the stream.
 * @param seed - Result from the preceding bytes, or zero for a new stream.
 */
export function crc32(bytes: Uint8Array, seed = 0): number {
  let checksum = ~seed
  for (let i = 0; i < bytes.length; i++) checksum = crcTable[(checksum ^ bytes[i]!) & 255]! ^ (checksum >>> 8)
  return ~checksum >>> 0
}

/**
 * Computes the Adler-32 trailer of a zlib stream.
 * @param bytes - Uncompressed bytes.
 */
export function adler32(bytes: Uint8Array): number {
  let sum = 1
  let total = 0
  // Even with all bytes at 255, both sums stay below 2^31 for 3,000 bytes.
  for (let start = 0; start < bytes.length; start += 3000) {
    const end = Math.min(start + 3000, bytes.length)
    for (let i = start; i < end; i++) {
      sum += bytes[i]!
      total += sum
    }
    sum %= 65521
    total %= 65521
  }
  return total * 65536 + sum
}

/** A four-letter PNG chunk name and its payload, excluding length and checksum. */
export type PngChunk = { type: string; data: Uint8Array }

const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10)
const chunkName = /^[a-zA-Z]{2}[A-Z][a-zA-Z]$/

/**
 * Checks the signature, framing and CRC of every chunk through IEND.
 * @param bytes - Complete PNG file. Returned payloads share its storage.
 */
export function readPngChunks(bytes: Uint8Array): PngChunk[] {
  if (signature.some((byte, index) => bytes[index] !== byte)) throw Error('Invalid PNG signature')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  const chunks: PngChunk[] = []
  for (let offset = signature.length; offset + 12 <= bytes.length;) {
    const end = offset + 8 + view.getUint32(offset)
    if (end + 4 > bytes.length) throw Error('Truncated PNG chunk')
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))
    if (!chunkName.test(type)) throw Error('Invalid PNG chunk type')
    if (crc32(bytes.subarray(offset + 4, end)) !== view.getUint32(end)) throw Error('Invalid PNG checksum for ' + type)
    const data = bytes.subarray(offset + 8, end)
    chunks.push({ type, data })
    offset = end + 4
    if (type === 'IEND') {
      if (data.length || offset !== bytes.length) throw Error('Invalid PNG end')
      return chunks
    }
  }
  throw Error('Missing or truncated PNG end')
}

/**
 * Frames compressed image data and metadata with a PNG signature, lengths and checksums.
 * @param chunks - Chunks in file order, including the final empty IEND.
 */
export function writePngChunks(chunks: readonly PngChunk[]): Uint8Array {
  const bytes = new Uint8Array(chunks.reduce((size, chunk) => size + 12 + chunk.data.length, signature.length))
  const view = new DataView(bytes.buffer)
  bytes.set(signature)
  let offset = signature.length
  for (const { type, data } of chunks) {
    if (!chunkName.test(type)) throw Error('Invalid PNG chunk type')
    view.setUint32(offset, data.length)
    for (let index = 0; index < 4; index++) bytes[offset + 4 + index] = type.charCodeAt(index)
    bytes.set(data, offset + 8)
    const end = offset + 8 + data.length
    view.setUint32(end, crc32(bytes.subarray(offset + 4, end)))
    offset = end + 4
  }
  return bytes
}

/**
 * Predicts one channel from its three already decoded neighbours.
 * @param left - Previous pixel in this row.
 * @param above - Pixel in the previous row.
 * @param upperLeft - Previous pixel in the previous row.
 */
export function paeth(left: number, above: number, upperLeft: number): number {
  const horizontal = Math.abs(above - upperLeft)
  const vertical = Math.abs(left - upperLeft)
  const diagonal = Math.abs(left + above - 2 * upperLeft)
  return horizontal <= vertical && horizontal <= diagonal ? left : vertical <= diagonal ? above : upperLeft
}

function prediction(filter: number, left: number, above: number, corner: number) {
  if (filter === 0) return 0
  if (filter === 1) return left
  if (filter === 2) return above
  if (filter === 3) return (left + above) >> 1
  return paeth(left, above, corner)
}

/**
 * Reconstructs packed pixels from inflated, non-interlaced PNG rows.
 * @param rows - One filter byte and the filtered channels for each row.
 * @param width - Pixels per row.
 * @param height - Number of rows.
 * @param bytesPerPixel - Whole bytes per pixel.
 */
export function unfilterPng(
  rows: Uint8Array,
  width: number,
  height: number,
  bytesPerPixel: number,
): Uint8Array<ArrayBuffer> {
  const stride = width * bytesPerPixel
  if (
    ![width, height, bytesPerPixel].every((value) => Number.isSafeInteger(value) && value > 0) ||
    rows.length !== (stride + 1) * height
  )
    throw Error('Invalid PNG rows')
  const pixels = new Uint8Array(stride * height)
  let source = 0
  for (let row = 0; row < pixels.length; row += stride) {
    const filter = rows[source++]!
    if (filter > 4) throw Error('Invalid PNG filter')
    for (let index = row; index < row + stride; index++) {
      const previous = index - row >= bytesPerPixel
      const left = previous ? pixels[index - bytesPerPixel]! : 0
      const above = pixels[index - stride] ?? 0
      const corner = previous ? (pixels[index - stride - bytesPerPixel] ?? 0) : 0
      pixels[index] = rows[source++]! + prediction(filter, left, above, corner)
    }
  }
  return pixels
}
