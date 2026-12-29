import { expect, test } from 'bun:test'
import { deflateSync } from 'node:zlib'
import { decodePng, encodePng } from '@automataframework/art'
import { readRgba } from '@automataframework/3d/bake'
import { crc32, paeth, writePngChunks } from '@automataframework/core'
import { crc32 as artChecksum } from '../../art/src/lib/png.ts'
import { writePng } from '../src/pictures.ts'

test('art and core agree on PNG checksums and decoded RGBA pixels', () => {
  const pixels = Uint8Array.of(255, 128, 0, 255, 0, 64, 255, 0, 255, 128, 0, 255, 0, 64, 255, 0)
  const images = [
    encodePng(2, 2, pixels),
    writePng({ width: 2, height: 2, pixels }, true),
    writePng({
      width: 2,
      height: 2,
      indices: Uint8Array.of(0, 1, 0, 1),
      palette: Uint8Array.of(255, 128, 0, 0, 64, 255),
      transparency: Uint8Array.of(255, 0),
    }),
  ]
  for (const image of images) {
    for (const bytes of [image, image.subarray(12, 29), image.subarray(-8, -4)])
      expect(crc32(bytes)).toBe(artChecksum(bytes))
    expect(decodePng(image).rgba).toEqual(pixels)
    expect(readRgba(image).pixels).toEqual(pixels)
  }
})

test('a zero residual exposes the Paeth prediction in the art decoder', () => {
  for (const [left, above, corner] of [
    [0, 0, 0],
    [12, 233, 20],
    [230, 42, 55],
    [255, 0, 128],
    [10, 40, 20],
    [40, 10, 20],
  ] as const) {
    // In a two-by-two grayscale image the bottom right sample is exactly the prediction.
    const rows = Uint8Array.of(0, corner, above, 4, left - corner, 0)
    const png = writePngChunks([
      { type: 'IHDR', data: Uint8Array.of(0, 0, 0, 2, 0, 0, 0, 2, 8, 0, 0, 0, 0) },
      { type: 'IDAT', data: deflateSync(rows) },
      { type: 'IEND', data: new Uint8Array() },
    ])
    const art = decodePng(png).rgba
    expect(art[12]).toBe(paeth(left, above, corner))
    expect(art).toEqual(readRgba(png).pixels)
  }
})
