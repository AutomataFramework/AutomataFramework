import { expect, test } from 'bun:test'
import { decodePng } from '@automataframework/art'
import { existsSync, mkdirSync, mkdtempDisposableSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AssetAdapter, AssetBrief, GenerateOptions } from '../../../../src/index.ts'
import { context } from '../../../../src/asset-acquire/outside.ts'
import { loadAdapterSettings } from '../../../../src/asset-adapters/settings.ts'
import { fal } from '../../../../src/asset-adapters/router/fal.ts'
import { replicate } from '../../../../src/asset-adapters/router/replicate.ts'
import { fakeOutside, game, image, raw, token } from '../../../lib/adapters.ts'
import { falFixture } from './fixtures/fal.ts'
import { replicateFixture } from './fixtures/replicate.ts'

function setup(adapter = fal, capability: AssetBrief['capability'] = 'image', ...classes: string[]) {
  const root = mkdtempDisposableSync(join(tmpdir(), 'router-'))
  const fixture = adapter === fal ? falFixture : replicateFixture
  const network = fixture.routes()
  const fake = fakeOutside(network)
  const env = { HOME: root.path, [adapter.secrets![0]!]: token }
  const settings = loadAdapterSettings(root.path, env, [adapter])
  const io = { cwd: root.path, env, outside: fake.outside, say() {} }
  const tasks: string[] = []
  const host = context(
    io,
    settings,
    adapter,
    capability,
    () => {},
    (id) => tasks.push(id),
  )
  const outputs = classes.length ? classes.map((kind) => ({ class: kind, file: 'unused' })) : fixture.brief.outputs
  const brief = { ...fixture.brief, capability, outputs }
  const observed = fake.observe(adapter)
  return {
    ...fake,
    tasks,
    network,
    host,
    brief,
    generate: (model?: string, inputs: GenerateOptions['inputs'] = []) =>
      observed.generate(brief, { seed: 15, inputs, ...(model && { model }) }, host),
    [Symbol.dispose]() {
      root.remove()
    },
  }
}

function queue(run: Pick<ReturnType<typeof setup>, 'network'>, slug: string, result: object) {
  const base = 'queue.fal.run/' + slug
  const path = base.split('/').slice(0, 3).join('/') + '/requests/job'
  run.network[base] = () => Response.json({ request_id: 'job' })
  run.network[path + '/status'] = () => Response.json({ status: 'COMPLETED' })
  run.network[path] = () => Response.json(result)
}

for (const [adapter, fixture, prefix, pending] of [
  [fal, falFixture, 'Key ', 'IN_PROGRESS'],
  [replicate, replicateFixture, 'Bearer ', 'processing'],
] as const) {
  test(
    adapter.name + ' checkpoints before polling, retries a busy queue and downloads PNG without credentials',
    async () => {
      using run = setup(adapter)
      const complete = run.network[fixture.read]!
      const statuses = [pending]
      run.network[fixture.read] = (request) => {
        expect(run.tasks).toEqual([fixture.task.id])
        return statuses.pop() ? Response.json({ status: pending }) : complete(request)
      }
      const { files, provenance } = await run.generate()
      expect(files[0]!.bytes).toEqual(Buffer.from(image))
      expect(provenance.costUsd).toBe(0.003)
      const request = run.requests[0]!
      expect(request.headers.get('authorization')).toBe(prefix + token)
      expect(request.method).toBe('POST')
      const input = { prompt: run.brief.prompt, seed: 15, output_format: 'png' }
      expect(await request.json()).toEqual(adapter === fal ? input : { input })
      expect(run.requests.at(-1)!.headers.has('authorization')).toBe(false)
      expect(run.waits).toEqual([5000, 5000])
    },
  )
  test(adapter.name + ' times out even with a fixed clock', async () => {
    using run = setup(adapter)
    run.network[fixture.read] = () => Response.json({ status: pending })
    await expect(run.generate()).rejects.toThrow('20 minutes')
    expect(run.waits).toHaveLength(240)
    expect(run.waits.reduce((total, wait) => total + wait, 0)).toBe(1_200_000)
    expect(run.charges).toEqual([0.003])
  })
  for (const status of adapter === fal ? ['FAILED'] : ['failed', 'canceled']) {
    test(adapter.name + ' stops polling on ' + status, async () => {
      using run = setup(adapter)
      run.network[fixture.read] = () => Response.json({ status })
      await expect(run.generate()).rejects.toThrow('failed')
      expect(run.requests).toHaveLength(2)
      expect(run.waits).toEqual([5000])
    })
  }
  test(adapter.name + ' stops after three busy submissions and charges once', async () => {
    using run = setup(adapter)
    run.network[fixture.task.submit] = () => new Response('Busy', { status: 503 })
    await expect(run.generate()).rejects.toThrow('503')
    expect(run.requests).toHaveLength(3)
    expect(run.charges).toEqual([0.003])
    expect(run.tasks).toEqual([])
  })
  test(adapter.name + ' rejects truncated PNG data', async () => {
    using run = setup(adapter)
    run.network[adapter.hosts.at(-1) + '/oak.png'] = () => new Response(Buffer.from(image.slice(0, 10)))
    await expect(run.generate()).rejects.toThrow(/PNG/)
  })
}

test('PATINA needs --input before charging and delivers requested maps in brief order', async () => {
  using run = setup(fal, 'pbr', 'normal', 'orm', 'height')
  await expect(run.generate('patina')).rejects.toThrow('--input')
  expect(run.charges).toEqual([])
  expect(run.requests).toEqual([])
  const maps = ['normal', 'roughness', 'metalness', 'height']
  const images = maps.toReversed().map((map_type) => ({ map_type, url: 'https://fal.run/' + map_type }))
  queue(run, 'fal-ai/patina', { images })
  for (const map of maps) run.network['fal.run/' + map] = () => new Response(Buffer.from(image))
  const { files } = await run.generate('patina', [{ path: raw, bytes: image }])
  expect(files.map((file) => file.class)).toEqual(['normal', 'orm', 'height'])
  expect(Array.from(decodePng(files[1]!.bytes).rgba.slice(0, 4))).toEqual([255, 127, 127, 255])
  expect(await run.requests[0]!.json()).toEqual({
    maps,
    seed: 15,
    image_url: 'data:image/png;base64,' + Buffer.from(image).toString('base64'),
  })
  expect(run.charges).toEqual([0.05])
})

test('the CLI rejects missing PBR input before even searching stock', async () => {
  using project = game()
  await project.brief('normal')
  const result = await project.run('generate', 'oak', '--adapter', 'fal', '--model', 'patina', '--confirm', '1')
  expect(result.code).toBe(1)
  expect(result.said).toContain('--input')
  expect(project.requests).toEqual([])
})

test.each(['trellis', 'hunyuan3d'])('%s downloads a binary glTF model', async (model) => {
  using run = setup(fal, 'model3D', 'figure')
  const slug = model === 'trellis' ? 'fal-ai/trellis-2' : 'fal-ai/hunyuan3d-v3/text-to-3d'
  queue(run, slug, { model_glb: { url: 'https://fal.run/model' } })
  const json = Buffer.from('{"asset":{"version":"2.0"}} ')
  const glb = Buffer.concat([Buffer.alloc(20), json])
  glb.write('glTF')
  glb.writeUInt32LE(2, 4)
  glb.writeUInt32LE(glb.length, 8)
  glb.writeUInt32LE(json.length, 12)
  glb.write('JSON', 16)
  run.network['fal.run/model'] = () => new Response(glb)
  const result = await run.generate(model, model === 'trellis' ? [{ path: raw, bytes: image }] : [])
  if (model === 'trellis')
    expect(await run.requests[0]!.json()).toEqual({
      image_url: 'data:image/png;base64,' + Buffer.from(image).toString('base64'),
      seed: 15,
      resolution: '1024',
    })
  expect(result.files[0]!.bytes).toEqual(glb)
  expect(result.provenance.model).toBe(slug)
})

test.each(['sound', 'music'] as const)('Stable Audio returns WAV for %s', async (capability) => {
  using run = setup(fal, capability, capability === 'music' ? 'music' : 'emitter')
  queue(run, 'fal-ai/stable-audio-25/text-to-audio', { audio: { url: 'https://fal.run/sound' } })
  const wav = Buffer.from(
    '524946462600000057415645666d74201000000001000100401f0000803e00000200100064617461020000000000',
    'hex',
  )
  run.network['fal.run/sound'] = () => new Response(wav)
  expect((await run.generate()).files[0]!.bytes).toEqual(wav)
})

test('Iris360 returns a PNG panorama', async () => {
  using run = setup(fal, 'hdri', 'cubemap')
  queue(run, 'speridlabs/iris360-dev', { images: [{ url: 'https://fal.run/oak.png' }] })
  expect((await run.generate()).files[0]!.bytes).toEqual(Buffer.from(image))
})

test('fal requests vector illustration style and saves the Recraft SVG', async () => {
  using project = game()
  await project.brief('sign')
  project.io.env.FAL_KEY = token
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/></svg>'
  queue(project, 'fal-ai/recraft/v3/text-to-image', { images: [{ url: 'https://fal.run/art.svg' }] })
  project.network['fal.run/art.svg'] = () => new Response(svg)
  const result = await project.run('generate', 'oak', '--adapter', 'fal', '--model', 'recraft', '--confirm', '0.08')
  expect(result.code, result.said).toBe(0)
  expect(await project.requests[0]!.json()).toMatchObject({ style: 'vector_illustration' })
  expect(project.read('intake/vectors/oak.svg')).toBe(svg)
})

test('Recraft saves a vector and reuses it without preparing, even with clearance', async () => {
  using project = game()
  await project.brief('sign')
  project.io.env.REPLICATE_API_TOKEN = token
  const svg = '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>'
  project.network['api.replicate.com/v1/models/recraft-ai/recraft-v3-svg/predictions'] = () =>
    Response.json({ id: 'art' })
  project.network['api.replicate.com/v1/predictions/art'] = () =>
    Response.json({ status: 'succeeded', output: 'https://api.replicate.com/art.svg' })
  project.network['api.replicate.com/art.svg'] = () => new Response(svg)
  const args = ['generate', 'oak', '--adapter', 'replicate', '--model', 'recraft', '--clearance', 'approved']
  const result = await project.run(...args, '--confirm', '0.08')
  expect(result.code, result.said).toBe(0)
  expect(result.said).not.toContain('prepare')
  expect(project.read('intake/vectors/oak.svg')).toBe(svg)
  expect(existsSync(project.path('intake/textures/oak.sign.png'))).toBe(false)
  expect(JSON.parse(project.read('intake/.acquire/oak.sign.json')).status).toBe('fetched')
  expect(JSON.parse(project.read('SOURCE.provenance.json')).assets['oak.sign'].costUsd).toBe(0.08)
  expect((await project.run(...args)).code).toBe(0)
  expect(project.requests).toHaveLength(3)
})

function configure(project: ReturnType<typeof game>, adapter: AssetAdapter, fields: object) {
  project.io.env.XDG_CONFIG_HOME = project.cwd
  mkdirSync(project.path('automata'))
  const adapters = { [adapter.name]: { apiKey: token, ...fields } }
  writeFileSync(project.path('automata/adapters.json'), JSON.stringify({ format: 1, adapters }), { mode: 0o600 })
}
for (const adapter of [fal, replicate]) {
  test.each([0, 0.12])(
    adapter.name + ' uses perCallUsd %s for estimates, confirmation and delivery',
    async (perCallUsd) => {
      using project = game()
      await project.brief('sign')
      configure(project, adapter, { perCallUsd })
      const args = ['generate', 'oak', '--adapter', adapter.name]
      const estimate = await project.run(...args, '--estimate')
      expect(JSON.parse(estimate.said).estimateUsd).toBe(perCallUsd)
      if (perCallUsd) {
        const refused = await project.run(...args, '--confirm', '0.01')
        expect(refused.code).toBe(1)
        expect(refused.said).toContain('--confirm 0.12')
        args.push('--confirm', String(perCallUsd))
      }
      expect(project.requests).toEqual([])
      Object.assign(project.network, (adapter === fal ? falFixture : replicateFixture).routes())
      const result = await project.run(...args)
      expect(result.code, result.said).toBe(0)
      expect(JSON.parse(project.read('SOURCE.provenance.json')).assets['oak.sign'].costUsd).toBe(perCallUsd)
    },
  )

  test.each([0, 0.12])(adapter.name + ' charges the configured perCallUsd %s once', async (perCallUsd) => {
    using run = setup(adapter)
    run.host.setting = (key) => (key === 'perCallUsd' ? perCallUsd : undefined)
    await run.generate()
    expect(run.charges).toEqual([perCallUsd])
  })

  test(adapter.name + ' estimates and uses a user-global model with an explicit price', async () => {
    using project = game()
    await project.brief('sign')
    const mine = { [adapter.name]: 'custom/ink', capability: 'image', output: 'png', priceUsd: 0.12 }
    configure(project, adapter, { models: { mine } })
    const args = ['generate', 'oak', '--adapter', adapter.name, '--model', 'mine']
    expect(JSON.parse((await project.run(...args, '--estimate')).said).estimateUsd).toBe(0.12)
    expect(project.requests).toEqual([])
    const fixture = adapter === fal ? falFixture : replicateFixture
    const path = adapter === fal ? 'queue.fal.run/custom/ink' : 'api.replicate.com/v1/models/custom/ink/predictions'
    const network = fixture.routes()
    for (const [key, route] of Object.entries(network))
      project.network[key.replace('fal-ai/flux', 'custom/ink')] = route
    project.network[path] = network[fixture.task.submit]!
    const result = await project.run(...args, '--confirm', '0.12')
    expect(result.code, result.said).toBe(0)
    expect(JSON.parse(project.read('intake/.acquire/oak.sign.json')).provenance.model).toBe('custom/ink')
  })
}

test.each([
  { capability: 'video' },
  { capability: 'voice' },
  { capability: 'other' },
  { output: 'wav' },
  { priceUsd: undefined },
  { priceUsd: -1 },
  { priceUsd: '0' },
  { extra: true },
  { fal: '../wrong' },
])('invalid global model %# fails before requesting', async (fields) => {
  using project = game()
  const mine = { fal: 'custom/ink', capability: 'image', output: 'png', priceUsd: 0, ...fields }
  configure(project, fal, { models: { mine } })
  const result = await project.run('adapters')
  expect(result.code).toBe(1)
  expect(result.said).toContain('adapters.json')
  expect(project.requests).toEqual([])
})

for (const [model, capability, kind] of [
  ['patina', 'pbr', 'normal'],
  ['trellis', 'model3D', 'figure'],
] as const) {
  test.each([{ bytes: undefined }, { bytes: Buffer.from('not an image') }, { bytes: image.slice(0, 10) }])(
    model + ' rejects invalid --input %# before estimating or charging with a price override',
    async ({ bytes }) => {
      using run = setup(fal, capability, kind)
      run.host.setting = (key) => (key === 'perCallUsd' ? 0 : undefined)
      using project = game()
      await project.brief(kind)
      configure(project, fal, { perCallUsd: 0 })
      const args = ['generate', 'oak', '--adapter', 'fal', '--model', model, '--estimate']
      if (bytes) writeFileSync(project.path('reference.png'), bytes)
      const result = await project.run(...args, ...(bytes ? ['--input', 'reference.png'] : []))
      const error = bytes ? 'PNG' : '--input'
      expect(result.code).toBe(1)
      expect(result.said).toContain(error)
      await expect(run.generate(model, bytes ? [{ path: raw, bytes }] : [])).rejects.toThrow(error)
      expect(project.requests).toEqual([])
      expect(run.requests).toEqual([])
      expect(run.charges).toEqual([])
    },
  )
}

test('project settings reject router model definitions', async () => {
  using project = game()
  project.settings({ models: { fal: { fal: 'custom/ink', capability: 'image', output: 'png', priceUsd: 0 } } })
  const result = await project.run('adapters')
  expect(result.code).toBe(1)
  expect(result.said).toContain('automata.adapters.json')
  expect(project.requests).toEqual([])
})
