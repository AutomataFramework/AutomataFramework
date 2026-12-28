import { createHash } from 'node:crypto'
import { crc32, deflateSync } from 'node:zlib'

export function minAlpha(pixels: Uint8Array) {
  let minimum = 255
  for (let offset = 3; offset < pixels.length; offset += 4) minimum = Math.min(minimum, pixels[offset]!)
  return minimum
}

export function motionTileHashes(pixels: Buffer) {
  const rowBytes = 320 * 4
  const stride = 6 * rowBytes
  return Array.from({ length: 30 }, (_, tile) => {
    const hash = createHash('sha256')
    const start = Math.floor(tile / 6) * 180 * stride + (tile % 6) * rowBytes
    for (let row = 0; row < 180; row++) {
      const offset = start + row * stride
      hash.update(pixels.subarray(offset, offset + rowBytes))
    }
    return hash.digest('hex')
  })
}

function chunk(name: string, bytes: Buffer) {
  const result = Buffer.alloc(bytes.length + 12)
  result.writeUInt32BE(bytes.length)
  result.write(name, 4)
  bytes.copy(result, 8)
  result.writeUInt32BE(crc32(result.subarray(4, -4)), result.length - 4)
  return result
}

// Store the exact canvas bytes with no row filtering or compression.
export function reviewPng(width: number, height: number, pixels: Buffer) {
  const stride = width * 4
  if (pixels.length !== height * stride) throw Error('Incomplete RGBA frame')
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width)
  header.writeUInt32BE(height, 4)
  header.set([8, 6], 8)
  const rows = Buffer.alloc(height * (stride + 1))
  for (let row = 0; row < height; row++) pixels.copy(rows, row * (stride + 1) + 1, row * stride, (row + 1) * stride)
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 0 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
