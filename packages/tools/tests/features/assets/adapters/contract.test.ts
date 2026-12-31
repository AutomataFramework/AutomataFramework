import { expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempDisposableSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AssetAdapter, AssetBrief, AssetResult, GenerateOptions } from '../../../../src/index.ts'
import { capabilityForClass, provenanceSchema } from '../../../../src/asset-adapters/contract/contract.ts'
import { loadAdapterSettings } from '../../../../src/asset-adapters/settings.ts'
import { meter } from '../../../../src/asset-adapters/spend.ts'
import { builtinAdapters } from '../../../../src/asset-acquire/builtin.ts'
import { context, extension } from '../../../../src/asset-acquire/outside.ts'
import { prepareListed } from '../../../../src/assets/prepare.ts'
import { assetCommands } from '../../../../src/asset-acquire/command.ts'
import { runCommand } from '../../../../src/commands/builtins.ts'
import { fakeOutside, game, image, library, raw, routes, state, studio, token } from '../../../lib/adapters.ts'
import { ambientcg } from '../../../../src/asset-adapters/stock/ambientcg.ts'
import { ambientcgRoutes } from './fixtures/ambientcg.ts'
import type { Outside } from '../../../../src/asset-adapters/contract/outside.ts'
import { elevenlabs } from '../../../../src/asset-adapters/audio/elevenlabs.ts'
import { stableAudio } from '../../../../src/asset-adapters/audio/stable-audio.ts'
import { synth } from '../../../../src/asset-adapters/audio/synth.ts'
import { soundfont } from '../../../../src/asset-adapters/audio/soundfont.ts'
import { elevenlabsFixture } from './fixtures/elevenlabs.ts'
import { stableAudioFixture } from './fixtures/stable-audio.ts'
import { synthFixture } from './fixtures/synth.ts'
import { soundfontFixture } from './fixtures/soundfont.ts'
import { pixellab } from '../../../../src/asset-adapters/image/pixellab.ts'
import { pixellabFixture } from './fixtures/pixellab.ts'
import { openaiImage } from '../../../../src/asset-adapters/image/openai-image.ts'
import { geminiImagen } from '../../../../src/asset-adapters/image/gemini-imagen.ts'
import { openaiFixture } from './fixtures/openai-image.ts'
import { imagenFixture } from './fixtures/gemini-imagen.ts'
import { polyhaven } from '../../../../src/asset-adapters/stock/polyhaven.ts'
import { polyhavenRoutes } from './fixtures/polyhaven.ts'
import { fal } from '../../../../src/asset-adapters/router/fal.ts'
import { replicate } from '../../../../src/asset-adapters/router/replicate.ts'
import { falFixture } from './fixtures/fal.ts'
import { replicateFixture } from './fixtures/replicate.ts'

import { meshy } from '../../../../src/asset-adapters/model/meshy.ts'
import { meshyFixture } from './fixtures/meshy.ts'
import { tripo } from '../../../../src/asset-adapters/model/tripo.ts'
import { tripoFixture } from './fixtures/tripo.ts'
import { rodin } from '../../../../src/asset-adapters/model/rodin.ts'
import { rodinFixture } from './fixtures/rodin.ts'
import { comfyui } from '../../../../src/asset-adapters/local/comfyui.ts'
import { blender } from '../../../../src/asset-adapters/local/blender.ts'
import { localSpeech } from '../../../../src/asset-adapters/local/local-speech.ts'
import { comfyuiFixture } from './fixtures/comfyui.ts'
import { blenderFixture } from './fixtures/blender.ts'
import { speechFixture } from './fixtures/local-speech.ts'

const brief: AssetBrief = {
  id: 'oak',
  capability: 'pbr',
  subject: 'dry oak',
  prompt: 'dry oak.',
  outputs: [
    { file: raw, class: 'albedo' },
    { file: 'intake/textures/oak.normal.png', class: 'normal' },
  ],
  must: [],
  mustNot: [],
  size: {},
  budget: {},
  request: {},
}
const options: GenerateOptions = { inputs: [], seed: 15 }
const adapters = [library, studio, ...builtinAdapters]
type Fixture = {
  brief: AssetBrief
  options: GenerateOptions
  routes: typeof routes
  read?: string
  settings?: Record<string, unknown> | ((cwd: string) => Record<string, unknown>)
  start?: Outside['start']
  task?: { id: string; submit: string }
  charges: number[]
  waits: number[]
}
const fixtures = new Map<AssetAdapter, Fixture>([
  [elevenlabs, elevenlabsFixture],
  [stableAudio, stableAudioFixture],
  [synth, synthFixture],
  [soundfont, soundfontFixture],
  [comfyui, comfyuiFixture],
  [blender, blenderFixture],
  [localSpeech, speechFixture],
  [openaiImage, openaiFixture],
  [pixellab, pixellabFixture],
  [geminiImagen, imagenFixture],
  [fal, falFixture],
  [replicate, replicateFixture],
  [
    ambientcg,
    {
      brief,
      options: { ...options, pick: 'ambientcg:Wood001' },
      routes: ambientcgRoutes,
      read: 'ambientcg.com/api/v2/full_json',
      charges: [],
      waits: [],
    },
  ],
  [
    polyhaven,
    {
      brief,
      options: { ...options, pick: 'polyhaven:oak' },
      routes: polyhavenRoutes,
      read: 'api.polyhaven.com/files/oak',
      charges: [],
      waits: [],
    },
  ],
  [meshy, meshyFixture],
  [tripo, tripoFixture],
  [rodin, rodinFixture],
  [
    library,
    { brief, options: { ...options, pick: 'library:oak' }, routes, read: 'files.test/oak', charges: [], waits: [] },
  ],
  [
    studio,
    {
      brief,
      options,
      routes,
      read: 'studio.test/task-4',
      task: { id: 'task-4', submit: 'studio.test/create' },
      charges: [0.25],
      waits: [500],
    },
  ],
])

function fixtureFor(adapter: AssetAdapter) {
  const fixture = fixtures.get(adapter)
  if (!fixture) throw Error('Add a contract fixture for ' + adapter.name)
  return fixture
}

function setup(
  cwd: string,
  adapter: AssetAdapter,
  network = fixtureFor(adapter).routes(),
  { missing, limit }: { missing?: string; limit?: number } = {},
) {
  const fixture = fixtureFor(adapter)
  const fake = fakeOutside(network)
  if (adapter === soundfont) writeFileSync(join(cwd, soundfontFixture.settings.soundFont), 'bank')
  if (fixture.start) {
    const record = fake.outside.start
    const start = fixture.start
    fake.outside.start = async (...args) => {
      await record(...args)
      return start(...args)
    }
  }
  const tasks: string[] = [],
    lines: string[] = []
  const keys = adapters.flatMap((item) => item.secrets ?? [])
  const secrets = Object.fromEntries(keys.map((key) => [key, key === 'STUDIO_KEY' ? token : token + '-' + key]))
  if (missing) delete secrets[missing]
  const entry = typeof fixture.settings === 'function' ? fixture.settings(cwd) : fixture.settings
  if (entry) {
    mkdirSync(join(cwd, 'automata'), { recursive: true })
    const config = { format: 1, adapters: { [adapter.name]: entry } }
    writeFileSync(join(cwd, 'automata/adapters.json'), JSON.stringify(config), { mode: 0o600 })
  }
  const hosts = [...adapter.hosts]
  if (adapter.authMode === 'local' && typeof entry?.baseUrl === 'string') hosts.push(new URL(entry.baseUrl).host)
  const env = { PATH: 'programs', HOME: cwd, XDG_CONFIG_HOME: cwd, PRIVATE: 'never pass', ...secrets }
  const settings = loadAdapterSettings(cwd, env, adapters)
  const io = { cwd, env, outside: fake.outside, say: (line: string) => lines.push(line) }
  const cost = settings.estimateFor(adapter, fixture.brief, fixture.options)
  const spending = meter(limit ?? cost)
  const controller = new AbortController()
  const host = context(
    io,
    settings,
    adapter,
    fixture.brief.capability,
    spending.charge,
    (task) => tasks.push(task),
    controller.signal,
  )
  async function generate(values = fixture.options) {
    const input = structuredClone({ brief: fixture.brief, values })
    try {
      const result = await fake.observe(adapter).generate(input.brief, input.values, host)
      expect(JSON.stringify(result.provenance)).not.toContain(token)
      return result
    } catch (error) {
      expect(String(error)).not.toContain(token)
      throw error
    } finally {
      expect(lines.join('\n')).not.toContain(token)
      if (!hosts.length) expect(fake.requests).toHaveLength(0)
      for (const request of fake.requests) {
        expect(request.url).not.toContain(token)
        expect(hosts).toContain(new URL(request.url).host)
      }
    }
  }
  return { ...fake, tasks, lines, host, generate, controller, spending, cost }
}

test('C1 adapter names are unique and every adapter has a fixture', () => {
  expect(new Set(adapters.map(({ name }) => name)).size).toBe(adapters.length)
  for (const adapter of adapters) {
    expect(adapter.name).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    expect(adapter.capabilities.length).toBeGreaterThan(0)
    expect(adapter.capabilities).toContain(fixtureFor(adapter).brief.capability)
    if (adapter.source === 'stock') expect(adapter.estimateCost).toBeUndefined()
  }
})

for (const adapter of adapters) {
  const fixture = fixtureFor(adapter)
  const { name, label } = adapter
  const { read } = fixture
  if (adapter.hosts.length > 0 && !read) throw Error('Add a read route for ' + name)
  test('C2-C5 and C8 ' + name + ' delivers valid files and provenance within declared access and cost', async () => {
    using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
    const run = setup(root.path, adapter)
    await expect(run.host.http(new Request('https://undeclared.invalid'))).rejects.toThrow('undeclared host')
    expect(run.requests).toHaveLength(0)
    const { files, provenance } = await run.generate()
    if (run.requests.length > 0) expect(read).toBeTruthy()
    expect(files.map((file) => file.class).toSorted()).toEqual(
      fixture.brief.outputs.map((output) => output.class).toSorted(),
    )
    for (const file of files) {
      const capability = capabilityForClass(file.class)
      expect(capability).toBe(fixture.brief.capability)
      expect(extension(capability!, file.bytes)).toBeTruthy()
    }
    expect(provenanceSchema.parse(provenance).costUsd).toBe(run.cost)
    if (provenance.sourceUrl) {
      const url = new URL(provenance.sourceUrl)
      expect(url.search + url.username + url.password).toBe('')
    }
    if (adapter.source === 'stock') {
      expect(provenance.sourceUrl).toBeTruthy()
      expect(provenance.license).toBe('CC0-1.0')
    }
    expect(run.spending.spent()).toBe(run.cost)
    expect(run.charges).toEqual(fixture.charges)
    expect(run.tasks).toEqual(fixture.task ? [fixture.task.id] : [])
    expect(run.waits).toEqual(fixture.waits)
    for (const request of run.requests) {
      expect(request.redirect).toBe('manual')
      expect(request.headers.get('user-agent')).toBe('automata-tools')
      if (new URL(request.url).hostname === 'files.test') expect(request.headers.has('authorization')).toBe(false)
    }
  })

  if (adapter.estimateCost)
    test('C6 ' + name + ' checks the meter before submitting', async () => {
      using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
      const run = setup(root.path, adapter, fixture.routes(), { limit: 0 })
      expect(run.cost).toBeGreaterThan(0)
      await expect(run.generate()).rejects.toThrow('Stopped before spending')
      expect(run.requests).toHaveLength(0)
    })

  for (const key of adapter.secrets ?? [])
    test('C7 ' + name + ' names missing ' + key + ' before requesting', async () => {
      using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
      const run = setup(root.path, adapter, fixture.routes(), { missing: key })
      await expect(run.generate()).rejects.toThrow(key)
      expect(run.requests).toHaveLength(0)
    })

  if (read) {
    test('C8-C9 ' + name + ' reports a redacted 401 without retrying', async () => {
      using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
      const network = fixture.routes()
      const run = setup(root.path, adapter, network)
      const key = adapter.secrets?.[0]
      const body = key ? run.host.secret(key) : 'Unauthorized.'
      network[read] = () => new Response(body, { status: 401 })
      const error = await run.generate().catch(String)
      expect(error).toBe('Error: ' + label + ' answered 401. ' + (key ? '[secret]' : body))
      expect(run.waits).toEqual(fixture.waits)
      expect(run.requests.filter((request) => endpoint(request) === read)).toHaveLength(1)
    })

    test.each([429, 500])('C9 ' + name + ' waits between at most three attempts on %i', async (status) => {
      using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
      const network = fixture.routes()
      const run = setup(root.path, adapter, network)
      const waitsAtRequest: number[] = []
      network[read] = () => {
        waitsAtRequest.push(run.waits.length)
        return new Response('Busy.', { status })
      }
      await expect(run.generate()).rejects.toThrow(label + ' answered ' + status + '. Busy.')
      expect(waitsAtRequest.length).toBeGreaterThan(1)
      expect(waitsAtRequest.length).toBeLessThanOrEqual(3)
      for (const [index, count] of waitsAtRequest.entries())
        if (index) expect(count).toBeGreaterThan(waitsAtRequest[index - 1]!)
    })
  }

  test('C10 ' + name + ' sends byte-identical bodies for the same brief and seed', async () => {
    using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
    async function bodies() {
      const run = setup(root.path, adapter)
      const { files } = await run.generate()
      const requests = await Promise.all(
        run.requests.map(async (request) => new Uint8Array(await request.arrayBuffer())),
      )
      return {
        requests,
        commands: run.commands.map(([command, input, { cwd }]) => [
          command.map((arg) => arg.replaceAll(cwd, '{cwd}')),
          input,
        ]),
        local: adapter.hosts.length ? [] : files,
      }
    }
    expect(await bodies()).toEqual(await bodies())
  })

  const task = fixture.task
  if (task) {
    if (!read) throw Error('Add a polling route for ' + name)
    test('C11 ' + name + ' resumes without submitting or charging again', async () => {
      using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
      const run = setup(root.path, adapter)
      await run.generate({ ...fixture.options, resume: task.id })
      expect(run.requests.map(endpoint)).not.toContain(task.submit)
      expect(run.requests.map(endpoint)).toContain(read)
      expect(run.charges).toEqual([])
      expect(run.tasks).toEqual([])
    })
    test('C12 ' + name + ' stops polling within one wait on abort', async () => {
      using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
      const run = setup(root.path, adapter)
      const wait = run.host.wait
      run.host.wait = async (milliseconds) => {
        await wait(milliseconds)
        run.controller.abort()
      }
      await expect(run.generate()).rejects.toThrow(/abort/i)
      expect(run.waits).toHaveLength(1)
      expect(run.requests.map(endpoint)).toEqual([task.submit])
    })
  }
}

function endpoint(request: Request) {
  const { host, pathname } = new URL(request.url)
  return host + pathname
}

test('the caller can abort HTTP and download requests through the same signal', async () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
  const { host, requests, controller } = setup(root.path, studio)
  await host.http(new Request('https://studio.test/task-4'))
  expect(await host.download('https://files.test/oak')).toEqual(Buffer.from(image))
  expect(host.signal).toBe(controller.signal)
  expect(requests.map((request) => request.signal.aborted)).toEqual([false, false])
  controller.abort()
  expect(requests.map((request) => request.signal.aborted)).toEqual([true, true])
})
test('request boundaries refuse undeclared hosts and preserve only bounded redacted errors', async () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
  const { host, requests } = setup(root.path, studio, {
    'studio.test/task': () => new Response(token + ' ?private ' + 'x'.repeat(300), { status: 403 }),
  })
  await expect(host.http(new Request('https://other.test'))).rejects.toThrow('undeclared host')
  expect(requests).toHaveLength(0)
  const error = await host
    .http(new Request('https://studio.test/task?private', { headers: { authorization: token } }))
    .catch(String)
  expect(error).toStartWith('Error: Studio answered 403. [secret]')
  expect(error).not.toContain('private')
  expect(String(error).length).toBeLessThanOrEqual(228)
})
test('only an explicit manual HTTP request can inspect a redirect and no request follows it automatically', async () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
  const { host, requests } = setup(root.path, studio, {
    'studio.test/task': () => Response.redirect('https://other.test/'),
  })
  const url = 'https://studio.test/task'
  await expect(host.http(new Request(url))).rejects.toThrow('answered 302')
  await expect(host.download(url)).rejects.toThrow('answered 302')
  const response = await host.http(new Request(url, { redirect: 'manual' }))
  expect(response.headers.get('location')).toBe('https://other.test/')
  expect(requests.map((request) => request.url)).toEqual([url, url, url])
})

test('downloads refuse credentials, insecure links, oversize and wrong bytes', async () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
  const { host, requests } = setup(root.path, studio, {
    'files.test/large': () => new Response('x', { headers: { 'Content-Length': '536870913' } }),
    'files.test/empty': () => new Response(null),
    'files.test/wrong': () => new Response('OggS'),
  })
  await expect(host.download('http://files.test/oak')).rejects.toThrow('HTTPS')
  await expect(host.download('https://user@files.test/oak')).rejects.toThrow('credentials')
  expect(requests).toHaveLength(0)
  await expect(host.download('https://files.test/large')).rejects.toThrow('512 MB')
  await expect(host.download('https://files.test/empty')).rejects.toThrow('Unexpected file format for pbr.')
  await expect(host.download('https://files.test/wrong')).rejects.toThrow('format')
  await expect(host.download('https://absent.test')).rejects.toThrow('Unexpected request to absent.test')
  expect(extension('model3D', Buffer.from('glTF'))).toBe('glb')
  expect(extension('voice', Buffer.from('ID3'))).toBe('mp3')
  expect(extension('sound', Buffer.from('OggS'))).toBe('ogg')
  expect(() => extension('sound', Buffer.from('RIFFWAVE'))).toThrow('format')
  expect(extension('sound', Buffer.from('RIFF1234WAVE'))).toBe('wav')
  expect(extension('image', Buffer.from('RIFF1234WEBP'))).toBe('png')
})
test('only declared keys reach adapters and their programs', async () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
  const { host, commands } = setup(root.path, studio)
  expect(() => setup(root.path, library).host.secret('STUDIO_KEY')).toThrow(
    'Library needs STUDIO_KEY. Set it in .env.local or adapters.json.',
  )
  expect(() => host.secret('PRIVATE')).toThrow('Studio needs PRIVATE')
  await host.run(['paint', '--json'], 'input')
  expect(commands).toEqual([
    [
      ['paint', '--json'],
      'input',
      { cwd: join(root.path, 'intake/.acquire'), env: { PATH: 'programs', HOME: root.path, STUDIO_KEY: token } },
    ],
  ])
  expect(host.now().toISOString()).toBe('2026-05-06T00:00:00.000Z')
})
test('charges stop before the next billable request', async () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
  const { host, requests } = setup(root.path, studio)
  host.charge(0.01)
  await expect(studio.generate(brief, options, host)).rejects.toThrow('Stopped before spending')
  expect(requests).toHaveLength(0)
})
async function expectGenerationFailure(project: ReturnType<typeof game>, implementation: AssetAdapter['generate']) {
  const lines: string[] = []
  const command = assetCommands([{ ...studio, generate: implementation }], prepareListed).find(
    (item) => item.tool === 'asset_generate',
  )!
  const result = await runCommand(
    command,
    { brief: 'oak', confirm: 0.25 },
    { ...project.io, say: (line) => lines.push(line) },
  )
  expect(result.ok).toBe(false)
  expect(JSON.stringify([lines, result])).not.toContain(token)
  return lines
}
const provenance = {
  provider: 'Studio',
  model: null,
  sourceUrl: null,
  license: 'proprietary',
  prompt: null,
  seed: 1,
  costUsd: 0.25,
}
const file = { name: 'unused', class: 'albedo', bytes: image }
const invalid: AssetResult[] = [
  { files: [], provenance },
  { files: [file, file], provenance },
  { files: [{ ...file, class: 'normal' }], provenance },
  { files: [{ ...file, bytes: Buffer.from('html') }], provenance },
  { files: [file], provenance: { ...provenance, sourceUrl: 'https://example.test/?key=' + token } },
  { files: [file], provenance: { ...provenance, sourceUrl: 'https://user@example.test' } },
  { files: [file], provenance: Object.assign({ extra: true }, provenance) },
]
test.each(invalid)('invalid delivery %# never reaches disk', async (result) => {
  using project = game()
  await project.brief()
  await expectGenerationFailure(project, async () => result)
  for (const path of [raw, state, 'SOURCE.provenance.json']) expect(existsSync(project.path(path))).toBe(false)
})
test('messages are redacted and secret-bearing task and provenance records are refused', async () => {
  using project = game()
  await project.brief()
  const lines = await expectGenerationFailure(project, async (_, __, host) => {
    host.say(token)
    host.checkpoint(token)
    throw Error(token)
  })
  expect(lines).toEqual(['[secret]'])
  expect(existsSync(project.path(state))).toBe(false)
  await expectGenerationFailure(project, async () => ({ files: [file], provenance: { ...provenance, prompt: token } }))
  expect(existsSync(project.path(state))).toBe(false)
  expect(existsSync(project.path('SOURCE.provenance.json'))).toBe(false)
})
