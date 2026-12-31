import { expect, test } from 'bun:test'
import { mkdtempDisposableSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AssetAdapter, AssetBrief, GenerateOptions } from '../../../../src/index.ts'
import { context } from '../../../../src/asset-acquire/outside.ts'
import { geminiImagen } from '../../../../src/asset-adapters/image/gemini-imagen.ts'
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
      model: 'gpt-image-1',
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
  run.host.setting = (key) => (key === 'model' ? 'gpt-image-1-mini' : undefined)
  const { brief, options } = openaiFixture
  expect(openaiImage.estimateCost!(brief, options, run.host)).toBe(0.011)
  const portrait = { ...brief, size: { width: 300, height: 500 } }
  const wide = { ...brief, size: {}, request: { longest: 1536 } }
  const override = { ...options, model: 'gpt-image-1' }
  expect(openaiImage.estimateCost!(portrait, options, run.host)).toBe(0.015)
  expect(openaiImage.estimateCost!(wide, override, run.host)).toBe(0.063)
  await run.generate(portrait)
  await run.generate(wide, override)
  expect(await run.requests[0]!.json()).toMatchObject({ size: '1024x1536', model: 'gpt-image-1-mini' })
  expect(await run.requests[1]!.json()).toMatchObject({ size: '1536x1024', model: 'gpt-image-1' })
  expect(run.charges).toEqual([0.015, 0.063])
})

test('Imagen sends the key only as a header and records the selected model and price', async () => {
  using run = setup(geminiImagen, imagenFixture)
  const { brief, options, read } = imagenFixture
  const model = 'imagen-4.0-fast-generate-001'
  run.host.setting = (key) => (key === 'model' ? 'imagen-4.0-ultra-generate-001' : undefined)
  const path = 'generativelanguage.googleapis.com/v1beta/models/' + model + ':predict'
  run.network[path] = run.network[read]!
  expect(geminiImagen.estimateCost!(brief, options, run.host)).toBe(0.06)
  expect(geminiImagen.estimateCost!(brief, { ...options, model }, run.host)).toBe(0.02)
  const result = await run.generate(brief, { ...options, model })
  const request = run.requests[0]!
  expect(request.method).toBe('POST')
  expect(request.url).toBe('https://' + path)
  expect(new URL(request.url).search).toBe('')
  expect(request.headers.get('x-goog-api-key')).toBe(token)
  expect(request.headers.has('authorization')).toBe(false)
  expect(await request.json()).toEqual({
    instances: [{ prompt: brief.prompt }],
    parameters: { sampleCount: 1, outputOptions: { mimeType: 'image/png' } },
  })
  expect(result.provenance).toEqual({
    provider: 'Gemini Imagen',
    model,
    license: 'proprietary',
    sourceUrl: null,
    prompt: brief.prompt,
    seed: options.seed,
    costUsd: 0.02,
  })
  expect(run.charges).toEqual([0.02])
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

  const invalid = ['not JSON ' + token, '{}']
  for (const value of ['', 'bad!', 'aGVsbG8=', 'iVBORw0KGgo=']) {
    const data = [{ b64_json: value }]
    const predictions = [{ bytesBase64Encoded: value }]
    invalid.push(JSON.stringify(adapter === openaiImage ? { data } : { predictions }))
  }
  test.each(invalid)(adapter.name + ' rejects malformed response %# without revealing its contents', async (body) => {
    using run = setup(adapter, fixture)
    run.network[read] = () => new Response(body)
    expect(await run.generate().catch(String)).toBe('Error: ' + adapter.label + ' did not return a valid PNG.')
    expect(run.requests).toHaveLength(1)
  })
}

test('asset generate estimates the first built-in image adapter offline and saves its PNG', async () => {
  using project = game()
  await project.brief('sign')
  const estimate = await project.run('generate', 'oak', '--estimate')
  expect(estimate.code).toBe(0)
  expect(JSON.parse(estimate.said)).toMatchObject({ adapter: 'openai-image', estimateUsd: 0.042 })
  expect(project.requests).toEqual([])
  project.io.env.OPENAI_API_KEY = token
  Object.assign(project.network, openaiFixture.routes())
  const generated = await project.run('generate', 'oak', '--confirm', '0.042')
  expect(generated.code, generated.said).toBe(0)
  expect(project.requests).toHaveLength(1)
  expect(readFileSync(project.path('intake/textures/oak.sign.png'))).toEqual(Buffer.from(image))
  expect(project.read('intake/.acquire/oak.sign.json')).not.toContain(token)
})
