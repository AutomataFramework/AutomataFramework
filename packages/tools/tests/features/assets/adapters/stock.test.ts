import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { decodePng, glbPictures } from '@automataframework/art'
import { context } from '../../../../src/asset-acquire/outside.ts'
import { readBrief } from '../../../../src/asset-adapters/brief.ts'
import { loadAdapterSettings } from '../../../../src/asset-adapters/settings.ts'
import { packGlb } from '../../../../src/asset-adapters/stock/glb-pack.ts'
import { polyhaven } from '../../../../src/asset-adapters/stock/polyhaven.ts'
import { radiancePng } from '../../../../src/asset-adapters/stock/radiance.ts'
import { game, image } from '../../../lib/adapters.ts'
import { asWritten } from '../../../lib/tools.ts'
import { jpeg, parts, pixels, polyhavenRoutes, radiance, triangle } from './fixtures/polyhaven.ts'

async function setup(project: ReturnType<typeof game>, kind = 'albedo') {
  Object.assign(project.network, polyhavenRoutes())
  await project.brief(kind)
  const brief = readBrief(project.cwd, 'oak', {})
  const settings = loadAdapterSettings(project.cwd, {}, [polyhaven])
  const controller = new AbortController()
  const host = context(
    { ...project.io, say() {} },
    settings,
    polyhaven,
    brief.capability,
    () => {},
    () => {},
    controller.signal,
  )
  const generate = (pick = 'oak') => polyhaven.generate(brief, { pick, inputs: [], seed: 1 }, host)
  return { brief, host, controller, generate }
}

test.each([
  ['albedo', 'textures', ['oak', 'extra']],
  ['cubemap', 'hdris', { oak: {}, extra: {} }],
  ['prop', 'models', { results: ['oak', 'extra'] }],
] as const)('search for %s resolves only the requested CC0 candidates', async (kind, type, results) => {
  using project = game()
  const { brief, host } = await setup(project, kind)
  project.network['api.polyhaven.com/search'] = () => Response.json(results)
  expect(await polyhaven.search!(brief, { words: 'dry oak', limit: 1 }, host)).toEqual([
    { id: 'oak', title: 'Dry oak', sourceUrl: 'https://polyhaven.com/a/oak', license: 'CC0-1.0' },
  ])
  expect(project.requests.map(({ url }) => url)).toEqual([
    'https://api.polyhaven.com/search?q=dry%20oak&t=' + type + '&limit=1',
    'https://api.polyhaven.com/info/oak',
  ])
})

test('accept an uppercase MD5 checksum in Poly Haven metadata', async () => {
  using project = game()
  const { generate } = await setup(project)
  const url = 'https://dl.polyhaven.org/diffuse.png'
  const md5 = createHash('md5').update(image).digest('hex').toUpperCase()
  project.network['api.polyhaven.com/files/oak'] = () => Response.json({ Diffuse: { '1k': { png: { url, md5 } } } })
  expect((await generate()).files[0]!.bytes).toEqual(Buffer.from(image))
})

test.each([
  ['albedo', 'diffuse.png'],
  ['cubemap', 'oak.hdr'],
  ['prop', 'oak.gltf'],
  ['prop', 'mesh.bin'],
  ['prop', 'textures/oak.jpg'],
])('reject a changed %s file at %s before conversion', async (kind, name) => {
  using project = game()
  const { generate } = await setup(project, kind)
  project.network['dl.polyhaven.org/' + name] = () => new Response(Buffer.concat([image, Buffer.of(0)]))
  await expect(generate()).rejects.toThrow('checksum mismatch')
})

test('refuse unsafe picks and emissive maps before download', async () => {
  using project = game()
  const { generate } = await setup(project, 'emissive')
  await expect(generate('../oak')).rejects.toThrow('valid')
  await expect(generate()).rejects.toThrow('This source has no emissive map.')
  expect(project.requests).toHaveLength(0)
})

test('map all four PBR outputs and retry only the busy map', async () => {
  using project = game()
  await project.brief('normal')
  await project.brief('orm')
  await project.brief('height')
  const { generate } = await setup(project)
  const first = project.network['dl.polyhaven.org/arm.png']!
  project.network['dl.polyhaven.org/arm.png'] = () => {
    project.network['dl.polyhaven.org/arm.png'] = first
    return new Response('Busy', { status: 503 })
  }
  const { files } = await generate()
  expect(files.map(({ name }) => name)).toEqual(['oak.albedo.png', 'oak.height.png', 'oak.normal.png', 'oak.orm.png'])
  expect(project.requests.map(({ url }) => new URL(url).pathname).toSorted()).toEqual([
    '/arm.png',
    '/arm.png',
    '/diffuse.png',
    '/files/oak',
    '/height.png',
    '/normal.png',
  ])
  expect(project.waits).toEqual([500])
})

test('an abort during backoff stops the next intermediate request', async () => {
  using project = game()
  const { host, generate, controller } = await setup(project, 'cubemap')
  project.network['dl.polyhaven.org/oak.hdr'] = () => new Response('Busy', { status: 429 })
  host.wait = async () => controller.abort()
  await expect(generate()).rejects.toThrow(/abort/i)
  expect(project.requests).toHaveLength(2)
})

const manifest = (url: string) => Response.json({ hdri: { '1k': { hdr: { url, md5: 'invalid' } } } })

test('reject insecure, credentialed, foreign and oversized intermediate downloads', async () => {
  using project = game()
  const { generate } = await setup(project, 'cubemap')
  const path = 'api.polyhaven.com/files/oak'
  for (const url of ['http://dl.polyhaven.org', 'https://user@dl.polyhaven.org', 'https://api.polyhaven.com']) {
    project.network[path] = () => manifest(url)
    // oxlint-disable-next-line no-await-in-loop -- Each case replaces the manifest.
    await expect(generate()).rejects.toThrow('HTTPS')
  }
  expect(project.requests).toHaveLength(3)
  project.network[path] = () => manifest('https://dl.polyhaven.org/oak.hdr')
  project.network['dl.polyhaven.org/oak.hdr'] = () => new Response('x', { headers: { 'content-length': '536870913' } })
  await expect(generate()).rejects.toThrow('512 MB')
})

test('raw and adaptive RGBE use the median positive luminance for exposure', () => {
  const compressed = [2, 2, 0, 4, 1, 0, 131, 128, 1, 0, 131, 64, 1, 0, 131, 32, 4, 0, 128, 129, 130]
  for (const data of [radiance(pixels), radiance(compressed, '-Y 1 +X 4', 'RGBE')]) {
    const picture = decodePng(radiancePng(data))
    expect([picture.width, picture.height]).toEqual([4, 1])
    expect([...picture.rgba]).toEqual([0, 0, 0, 255, 102, 75, 54, 255, 133, 102, 75, 255, 166, 133, 102, 255])
  }
})

const decode = (data: number[]) => decodePng(radiancePng(radiance(data))).rgba

test('exposure averages the two central positive luminances', () => {
  const data = [0, 0, 0, 0, 128, 128, 128, 128, 128, 128, 128, 130, 0, 0, 0, 0]
  expect([...decode(data)]).toEqual([0, 0, 0, 255, 73, 73, 73, 255, 130, 130, 130, 255, 0, 0, 0, 255])
})

test('legacy runs copy the previous pixel and black stays black', () => {
  expect(decode([128, 64, 32, 129, 1, 1, 1, 3])).toEqual(
    decode(Array.from({ length: 4 }, () => [128, 64, 32, 129]).flat()),
  )
  expect([...decode([255, 255, 255, 0, 1, 1, 1, 3])]).toEqual(Array.from({ length: 4 }, () => [0, 0, 0, 255]).flat())
})

test('reject malformed headers, dimensions, truncated pixels and invalid run counts', () => {
  for (const bad of [
    Buffer.concat([Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_xyze\n\n-Y 1 +X 4\n'), Buffer.from(pixels)]),
    radiance(pixels, '+X 4 -Y 1'),
    radiance([], '-Y 999999 +X 999999'),
    radiance(pixels, '-Y 1 +X 4', 'bad'),
    radiance([2, 2, 0, 4, 0]),
    radiance([2, 2, 0, 4, 133, 1]),
    radiance([1, 1, 1, 4]),
    radiance([127, 0]),
    Buffer.from('#?RGBE\n' + 'x'.repeat(8192) + '\n\n-Y 1 +X 4\n'),
  ])
    expect(() => radiancePng(bad)).toThrow('Radiance')
})

test('GLB embeds the triangle and its JPEG without changing the input', () => {
  const before = structuredClone(triangle)
  const bytes = packGlb(triangle, parts)
  const { images, model } = glbPictures(bytes)
  expect(triangle).toEqual(before)
  expect(images[0]).toMatchObject({ name: 'oak', mimeType: 'image/jpeg' })
  expect(Buffer.from(images[0]!.bytes)).toEqual(jpeg)
  expect(model).toMatchObject({ meshes: triangle.meshes, accessors: triangle.accessors, materials: triangle.materials })
  expect(model.images).toEqual([{ name: 'oak', bufferView: 3, mimeType: 'image/jpeg' }])
  expect(model.bufferViews![3]!.byteOffset).toBe(64)
  expect(() => packGlb(triangle, new Map())).toThrow('Missing')
})

test('align multiple buffers and preserve offsets, extensions and PNG images', () => {
  const files = new Map([...parts, ['extra.bin', Buffer.of(1, 2, 3, 4, 5)], ['oak.png', Buffer.from(image)]])
  const source = {
    ...triangle,
    buffers: [...triangle.buffers, { uri: 'extra.bin', byteLength: 5 }],
    bufferViews: [...triangle.bufferViews, { buffer: 1, byteOffset: 1, byteLength: 4 }],
    images: [...triangle.images, { uri: 'oak.png' }],
    extensions: { custom: { data: 1 } },
  }
  const bytes = Buffer.from(packGlb(source, files))
  const { model, images } = glbPictures(bytes)
  expect(model).toMatchObject({ extensions: source.extensions })
  expect(model.bufferViews![3]).toEqual({ buffer: 0, byteOffset: 65, byteLength: 4 })
  const start = 28 + bytes.readUInt32LE(12)
  expect([...bytes.subarray(start + 63, start + 72)]).toEqual([0, 1, 2, 3, 4, 5, 0, 0, 0])
  expect(model.buffers).toEqual([{ byteLength: bytes.length - start }])
  expect(images[1]!.mimeType).toBe('image/png')
  expect(Buffer.from(images[1]!.bytes)).toEqual(Buffer.from(image))
})

test.each([
  ['prop', 'models/oak.glb'],
  ['cubemap', 'textures/oak.cubemap.png'],
  ['albedo', 'textures/oak.albedo.png'],
])('AA-4 fetch prepares a licensed Poly Haven %s and passes check', async (kind, file) => {
  using project = game()
  Object.assign(project.network, polyhavenRoutes())
  await project.brief(kind)
  const result = await project.run('fetch', 'oak', '--pick', 'polyhaven:oak')
  expect(result.code, result.said).toBe(0)
  expect(existsSync(project.path('intake/' + file))).toBe(true)
  expect(JSON.parse(project.read('intake/.acquire/oak.' + kind + '.json')).status).toBe('prepared')
  const row = project
    .read('SOURCE.md')
    .split('\n')
    .find((line) => line.includes('licensed'))
  expect(row).toContain('LICENSE: CC0-1.0. Poly Haven https://polyhaven.com/a/oak fetched 2026-05-06.')
  const checked = await asWritten(project.cwd, ['check'])
  expect(checked.code, checked.said).toBe(0)
})
