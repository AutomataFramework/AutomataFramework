import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { crc32, deflateSync, inflateSync } from 'node:zlib'
import { buildExamples, prepareCrate } from '../../../../../scripts/environment-examples.ts'
import { readRgba } from '../../../src/bake/read.ts'
import { readLightField } from '../../../src/light/field.ts'
import { decode } from '../../../src/look-engine/baked-light/atlas.ts'

function chunk(type: string, bytes: Buffer) {
  const result = Buffer.alloc(12 + bytes.length)
  result.writeUInt32BE(bytes.length)
  result.write(type, 4)
  bytes.copy(result, 8)
  result.writeUInt32BE(crc32(result.subarray(4, -4)), result.length - 4)
  return result
}
function picture(rows: number[][]) {
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.from([0, 0, 0, 2, 0, 0, 0, rows.length, 8, 6, 0, 0, 0])),
    chunk('IDAT', deflateSync(Buffer.from(rows.flat()))),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const first = [10, 20, 30, 40, 50, 60, 70, 80]
const second = [20, 10, 50, 60, 40, 80, 50, 70]
const encoded = [
  [0, ...second],
  [1, 20, 10, 50, 60, 20, 70, 0, 10],
  [2, 10, -10, 20, 20, -10, 20, -20, -10],
  [3, 15, 0, 35, 40, 5, 45, -10, 0],
  [4, 10, -10, 20, 20, -10, 20, -20, -10],
]
for (const [filter, row] of encoded.entries())
  test('RGBM filter ' + filter + ' reconstructs both rows', async () => {
    const start = [
      [0, ...first],
      [1, ...first.slice(0, 4), 40, 40, 40, 40],
      [2, ...first],
      [3, ...first.slice(0, 4), 45, 50, 55, 60],
      [4, ...first.slice(0, 4), 40, 40, 40, 40],
    ]
    expect((await decode(picture([start[filter]!, row]))).bytes).toEqual(Uint8Array.from([...first, ...second]))
  })

test('RGBM pixels are identical with one or four IDAT chunks', async () => {
  const single = picture(encoded)
  const compressed = single.subarray(41, 41 + single.readUInt32BE(33))
  const split = Buffer.concat([
    single.subarray(0, 33),
    chunk('IDAT', compressed.subarray(0, 1)),
    chunk('IDAT', compressed.subarray(1, 5)),
    chunk('IDAT', compressed.subarray(5, -2)),
    chunk('IDAT', compressed.subarray(-2)),
    single.subarray(-12),
  ])
  expect(await decode(split)).toEqual(await decode(single))
  expect((await decode(split)).bytes).toEqual(readRgba(single).pixels)
})

test('filters can change between rows and unknown filters fail', async () => {
  const mixed = picture(encoded)
  expect((await decode(mixed)).bytes).toEqual(readRgba(mixed).pixels)
  await expect(decode(picture([[5, ...first]]))).rejects.toThrow('Invalid RGBM filter')
  expect(() => readRgba(picture([[5, ...first]]))).toThrow('invalid PNG filter')
})

async function checkAtlas(bytes: Uint8Array) {
  const png = Buffer.from(bytes)
  expect(png.toString('ascii', 12, 16)).toBe('IHDR')
  expect(png[25]).toBe(6)
  expect(png.toString('ascii', 37, 41)).toBe('IDAT')
  const end = 41 + png.readUInt32BE(33)
  expect(png.toString('ascii', end + 8, end + 12)).toBe('IEND')
  expect(png.length).toBe(end + 16)
  const { width, height, pixels } = readRgba(png)
  expect(inflateSync(png.subarray(41, end))).toHaveLength((width * 4 + 1) * height)
  const atlas = await decode(png)
  expect([atlas.width, atlas.height]).toEqual([width, height])
  expect(atlas.bytes).toEqual(pixels)
  return pixels
}

test('every baked region matches the original RGBA pixels in both readers', async () => {
  const root = mkdtempSync(join(tmpdir(), 'atlases-'))
  const packages = resolve(import.meta.dir, '../../../..')
  try {
    const games = join(root, 'packages')
    const manifests = new Bun.Glob('examples-3d/*/public/automata.json').scanSync(packages)
    for (const file of [...manifests, 'create-automata/template-3d/public/automata.json']) {
      const source = resolve(packages, file, '..')
      cpSync(source, resolve(games, file, '..'), { recursive: true, filter: (path) => path !== join(source, 'built') })
    }
    buildExamples({ packages: games, tests: () => undefined })
    prepareCrate(join(root, 'props'))
    const files = [...new Bun.Glob('**/light.bin').scanSync({ cwd: root, dot: true })]
      .map((file) => file.replaceAll('\\', '/'))
      .toSorted()
    const regions = (file: string) => Object.values(readLightField(readFileSync(join(root, file))).lightmaps ?? {})
    const cove = 'packages/examples-3d/corners/public/built/cove/light.bin'
    expect(files).toContain(cove)
    const added = regions(cove)
    expect(added).toHaveLength(1)
    expect(
      createHash('sha256')
        .update(await checkAtlas(added[0]!))
        .digest('hex'),
    ).toBe('5ce2ae077df6c61b7654b9647e8648c166c5420f3fc097d8ebf3e339ad384ec6')
    const gallery = 'packages/examples-3d/tinted-glass/public/built/gallery/light.bin'
    expect(files).toContain(gallery)
    const tinted = regions(gallery)
    expect(tinted).toHaveLength(1)
    expect(
      createHash('sha256')
        .update(await checkAtlas(tinted[0]!))
        .digest('hex'),
    ).toBe('bddc68d8dffa74b639ddf2318d00ff1530e7c15b28fc3b1d5e5251f97cb960d9')
    const inlay = 'packages/examples-3d/coplanar/public/built/inlay/light.bin'
    expect(files).toContain(inlay)
    const brass = regions(inlay)
    expect(brass).toHaveLength(1)
    expect(
      createHash('sha256')
        .update(await checkAtlas(brass[0]!))
        .digest('hex'),
    ).toBe('cee1d166ef2e1bad404ec10b99604d38ec99d03056c816f60ae1ff7e13955f69')
    const maps = files.filter((file) => file !== cove && file !== gallery && file !== inlay).flatMap(regions)
    expect(maps).toHaveLength(48)
    const hash = createHash('sha256')
    for (const pixels of await Promise.all(maps.map(checkAtlas))) hash.update(pixels)
    expect(hash.digest('hex')).toBe('239eb1af2aff0e633198b45cceb72b925da7e52ed39ce170248f4cd7109c008f')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}, 60000)
