import { expect, test } from 'bun:test'
import { crc32, inflateSync } from 'node:zlib'
import { dilateGutter, downscale, uvCoverage, writePng } from '../src/index.ts'
import { deflate } from '../src/codecs/deflate.ts'

test('whole boxes round the mean and use only real pixels at the edges', () => {
  const image = { width: 5, height: 3, pixels: Uint8Array.from({ length: 60 }, (_, index) => index) }
  expect(downscale(image, 3)).toEqual({
    width: 3,
    height: 2,
    pixels: Uint8Array.of(
      12,
      13,
      14,
      15,
      20,
      21,
      22,
      23,
      26,
      27,
      28,
      29,
      42,
      43,
      44,
      45,
      50,
      51,
      52,
      53,
      56,
      57,
      58,
      59,
    ),
  })
  expect(downscale(image)).toEqual(image)
  expect(() => downscale(image, 0)).toThrow()
  const strip = { width: 4096, height: 1, pixels: new Uint8Array(4096 * 4) }
  strip.pixels[4] = 1
  const scaled = downscale(strip)
  expect(scaled.width).toBe(2048)
  expect(scaled.pixels[0]).toBe(1)
})

test('UV coverage clips at the texture edges and accepts either winding', () => {
  const coordinates = [0, 0, 1, 0, 0, 1]
  for (const indices of [
    [0, 1, 2],
    [2, 1, 0],
  ]) {
    const mask = uvCoverage({ width: 3, height: 3 }, [{ indices, coordinates }])
    expect([...mask]).toEqual([1, 1, 1, 1, 1, 0, 1, 0, 0])
  }
})

test('a single UV texel paints exactly eight layers in all directions', () => {
  const image = { width: 19, height: 19, pixels: new Uint8Array(19 * 19 * 4) }
  const mask = uvCoverage(image, [{ indices: [0, 0, 0], coordinates: [0.5, 0.5] }])
  image.pixels.set([2, 3, 4, 255], 180 * 4)
  const painted = dilateGutter(image, mask)
  for (let y = 0; y < 19; y++)
    for (let x = 0; x < 19; x++) {
      const index = (19 * y + x) * 4
      expect([...painted.pixels.subarray(index, index + 4)]).toEqual(
        x && y && x < 18 && y < 18 ? [2, 3, 4, 255] : [0, 0, 0, 0],
      )
    }
  expect(mask.reduce((sum, value) => sum + value)).toBe(1)
  expect(image.pixels[4 * 20]).toBe(0)
})

test('each gutter layer averages covered neighbours before adding any new ones', () => {
  const image = { width: 3, height: 2, pixels: new Uint8Array(24) }
  image.pixels[0] = 10
  image.pixels[8] = 31
  const painted = dilateGutter(image, Uint8Array.of(1, 0, 1, 0, 0, 0))
  expect(painted.pixels.filter((_, index) => index % 4 === 0)).toEqual(Uint8Array.of(10, 21, 31, 10, 21, 31))
})

function readChunks(encoded: Uint8Array) {
  const bytes = Buffer.from(encoded)
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  const names: string[] = []
  const data: Record<string, Buffer> = {}
  for (let offset = 8; offset < bytes.length;) {
    const end = offset + 8 + bytes.readUInt32BE(offset)
    const name = bytes.toString('ascii', offset + 4, offset + 8)
    expect(crc32(bytes.subarray(offset + 4, end))).toBe(bytes.readUInt32BE(end))
    names.push(name)
    data[name] = bytes.subarray(offset + 8, end)
    offset = end + 4
  }
  return { names, data }
}

test('PNG contains only RGB image data with no alpha or metadata', () => {
  const { names, data } = readChunks(
    writePng({ width: 2, height: 2, pixels: Uint8Array.of(1, 2, 3, 0, 6, 1, 9, 255, 7, 6, 5, 255, 7, 6, 5, 1) }),
  )
  expect(names).toEqual(['IHDR', 'IDAT', 'IEND'])
  expect([...data.IHDR!]).toEqual([0, 0, 0, 2, 0, 0, 0, 2, 8, 2, 0, 0, 0])
  expect([...inflateSync(data.IDAT!)]).toEqual([1, 1, 2, 3, 5, 255, 6, 4, 6, 4, 2, 0, 0, 252])
  expect(data.IEND!.length).toBe(0)
})

test('indexed PNG validates its palette and writes only requested transparency', () => {
  const image = { width: 2, height: 1, indices: Uint8Array.of(1, 0), palette: Uint8Array.of(1, 2, 3, 4, 5, 6) }
  expect(readChunks(writePng(image)).names).toEqual(['IHDR', 'PLTE', 'IDAT', 'IEND'])
  const { names, data } = readChunks(writePng({ ...image, transparency: Uint8Array.of(0) }))
  expect(names).toEqual(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND'])
  expect(data.IHDR![9]).toBe(3)
  expect([...data.PLTE!]).toEqual([...image.palette])
  expect([...data.tRNS!]).toEqual([0])
  expect([...inflateSync(data.IDAT!)]).toEqual([0, 1, 0])
  expect(() => writePng({ ...image, indices: Uint8Array.of(2, 0) })).toThrow('palette')
})

test('deterministic zlib round trips literals, overlapping matches and distant repeats', () => {
  const run = Buffer.alloc(65537, 253)
  const pattern = Buffer.from(Array.from({ length: 256 }, (_, index) => index))
  for (const bytes of [Buffer.alloc(0), pattern, run, Buffer.concat([pattern, run.subarray(0, 32512), pattern])]) {
    const stream = deflate(bytes)
    expect(deflate(bytes)).toEqual(stream)
    expect(inflateSync(stream)).toEqual(bytes)
  }
  expect(deflate(run).length).toBeLessThan(1024)
})

test('RGBA picks the smallest signed residual sum per row and the lowest filter on a tie', () => {
  const values = [0, 0, 0, 80, 80, 80, 79, 79, 79, 85, 75, 75, 43, 38, 0]
  const pixels = Uint8Array.from(values.flatMap((value) => Array(4).fill(value)))
  const { names, data } = readChunks(writePng({ width: 3, height: 5, pixels }, true))
  expect(names).toEqual(['IHDR', 'IDAT', 'IEND'])
  expect(data.IHDR![9]).toBe(6)
  const rows = inflateSync(data.IDAT!)
  expect(Array.from(rows.filter((_, index) => index % 13 === 0))).toEqual([0, 1, 4, 2, 3])
})

function referenceRows(bytes: Uint8Array, width: number, channels: number) {
  const stride = width * channels
  const output: number[] = []
  for (let start = 0; start < bytes.length; start += stride) {
    const candidates = Array.from({ length: 5 }, (_, filter) =>
      Int8Array.from(bytes.subarray(start, start + stride), (value, index) => {
        const offset = start + index
        const left = index < channels ? 0 : bytes[offset - channels]!
        const above = bytes[offset - stride] ?? 0
        const corner = index < channels ? 0 : (bytes[offset - stride - channels] ?? 0)
        const estimate = left + above - corner
        const neighbours = [left, above, corner]
        const distances = neighbours.map((sample) => Math.abs(estimate - sample))
        const nearest = neighbours[distances.indexOf(Math.min(...distances))]!
        return value - [0, left, above, Math.floor((left + above) / 2), nearest][filter]!
      }),
    )
    const scores = candidates.map((row) => row.reduce((sum, byte) => sum + Math.abs(byte), 0))
    const best = scores.indexOf(Math.min(...scores))
    output.push(best, ...candidates[best]!)
  }
  return Uint8Array.from(output)
}

test('RGB, RGBA and indexed PNGs match all five reference filters including signed wrap and ties', () => {
  for (const [width, height] of [
    [1, 1],
    [1, 9],
    [13, 1],
    [3, 5],
    [17, 23],
  ] as const) {
    const pixels = Uint8Array.from({ length: width * height * 4 }, (_, index) =>
      index < 8 ? [0, 0, 0, 0, 255, 128, 127, 1][index]! : (index * 73) ^ (index >> 3),
    )
    const rgb = pixels.filter((_, index) => index % 4 !== 3)
    const indices = pixels.slice(0, width * height)
    const indexed = { width, height, indices, palette: new Uint8Array(256 * 3) }
    for (const [encoded, bytes, channels] of [
      [writePng({ width, height, pixels }), rgb, 3],
      [writePng({ width, height, pixels }, true), pixels, 4],
      [writePng(indexed), indices, 1],
    ] as const) {
      const { data } = readChunks(encoded)
      expect(data.IDAT!).toEqual(Buffer.from(deflate(referenceRows(bytes, width, channels))))
    }
  }
})
