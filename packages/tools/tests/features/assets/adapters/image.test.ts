import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempDisposableSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AssetAdapter, AssetBrief, GenerateOptions } from '../../../../src/index.ts'
import { context } from '../../../../src/asset-acquire/outside.ts'
import { geminiImagen } from '../../../../src/asset-adapters/image/gemini-imagen.ts'
import { pixellab } from '../../../../src/asset-adapters/image/pixellab.ts'
import { pixellabFixture } from './fixtures/pixellab.ts'
import { openaiImage } from '../../../../src/asset-adapters/image/openai-image.ts'
import { loadAdapterSettings } from '../../../../src/asset-adapters/settings.ts'
import { meter } from '../../../../src/asset-adapters/spend.ts'
import { fakeOutside, game, image, token } from '../../../lib/adapters.ts'
import { imagenFixture } from './fixtures/gemini-imagen.ts'
import { openaiFixture } from './fixtures/openai-image.ts'

function setup(adapter: AssetAdapter, fixture: typeof openaiFixture) {
  const root = mkdtempDisposableSync(join(tmpdir(), 'image-'))
  const network = fixture.routes()
  const fake = fakeOutside(network)
  const env = { HOME: root.path, [adapter.secrets![0]!]: token }
  const settings = loadAdapterSettings(root.path, env, [adapter])
  const controller = new AbortController()
  const io = { env, cwd: root.path, outside: fake.outside, say() {} }
  const host = context(io, settings, adapter, 'image', meter(1).charge, () => {}, controller.signal)
  const observed = fake.observe(adapter)
  return {
    ...fake,
    network,
    host,
    controller,
    generate: (brief: AssetBrief = fixture.brief, options: GenerateOptions = fixture.options) =>
      observed.generate(brief, options, host),
    [Symbol.dispose]() {
      root.remove()
    },
  }
}

test.each(['sign', 'decal', 'sprite', 'icon', 'tileset', 'reference', 'other'])(
  'OpenAI background for %s',
  async (kind) => {
    using run = setup(openaiImage, openaiFixture)
    const brief = { ...openaiFixture.brief, outputs: [{ class: kind, file: 'unused' }] }
    const result = await run.generate(brief)
    const request = run.requests[0]!
    expect(request.method).toBe('POST')
    expect(request.url).toBe('https://api.openai.com/v1/images/generations')
    expect(request.headers.get('authorization')).toBe('Bearer ' + token)
    expect(request.headers.get('content-type')).toBe('application/json')
    expect(await request.json()).toEqual({
      model: 'gpt-image-2.6-flare',
      prompt: brief.prompt,
      quality: 'medium',
      size: '1024x1024',
      output_format: 'png',
      background: kind === 'reference' || kind === 'other' ? 'opaque' : 'transparent',
    })
    expect(result.files).toEqual([{ class: kind, name: 'oak.' + kind + '.png', bytes: Buffer.from(image) }])
  },
)

test('OpenAI prices the selected model and supported dimensions before sending', async () => {
  using run = setup(openaiImage, openaiFixture)
  run.host.setting = (key) => (key === 'model' ? 'gpt-image-2.5-sunburst' : undefined)
  const { brief, options } = openaiFixture
  expect(openaiImage.estimateCost!(brief, options, run.host)).toBe(0.01317)
  const portrait = { ...brief, size: { width: 300, height: 500 } }
  const wide = { ...brief, size: {}, request: { longest: 1536 } }
  const override = { ...options, model: 'gpt-image-2.6-flare' }
  expect(openaiImage.estimateCost!(portrait, options, run.host)).toBe(0.01029)
  expect(openaiImage.estimateCost!(wide, override, run.host)).toBe(0.03396)
  await run.generate(portrait)
  await run.generate(wide, override)
  expect(await run.requests[0]!.json()).toMatchObject({ size: '1024x1536', model: 'gpt-image-2.5-sunburst' })
  expect(await run.requests[1]!.json()).toMatchObject({ size: '1536x1024', model: 'gpt-image-2.6-flare' })
  expect(run.charges).toEqual([0.01029, 0.03396])
})

test.each(['wide', '0', '-10', 'Infinity'])('OpenAI falls back to square for invalid dimension %s', async (value) => {
  using run = setup(openaiImage, openaiFixture)
  await run.generate({ ...openaiFixture.brief, size: { width: value, height: 1024 } })
  await run.generate({ ...openaiFixture.brief, size: { width: 1024, height: value } })
  expect(await run.requests[0]!.json()).toMatchObject({ size: '1024x1024' })
  expect(await run.requests[1]!.json()).toMatchObject({ size: '1024x1024' })
  expect(run.charges).toEqual([0.04347, 0.04347])
})

test.each(['gpt-image-2.6-sunburst', 'gpt-image-2.5-flare'])('OpenAI prices %s without an override', (model) => {
  using run = setup(openaiImage, openaiFixture)
  const { brief, options } = openaiFixture
  const price = openaiImage.estimateCost!(brief, { ...options, model }, run.host)
  expect(price).toBe(model === 'gpt-image-2.6-sunburst' ? 0.04347 : 0.01317)
})

test('Gemini sends the key only as a header and records the selected model and price', async () => {
  using run = setup(geminiImagen, imagenFixture)
  const { brief, options, read } = imagenFixture
  const model = 'gemini-3-pro-image'
  const path = 'generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent'
  run.network[path] = run.network[read]!
  expect(geminiImagen.estimateCost!(brief, options, run.host)).toBe(0.067)
  expect(geminiImagen.estimateCost!(brief, { ...options, model }, run.host)).toBe(0.134)
  const result = await run.generate(brief, { ...options, model })
  const request = run.requests[0]!
  expect(request.method).toBe('POST')
  expect(request.url).toBe('https://' + path)
  expect(new URL(request.url).search).toBe('')
  expect(request.headers.get('x-goog-api-key')).toBe(token)
  expect(request.headers.has('authorization')).toBe(false)
  expect(await request.json()).toEqual({
    contents: [{ parts: [{ text: brief.prompt }] }],
    generationConfig: {
      responseModalities: ['IMAGE'],
      responseFormat: { image: { mimeType: 'IMAGE_PNG', delivery: 'INLINE', imageSize: 'IMAGE_SIZE_ONE_K' } },
    },
  })
  expect(result.provenance).toEqual({
    provider: 'Gemini Imagen',
    model,
    license: 'proprietary',
    sourceUrl: null,
    prompt: brief.prompt,
    seed: options.seed,
    costUsd: 0.134,
  })
  expect(run.charges).toEqual([0.134])
})

test('Gemini finds the inline PNG after empty candidates and text parts', async () => {
  using run = setup(geminiImagen, imagenFixture)
  const inlineData = { mimeType: 'image/png', data: Buffer.from(image).toString('base64') }
  const parts = [
    { text: 'Here is the image' },
    { thought: true, inlineData: { ...inlineData, data: 'bad!' } },
    { inlineData },
  ]
  run.network[imagenFixture.read] = () => Response.json({ candidates: [{}, { content: { parts } }] })
  const result = await run.generate()
  expect(result.files[0]!.bytes).toEqual(Buffer.from(image))
  expect(result.provenance.model).toBe('gemini-3.1-flash-image')
})

const png = Buffer.from(image).toString('base64')
test.each([
  {},
  { data: png },
  { mimeType: 'image/jpeg', data: png },
  { mimeType: 'image/png' },
  { mimeType: 'image/png', data: 4 },
])('Gemini rejects invalid inline data %#', async (inlineData) => {
  using run = setup(geminiImagen, imagenFixture)
  run.network[imagenFixture.read] = () => Response.json({ candidates: [{ content: { parts: [{ inlineData }] } }] })
  await expect(run.generate()).rejects.toThrow('did not return a valid PNG')
})

for (const [adapter, fixture] of [
  [openaiImage, openaiFixture],
  [geminiImagen, imagenFixture],
] as const) {
  const { read, brief, options } = fixture
  test(adapter.name + ' retries 429 and 500 with identical bodies and one charge', async () => {
    using run = setup(adapter, fixture)
    const success = run.network[read]!
    const statuses = [429, 500]
    run.network[read] = (request) => {
      const status = statuses.shift()
      return status ? new Response('Busy', { status }) : success(request)
    }
    const { files } = await run.generate()
    expect(files[0]!.bytes).toEqual(Buffer.from(image))
    const bodies = await Promise.all(run.requests.map((request) => request.text()))
    expect(bodies).toEqual([bodies[0]!, bodies[0]!, bodies[0]!])
    expect(run.waits).toHaveLength(2)
    expect(run.charges).toEqual(fixture.charges)
  })

  test(adapter.name + ' stops on a redacted 401 even if the error text mentions 500', async () => {
    using run = setup(adapter, fixture)
    run.network[read] = () => new Response(token + ' answered 500.', { status: 401 })
    await expect(run.generate()).rejects.toThrow(adapter.label + ' answered 401. [secret] answered 500.')
    expect(run.requests).toHaveLength(1)
    expect(run.waits).toEqual([])
  })

  test(adapter.name + ' stops within one wait when aborted during a 503', async () => {
    using run = setup(adapter, fixture)
    run.network[read] = () => new Response('Busy', { status: 503 })
    run.host.wait = async (milliseconds) => {
      await run.outside.wait(milliseconds)
      run.controller.abort()
    }
    await expect(run.generate()).rejects.toThrow(/abort/i)
    expect(run.requests).toHaveLength(1)
    expect(run.waits).toHaveLength(1)
  })

  test(adapter.name + ' refuses unpriced models and pre-aborted requests before charging', async () => {
    using run = setup(adapter, fixture)
    await expect(run.generate(brief, { ...options, model: 'unknown' })).rejects.toThrow('perCallUsd')
    run.controller.abort()
    await expect(run.generate()).rejects.toThrow(/abort/i)
    expect(run.requests).toEqual([])
    expect(run.charges).toEqual([])
  })

  test.each(['.', '..'])(adapter.name + ' rejects model %s before charging or sending', async (model) => {
    using run = setup(adapter, fixture)
    run.host.setting = (key) => (key === 'perCallUsd' ? 0.1 : undefined)
    await expect(run.generate(brief, { ...options, model })).rejects.toThrow('Invalid image model')
    expect(run.charges).toEqual([])
    expect(run.requests).toEqual([])
  })

  const invalid = ['not JSON ' + token, '{}']
  if (adapter === geminiImagen)
    invalid.push(JSON.stringify({ candidates: [{ content: { parts: [{ text: token }] } }] }))
  for (const value of ['', 'bad!', 'aGVsbG8=', 'iVBORw0KGgo=']) {
    const data = [{ b64_json: value }]
    const inlineData = { mimeType: 'image/png', data: value }
    const candidates = [{ content: { parts: [{ inlineData }] } }]
    invalid.push(JSON.stringify(adapter === openaiImage ? { data } : { candidates }))
  }
  test.each(invalid)(adapter.name + ' rejects malformed response %# without revealing its contents', async (body) => {
    using run = setup(adapter, fixture)
    run.network[read] = () => new Response(body)
    expect(await run.generate().catch(String)).toBe('Error: ' + adapter.label + ' did not return a valid PNG.')
    expect(run.requests).toHaveLength(1)
  })
}

test('AA-8 asset generate estimates the first built-in image adapter offline and saves its PNG', async () => {
  using project = game()
  await project.brief('sign')
  const estimate = await project.run('generate', 'oak', '--estimate')
  expect(estimate.code).toBe(0)
  expect(JSON.parse(estimate.said)).toMatchObject({ adapter: 'openai-image', estimateUsd: 0.04347 })
  expect(project.requests).toEqual([])
  project.io.env.OPENAI_API_KEY = token
  Object.assign(project.network, openaiFixture.routes())
  const generated = await project.run('generate', 'oak', '--confirm', '0.04347')
  expect(generated.code, generated.said).toBe(0)
  expect(project.requests).toHaveLength(1)
  expect(readFileSync(project.path('intake/textures/oak.sign.png'))).toEqual(Buffer.from(image))
  expect(project.read('intake/.acquire/oak.sign.json')).not.toContain(token)
})

test('asset generate honors a zero perCallUsd override for both estimate and delivery', async () => {
  using project = game()
  await project.brief('sign')
  project.io.env.XDG_CONFIG_HOME = project.cwd
  project.io.env.OPENAI_API_KEY = token
  mkdirSync(project.path('automata'))
  const adapters = { 'openai-image': { perCallUsd: 0 } }
  writeFileSync(project.path('automata/adapters.json'), JSON.stringify({ format: 1, adapters }), { mode: 0o600 })
  Object.assign(project.network, openaiFixture.routes())
  const estimate = await project.run('generate', 'oak', '--estimate')
  expect(JSON.parse(estimate.said).estimateUsd).toBe(0)
  expect(project.requests).toHaveLength(0)
  const generated = await project.run('generate', 'oak')
  expect(generated.code, generated.said).toBe(0)
  expect(project.requests).toHaveLength(1)
  expect(JSON.parse(project.read('intake/.acquire/oak.sign.json')).provenance.costUsd).toBe(0)
})

test.each(['decal', 'sign', 'reference'])('PixelLab refuses %s before charging or sending', async (kind) => {
  using run = setup(pixellab, pixellabFixture)
  const brief = { ...pixellabFixture.brief, outputs: [{ class: kind, file: 'unused' }] }
  await expect(run.generate(brief)).rejects.toThrow('only sprite, icon and tileset')
  expect(run.charges).toEqual([])
  expect(run.requests).toEqual([])
})

test.each([0, 0.14])('PixelLab charges %s once for one horizontal strip across retries', async (price) => {
  using run = setup(pixellab, pixellabFixture)
  const { read, brief, options } = pixellabFixture
  const success = run.network[read]!
  const statuses = [429, 503]
  run.network[read] = (request) => {
    const status = statuses.shift()
    return status ? new Response('Busy', { status }) : success(request)
  }
  run.host.setting = (key) => (key === 'perCallUsd' ? price : undefined)
  expect(pixellab.estimateCost!(brief, options, run.host)).toBe(price)
  const { files, provenance } = await run.generate()
  expect(files).toEqual([{ class: 'sprite', name: 'oak.sprite.png', bytes: Buffer.from(image) }])
  expect(provenance).toMatchObject({ provider: 'PixelLab', model: 'pixflux', costUsd: price })
  expect(run.charges).toEqual([price])
  expect(run.waits).toEqual([500, 1000])
  expect(run.requests).toHaveLength(3)
  const bodies = await Promise.all(run.requests.map((item) => item.json()))
  expect(bodies).toEqual([bodies[0], bodies[0], bodies[0]])
  expect(bodies[0]).toEqual({
    description: brief.prompt + ' Draw 2 consecutive 16x32 frames in one horizontal strip, without gaps.',
    image_size: { width: 32, height: 32 },
    no_background: true,
    seed: options.seed,
  })
  expect(run.requests[0]!.headers.get('authorization')).toBe('Bearer ' + token)
})

test('PixelLab rejects unknown models, invalid strip sizes and an aborted signal before spending', async () => {
  using run = setup(pixellab, pixellabFixture)
  const { brief, options } = pixellabFixture
  await expect(run.generate(brief, { ...options, model: 'unknown' })).rejects.toThrow('pixflux')
  await expect(run.generate({ ...brief, request: { frames: 40 } })).rejects.toThrow('strip')
  run.controller.abort()
  await expect(run.generate()).rejects.toThrow(/abort/i)
  expect(run.requests).toEqual([])
  expect(run.charges).toEqual([])
})

test('PixelLab rejects a PNG with the wrong strip width or a broken checksum', async () => {
  using run = setup(pixellab, pixellabFixture)
  const { read, brief } = pixellabFixture
  await expect(run.generate({ ...brief, request: { frames: 3 } })).rejects.toThrow('valid PNG')
  const corrupt = Buffer.from(image)
  corrupt[corrupt.length - 1] = 0
  run.network[read] = () => Response.json({ image: { type: 'base64', base64: corrupt.toString('base64') } })
  await expect(run.generate()).rejects.toThrow('valid PNG')
})
