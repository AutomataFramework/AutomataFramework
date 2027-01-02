import { expect, test } from 'bun:test'
import { joinBytes, crc32, adler32, readPngChunks, writePngChunks, unfilterPng, paeth } from '../../../src/index.ts'

test('checksums cover just the selected bytes and CRC can resume from a prior result', () => {
  const bytes = new TextEncoder().encode('123456789')
  expect(crc32(bytes)).toBe(0xcbf43926)
  expect(adler32(bytes)).toBe(0x091e01de)
  expect(crc32(new Uint8Array())).toBe(0)
  expect(adler32(new Uint8Array())).toBe(1)
  for (let index = 0; index <= bytes.length; index++)
    expect(crc32(bytes.subarray(index), crc32(bytes.subarray(0, index)))).toBe(crc32(bytes))
  const copy = joinBytes([bytes.subarray(1, 3), bytes.subarray(0, 1)])
  bytes.fill(0)
  expect(copy).toEqual(Uint8Array.of(50, 51, 49))
  expect(joinBytes([])).toHaveLength(0)
})

test('Adler-32 handles long runs of maximum bytes and a partial final block', () => {
  const bytes = new Uint8Array(65537).fill(255)
  const sum = 1 + bytes.length * 255
  const total = bytes.length + (bytes.length * (bytes.length + 1) * 255) / 2
  expect(adler32(bytes)).toBe((total % 65521) * 65536 + (sum % 65521))
})

const chunks = [
  { type: 'IHDR', data: Uint8Array.of(0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0) },
  { type: 'IDAT', data: Uint8Array.of(1, 2, 3) },
  { type: 'IEND', data: new Uint8Array() },
]
test('PNG framing honours subarray offsets and verifies every checksum including IEND', () => {
  const png = writePngChunks(chunks)
  const framed = joinBytes([Uint8Array.of(5), png, Uint8Array.of(6)])
  expect(readPngChunks(framed.subarray(1, -1))).toEqual(chunks)
  for (const offset of [32, 47, png.length - 1]) {
    const corrupt = png.slice()
    corrupt[offset] = corrupt[offset]! ^ 1
    expect(() => readPngChunks(corrupt)).toThrow('checksum')
  }
  expect(() => readPngChunks(png.subarray(1))).toThrow('signature')
  expect(() => readPngChunks(framed.subarray(1))).toThrow('end')
  for (let length = 0; length < png.length; length++) expect(() => readPngChunks(png.subarray(0, length))).toThrow()
  expect(() => writePngChunks([{ type: 'bad', data: new Uint8Array() }])).toThrow('type')
})

test('unfiltering uses previous pixels, wraps byte sums and keeps row data intact', () => {
  const rows = Uint8Array.of(0, 250, 1, 2, 3, 1, 1, 2, 255, 255, 2, 2, 3, 4, 5, 3, 0, 0, 0, 0, 4, 0, 0, 0, 0)
  const original = rows.slice()
  expect(unfilterPng(rows, 2, 5, 2)).toEqual(
    Uint8Array.of(250, 1, 2, 3, 1, 2, 0, 1, 3, 5, 4, 6, 1, 2, 2, 4, 1, 2, 2, 4),
  )
  expect(rows).toEqual(original)
  expect(paeth(10, 40, 20)).toBe(40)
  expect(paeth(40, 10, 20)).toBe(40)
  expect(paeth(5, 15, 10)).toBe(10)
  expect(() => unfilterPng(rows, 2, 4, 2)).toThrow('rows')
  expect(() => unfilterPng(new Uint8Array(), 0, 0, 1)).toThrow('rows')
  expect(() => unfilterPng(Uint8Array.of(5, 0), 1, 1, 1)).toThrow('filter')
})
