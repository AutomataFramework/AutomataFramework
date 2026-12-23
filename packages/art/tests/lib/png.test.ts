import { expect, test } from 'bun:test'
import { deflateSync, inflateSync } from 'node:zlib'
import { crc32, encodePng, decodePng } from '../../src/lib/png.ts'

test('crc32 matches the known check value', () => {
  expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
})

test('the PNG has its signature, a true header, good checksums, and gives back the pixels', () => {
  const rgba = Uint8Array.from({ length: 3 * 2 * 4 }, (_, i) => (i * 37) % 256)
  const png = encodePng(3, 2, rgba)
  expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
  const view = new DataView(png.buffer, png.byteOffset)
  const chunks: Record<string, Uint8Array> = {}
  for (let at = 8; at < png.length;) {
    const length = view.getUint32(at)
    const type = new TextDecoder().decode(png.subarray(at + 4, at + 8))
    expect(view.getUint32(at + 8 + length)).toBe(crc32(png.subarray(at + 4, at + 8 + length)))
    chunks[type] = png.subarray(at + 8, at + 8 + length)
    at += 12 + length
  }
  expect(Object.keys(chunks)).toEqual(['IHDR', 'IDAT', 'IEND'])
  expect([...(chunks['IHDR'] ?? [])]).toEqual([0, 0, 0, 3, 0, 0, 0, 2, 8, 6, 0, 0, 0])
  const rows = inflateSync(chunks['IDAT'] ?? new Uint8Array())
  expect(rows[0]).toBe(0)
  expect([...rows.subarray(1, 13), ...rows.subarray(14, 26)]).toEqual([...rgba])
})

function chunk(name: string, bytes: Uint8Array) {
  const result = Buffer.alloc(12 + bytes.length)
  result.writeUInt32BE(bytes.length)
  result.write(name, 4)
  result.set(bytes, 8)
  result.writeUInt32BE(crc32(result.subarray(4, -4)), result.length - 4)
  return result
}
function fixture(type: number, rows: number[], extra: Buffer[] = [], width = 2, height = 1, depth = 8, interlace = 0) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width)
  header.writeUInt32BE(height, 4)
  header.set([depth, type, 0, 0, interlace], 8)
  const data = deflateSync(Uint8Array.from(rows))
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    ...extra,
    chunk('IDAT', data.subarray(0, 3)),
    chunk('IDAT', data.subarray(3)),
    chunk('IEND', new Uint8Array()),
  ])
}

test('eight-bit grey, RGB, palette and RGBA preserve transparency across chunks', () => {
  expect([...decodePng(fixture(0, [0, 8, 40], [chunk('tRNS', Uint8Array.of(0, 8))])).rgba]).toEqual([
    8, 8, 8, 0, 40, 40, 40, 255,
  ])
  expect([...decodePng(fixture(2, [0, 1, 2, 3, 4, 5, 6])).rgba]).toEqual([1, 2, 3, 255, 4, 5, 6, 255])
  const table = chunk('PLTE', Uint8Array.of(10, 20, 30, 40, 50, 60))
  expect([...decodePng(fixture(3, [0, 1, 0], [table, chunk('tRNS', Uint8Array.of(65))])).rgba]).toEqual([
    40, 50, 60, 255, 10, 20, 30, 65,
  ])
  const rgba = Uint8Array.of(20, 40, 19, 100, 220, 255, 79, 0)
  expect(decodePng(encodePng(2, 1, rgba))).toEqual({ width: 2, height: 1, rgba })
})

test('all five filters reconstruct left, above and corner samples', () => {
  const image = decodePng(fixture(0, [0, 10, 20, 1, 30, 10, 2, 20, 20, 3, 45, 15, 4, 20, 10], [], 2, 5))
  expect(Array.from(image.rgba.filter((_, i) => i % 4 === 0))).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100])
})

test('refuse unsupported headers, bad checksums, filters, palette indices and excess inflated bytes', () => {
  expect(() => decodePng(fixture(6, [], [], 2, 1, 16))).toThrow('16 bits')
  expect(() => decodePng(fixture(6, [], [], 2, 1, 8, 1))).toThrow('interlacing')
  expect(() => decodePng(fixture(6, [], [], 5000, 2001))).toThrow('10 million')
  const png = fixture(0, [0, 0, 0])
  png[png.length - 1]! ^= 1
  for (const bad of [
    png,
    png.subarray(0, -1),
    fixture(0, [5, 0, 0]),
    fixture(0, [0, 1, 2, 3]),
    fixture(3, [0, 0, 1], [chunk('PLTE', Uint8Array.of(0, 0, 0))]),
  ])
    expect(() => decodePng(bad)).toThrow('PNG')
})
