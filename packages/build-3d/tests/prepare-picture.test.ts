import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync, readFileSync, mkdirSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readRgba3D } from '@automataframework/3d/bake'
import { writePng, prepareAsset3D, checkAssets3D } from '../src/index.ts'
import { preparePixels } from '../src/asset-settings/pixels.ts'
import { preparePictures } from '../src/picture-materials/prepare.ts'
import { jpeg } from './fixture.ts'
import { deflate } from '../src/codecs/deflate.ts'

function png(width: number, colour: (index: number) => number[], alpha = false, height = width) {
  const pixels = new Uint8Array(width * height * 4)
  for (let i = 0; i < width * height; i++) pixels.set(colour(i), i * 4)
  return Buffer.from(writePng({ width, height, pixels }, alpha))
}
test('A-32 cleaning marked pixels uses the deterministic PNG writer and preserves finished bytes', async () => {
  const source = png(16, (index) => [index, 0, 0, 255])
  const settings = { origin: 'hand', maxColours: 2, cell: 1 } as const
  const cleaned = await preparePixels('.', source, settings)
  expect(cleaned).not.toEqual(source)
  const image = readRgba3D(cleaned)
  expect(cleaned).toEqual(writePng(image))
  const finished = Buffer.from(cleaned)
  expect(await preparePixels('.', finished, settings)).toBe(finished)
})

function chunk(source: Buffer, name: string, bytes: Buffer) {
  const block = Buffer.alloc(12 + bytes.length)
  block.writeUInt32BE(bytes.length)
  block.write(name, 4)
  bytes.copy(block, 8)
  let crc = -1
  for (const byte of block.subarray(4, -4)) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  block.writeUInt32BE(~crc >>> 0, block.length - 4)
  return Buffer.concat([source.subarray(0, 33), block, source.subarray(33)])
}
const colour = () => [125, 90, 55, 255]
const plain = png(32, colour)
const normal = png(32, () => [128, 128, 255])
const decal = png(32, (i) => (i === 528 ? [40, 70, 80, 255] : [0, 0, 0, 0]), true)
type Kind = Parameters<typeof preparePictures>[1]['class']
const prepare = (data: Buffer, kind: Kind) => preparePictures([data], { class: kind, id: 'tile' })
test('RST-75 strips metadata by rebuilding every output', async () => {
  const marker = Buffer.from('EXIF XMP C2PA comment thumbnail')
  const tagged = ['eXIf', 'iTXt', 'caBX', 'tEXt', 'zTXt'].reduce((data, name) => chunk(data, name, marker), plain)
  const { files } = await preparePictures([tagged], { class: 'albedo', id: 'tile', vintage: true })
  expect(files.size).toBe(3)
  for (const data of files.values()) {
    const bytes = Buffer.from(data)
    expect(bytes.includes(marker)).toBe(false)
    let offset = 8
    for (const name of ['IHDR', 'IDAT', 'IEND']) {
      expect(bytes.toString('ascii', offset + 4, offset + 8)).toBe(name)
      offset += 12 + bytes.readUInt32BE(offset)
    }
    expect(offset).toBe(bytes.length)
  }
})
test('RST-76 class checks, clear margin, dilation and green convention', async () => {
  const inputs: Record<Kind, Buffer> = {
    albedo: plain,
    normal,
    orm: png(32, () => [255, 60, 0]),
    height: png(32, (i) => Array(3).fill(i % 32)),
    emissive: png(32, () => [0, 0, 0]),
    decal,
    sign: decal,
    cubemap: png(32, colour, false, 16),
  }
  await Promise.all(
    Object.entries(inputs).map(async ([kind, source]) => {
      const { files } = await prepare(source, kind as Kind)
      expect(readRgba3D(files.get('tile.' + kind + '.q1.png')!).width).toBe(16)
      if (kind === 'decal')
        expect(Array.from(readRgba3D(files.get('tile.decal.png')!).pixels.slice(527 * 4, 528 * 4))).toEqual([
          40, 70, 80, 0,
        ])
    }),
  )
  const flipped = await preparePictures([normal], { class: 'normal', flipGreen: true, id: 'tile' })
  expect(readRgba3D(flipped.files.get('tile.normal.png')!).pixels[1]).toBe(127)
  const faces = Array<Buffer>(6).fill(plain)
  expect((await preparePictures(faces, { class: 'cubemap', id: 'sky' })).files.size).toBe(12)
  faces[1] = png(16, colour)
  await expect(preparePictures(faces, { class: 'cubemap', id: 'sky' })).rejects.toThrow('matching')
})
test('RST-76 refuses wrong content and profiles with fixes', async () => {
  const cases: [Kind, Buffer, string][] = [
    ['albedo', decal, 'Remove the alpha'],
    ['normal', plain, 'unit normal'],
    ['normal', png(8, () => [128, 128, 0]), 'blue'],
    ['normal', chunk(normal, 'sRGB', Buffer.of(0)), 'linear'],
    ['normal', chunk(normal, 'gAMA', Buffer.of(0, 0, 177, 143)), 'linear'],
    [
      'albedo',
      chunk(plain, 'iCCP', Buffer.concat([Buffer.from('name\0\0'), deflate(Buffer.from('Display P3'))])),
      'sRGB',
    ],
    ['albedo', chunk(plain, 'cHRM', Buffer.alloc(32)), 'sRGB'],
    ['orm', png(8, () => [0, 0, 0]), 'distinct'],
    ['orm', plain, 'metallic'],
    ['emissive', plain, '80 percent'],
    ['height', png(8, () => [0, 0, 0]), '16 distinct'],
    ['decal', plain, 'clear and opaque'],
    ['sign', png(32, (i) => [1, 2, 3, i ? 0 : 255], true), 'outer 4'],
    ['cubemap', plain, 'matching'],
    ['albedo', png(4096, colour, false, 1), '2048'],
  ]
  await Promise.all(
    cases.map(async ([kind, data, fix]) =>
      expect(prepare(data, kind)).rejects.toThrow(new RegExp('^[^.]*' + fix + '[^.]*\\.$')),
    ),
  )
  const large = png(1000, colour)
  await expect(prepare(large, 'albedo')).rejects.toThrow('--fit to reduce 1000 by 1000 to 512 by 512')
  const result = await preparePictures([large], { class: 'albedo', fit: true, id: 'tile', vintage: true })
  expect(readRgba3D(result.files.get('tile.albedo.png')!).width).toBe(512)
  expect(readRgba3D(result.files.get('tile.vintage.png')!).width).toBe(360)
})
const tile = (shift: number) => png(64, (i) => [(i + shift) % 64 < 32 ? 100 : 101, 90, 55])
test('RST-77 wrapped steps and deterministic Vintage colours', async () => {
  const settings = { class: 'albedo', id: 'tile', tiling: true, vintage: true } as const
  await expect(preparePictures([tile(0)], settings)).rejects.toThrow('left and right')
  await preparePictures([tile(16)], settings)
  const large = png(512, colour)
  const { files } = await preparePictures([large], { ...settings, palette: 'resurrect64' })
  const copy = readRgba3D(files.get('tile.vintage.png')!)
  expect([copy.width, copy.height]).toEqual([360, 360])
  expect(copy.pixels).toEqual(readRgba3D(png(360, colour)).pixels)
  const converted = readRgba3D(files.get('tile.palette.png')!)
  expect([converted.width, converted.height]).toEqual([copy.width, copy.height])
})
test('RST-81 clean missing browser and two independent Node runs', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'textures-'))
  try {
    mkdirSync(join(cwd, 'intake'))
    const options = {
      id: 'tile',
      class: 'albedo',
      file: 'intake/tile.jpg',
      origin: 'made by hand',
      clearance: '2026-12-20 I may ship it.',
      fit: true,
    }
    const file = join(cwd, options.file)
    writeFileSync(file, jpeg('4:4:4', 0, 'progressive'))
    await expect(Promise.resolve(prepareAsset3D(cwd, options))).rejects.toThrow(
      /^Run npx playwright-core install chromium [^.]+\.$/,
    )
    expect(readdirSync(cwd)).toEqual(['intake'])
    const run = () =>
      execFileSync(
        'node',
        [
          '--input-type=module',
          '-e',
          `
    import {prepareAsset3D} from '../src/index.ts'
    import {readFileSync} from 'node:fs'
    const cwd=${JSON.stringify(cwd)}
    const folder=await prepareAsset3D(cwd,${JSON.stringify(options)})
    process.stdout.write(readFileSync(cwd+'/'+folder+'/tile.albedo.png'))`,
        ],
        { cwd: import.meta.dir },
      )
    for (const input of [plain, jpeg('4:4:4')]) {
      writeFileSync(file, input)
      expect(run()).toEqual(run())
      expect(checkAssets3D(cwd, new Set())).toEqual([])
    }
    writeFileSync(join(cwd, 'public/textures/tile/tile.albedo.png'), plain)
    expect(checkAssets3D(cwd, new Set())).toHaveLength(1)
    expect(readFileSync(join(cwd, 'SOURCE.md'), 'utf8')).toContain('| tile | albedo |')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 60000)

test('RST-81 platform audio returns separate float channels and releases the browser', async () => {
  const { platformAudio } = await import('../src/picture-classes/decode.ts')
  let closed = false
  const decoded = await platformAudio(Buffer.from('OggS'), async () => ({
    version: '123.0',
    async evaluate<Value>() {
      return {
        channels: [
          [0, 0.25],
          [-0.5, 1],
        ],
        sampleRate: 48000,
      } as Value
    },
    async close() {
      closed = true
    },
  }))
  expect(decoded).toEqual({
    channels: [Float32Array.of(0, 0.25), Float32Array.of(-0.5, 1)],
    sampleRate: 48000,
    platformDecode: '123.0',
  })
  expect(closed).toBe(true)
})

test('RST-83 checks each locally available cubemap face', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'faces-'))
  try {
    mkdirSync(join(cwd, 'intake'))
    const paths = Array.from({ length: 6 }, (_, index) => 'intake/' + index + '.png')
    for (const path of paths)
      writeFileSync(
        join(cwd, path),
        png(4, () => [70, 90, 110, 255]),
      )
    await prepareAsset3D(cwd, {
      file: paths.join(','),
      id: 'sky',
      class: 'cubemap',
      origin: 'made by hand',
      clearance: '2026-12-20 I may ship this commercially.',
    })
    rmSync(join(cwd, paths[0]!))
    expect(checkAssets3D(cwd, new Set())).toEqual([])
    writeFileSync(join(cwd, paths[1]!), 'changed')
    expect(checkAssets3D(cwd, new Set())).toHaveLength(1)
    rmSync(join(cwd, 'intake'), { recursive: true })
    expect(checkAssets3D(cwd, new Set())).toEqual([])
    const file = join(cwd, 'public/textures/sky/cubemap.manifest.json')
    const manifest = JSON.parse(readFileSync(file, 'utf8'))
    delete manifest.clearance
    writeFileSync(file, JSON.stringify(manifest))
    expect(checkAssets3D(cwd, new Set())[0]?.message).toContain('sky has no clearance.')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
