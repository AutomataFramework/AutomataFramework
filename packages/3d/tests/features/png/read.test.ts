import { expect, test } from 'bun:test'
import { crc32, deflateSync } from 'node:zlib'
import { clothTexel } from '../../../src/features/png/texels.ts'
import { readPng } from '../../../src/features/png/read.ts'
import { bakeModel3D } from '../../../src/bake.ts'
import { bendy } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'
import { options } from '../bake/fixture.ts'
function chunk(name: string, values: number[]) {
  const bytes = Buffer.alloc(values.length + 12)
  bytes.writeUInt32BE(values.length)
  bytes.write(name, 4)
  bytes.set(values, 8)
  bytes.writeUInt32BE(crc32(bytes.subarray(4, -4)), bytes.length - 4)
  return bytes
}
test('BAKE-1 grayscale, RGB, indexed, gray with alpha and RGBA ignore alpha', () => {
  for (const [type, pixel] of [
    [0, [20]],
    [2, [20, 30, 40]],
    [3, [0]],
    [4, [20, 0]],
    [6, [20, 30, 40, 0]],
  ] as const) {
    const image = Buffer.concat([
      Buffer.from('89504e470d0a1a0a', 'hex'),
      chunk('IHDR', [0, 0, 0, 1, 0, 0, 0, 1, 8, type, 0, 0, 0]),
      ...(type === 3 ? [chunk('PLTE', [20, 30, 40])] : []),
      chunk('IDAT', [...deflateSync(Buffer.from([0, ...pixel]))]),
      chunk('IEND', []),
    ])
    expect([...readPng(image).rgb]).toEqual(type === 0 || type === 4 ? [20, 20, 20] : [20, 30, 40])
  }
})
test('BAKE-1 every bendy texel and unsupported format messages', () => {
  const input = bendy()
  const view = input.source.bufferViews[input.source.images[0]!.bufferView]!
  const image = input.binary.subarray(view.byteOffset, view.byteOffset + view.byteLength)
  expect(readPng(image)).toEqual({
    width: 4,
    height: 4,
    rgb: new Uint8Array(
      Array.from({ length: 16 }, (_, index) => [
        64 + (index % 4) * 56,
        64 + Math.floor(index / 4) * 56,
        224 - Math.floor(index / 4) * 32,
      ]).flat(),
    ),
  })
  for (const [offset, value, reason] of [
    [24, 16, 'needs 8 bits per channel'],
    [28, 1, 'is interlaced'],
    [0, 255, 'is a JPEG'],
  ] as const) {
    const old = image[offset]!
    image[offset] = value
    if (!offset) input.source.images[0]!.mimeType = 'image/jpeg'
    const result = bakeModel3D('hero.glb', glb(input), options)
    if (result.ok) throw new Error('accepted ' + reason)
    expect(result.problems).toEqual([
      {
        file: 'hero.glb',
        line: 1,
        message: "hero.glb's texture " + reason + '.',
        fix: 'Save it as a PNG and export again.',
      },
    ])
    image[offset] = old
  }
})

test('BAKE-1 reconstructs consecutive Sub, Up, Average and Paeth rows', () => {
  const rows = Buffer.from([1, 10, 10, 10, 2, 5, 5, 5, 3, 13, 8, 8, 4, 5, 5, 5])
  const image = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', [0, 0, 0, 3, 0, 0, 0, 4, 8, 0, 0, 0, 0]),
    chunk('IDAT', [...deflateSync(rows)]),
    chunk('IEND', []),
  ])
  const gray = [10, 20, 30, 15, 25, 35, 20, 30, 40, 25, 35, 45]
  expect([...readPng(image).rgb]).toEqual(gray.flatMap((value) => [value, value, value]))
})

test('cloth seam taps stay in the four-pixel gutter and never wrap a scanline', () => {
  const width = 17,
    height = 13
  const rgb = new Uint8Array(3 * width * height).fill(255)
  for (const x of [0, width - 1]) {
    const offset = 3 * (6 * width + x)
    for (let y = 2; y <= 10; y++)
      for (let u = Math.max(0, x - 4); u <= Math.min(width - 1, x + 4); u++) rgb[3 * (y * width + u)] = 60
    rgb[offset] = 30
    expect(clothTexel({ width, height, rgb }, offset, 0)).toBe(50)
    rgb.fill(255)
  }
})
