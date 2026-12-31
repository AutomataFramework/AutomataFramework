import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempDisposableSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Json } from '@automataframework/core'
import type { AdapterContext } from '../../../../src/index.ts'
import { readiness } from '../../../../src/asset-acquire/acquire.ts'
import { context as adapterContext } from '../../../../src/asset-acquire/outside.ts'
import { builtinAdapters } from '../../../../src/asset-acquire/builtin.ts'
import { meter } from '../../../../src/asset-adapters/spend.ts'
import { loadAdapterSettings } from '../../../../src/asset-adapters/settings.ts'
import { elevenlabs } from '../../../../src/asset-adapters/audio/elevenlabs.ts'
import { stableAudio } from '../../../../src/asset-adapters/audio/stable-audio.ts'
import { soundfont } from '../../../../src/asset-adapters/audio/soundfont.ts'
import { synth } from '../../../../src/asset-adapters/audio/synth.ts'
import { fakeOutside, game, token } from '../../../lib/adapters.ts'
import { audioBrief, options, sample } from './fixtures/audio.ts'
import { elevenlabsFixture } from './fixtures/elevenlabs.ts'
import { soundfontFixture } from './fixtures/soundfont.ts'

function host(settings: Record<string, Json> = {}) {
  const requests: Request[] = []
  const charges: number[] = []
  const commands: string[][] = []
  const controller = new AbortController()
  const context: AdapterContext = {
    signal: controller.signal,
    setting: (name) => settings[name],
    secret: () => token,
    charge: (amount) => charges.push(amount),
    async http(request) {
      requests.push(request)
      return new Response(sample)
    },
    async run(command, input) {
      commands.push([...command])
      expect(Buffer.from(input, 'base64')).toEqual(soundfontFixture.options.inputs[0]!.bytes)
      return { code: 0, output: sample.toString('base64') }
    },
    async download() {
      throw Error('Unexpected download')
    },
    async wait() {
      throw Error('Unexpected wait')
    },
    now() {
      throw Error('Unexpected clock access')
    },
    checkpoint() {
      throw Error('Unexpected checkpoint')
    },
    say() {},
  }
  return { context, requests, charges, commands, controller }
}

test('audio defaults vary by capability and respect explicit choices', () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'audio-'))
  const settings = loadAdapterSettings(root.path, {}, builtinAdapters)
  expect(settings.orderFor('sound')).toEqual(['elevenlabs', 'stable-audio', 'synth', 'fal', 'replicate'])
  expect(settings.orderFor('voice')).toEqual(['elevenlabs', 'local-speech'])
  expect(settings.orderFor('music')).toEqual(['stable-audio', 'elevenlabs', 'soundfont', 'fal', 'replicate'])
  expect(settings.orderFor('music', 'soundfont')).toEqual(['soundfont'])
  writeFileSync(
    join(root.path, 'automata.adapters.json'),
    JSON.stringify({ format: 1, prefer: { music: ['soundfont'] } }),
  )
  expect(loadAdapterSettings(root.path, {}, builtinAdapters).orderFor('music')).toEqual([
    'soundfont',
    'stable-audio',
    'elevenlabs',
    'fal',
    'replicate',
  ])
})

test.each(['impact', 'step', 'whoosh', 'click', 'hum', 'unknown'])(
  'synth reproduces the first whole preset word for %s',
  async (word) => {
    const brief = audioBrief(
      'interface',
      'impacts footsteps ' + word.toUpperCase() + (word === 'unknown' ? '' : ', then impact'),
    )
    const { context, requests, commands, charges } = host()
    const render = (seed: number) => synth.generate(brief, { seed, inputs: [] }, context)
    const { files, provenance } = await render(100)
    expect(provenance).toEqual({
      provider: 'local',
      model: word === 'unknown' ? 'click' : word,
      sourceUrl: null,
      license: 'proprietary',
      prompt: brief.prompt,
      seed: 100,
      costUsd: 0,
    })
    const bytes = Buffer.from(files[0]!.bytes)
    expect(bytes.toString('ascii', 0, 4)).toBe('RIFF')
    expect(bytes.toString('ascii', 8, 12)).toBe('WAVE')
    expect(bytes.readUInt16LE(20)).toBe(1)
    expect(bytes.readUInt16LE(22)).toBe(1)
    expect(bytes.readUInt16LE(34)).toBe(16)
    expect(bytes.readUInt32LE(40)).toBe(44100 / 2)
    expect(bytes.equals((await render(100)).files[0]!.bytes)).toBe(true)
    expect(bytes.equals((await render(101)).files[0]!.bytes)).toBe(false)
    expect([...requests, ...commands, ...charges]).toEqual([])
  },
)

test('AA-11 synth prepares an interface WAV without a browser', async () => {
  using project = game()
  await project.brief('interface', 'Soft click')
  const result = await project.run(
    'generate',
    'oak',
    '--adapter',
    'synth',
    '--seed',
    '123',
    '--skip-stock',
    '--clearance',
    'Approved for commercial use {date}.',
  )
  expect(result.code, result.said).toBe(0)
  const manifest = JSON.parse(project.read('public/sounds/oak/manifest.json'))
  expect(manifest).toMatchObject({ class: 'interface', channels: 1, sampleRate: 44100 })
  expect(manifest.browserVersion).toBeUndefined()
  expect(readFileSync(project.path('public/sounds/oak/sound.wav')).length).toBeGreaterThan(44)
  expect(JSON.parse(project.read('intake/.acquire/oak.interface.json')).status).toBe('prepared')
  expect(project.requests).toHaveLength(0)
  expect(project.commands).toHaveLength(0)
}, 30000)

test('ElevenLabs reads only the subject in the requested language and voice', async () => {
  const { brief, settings } = elevenlabsFixture
  const { context, requests } = host(settings)
  await elevenlabs.generate(brief, options, context)
  const request = requests[0]!
  expect(request.url).toBe('https://api.elevenlabs.io/v1/text-to-speech/voice-42')
  expect(request.headers.get('xi-api-key')).toBe(token)
  expect(await request.json()).toEqual({ text: 'Stay here.', language_code: 'en', model_id: 'eleven_v3', seed: 123 })
})

test.each([
  ['English', 'eleven_v3'],
  ['en-US', 'eleven_v3'],
  ['en', 'eleven_multilingual_v2'],
  ['en', 'multilingual_v2'],
] as const)('ElevenLabs omits unsupported language %s for %s', async (language, model) => {
  const { brief, settings } = elevenlabsFixture
  const { context, requests } = host(settings)
  await elevenlabs.generate({ ...brief, request: { ...brief.request, language } }, { ...options, model }, context)
  expect(await requests[0]!.json()).toEqual({ text: brief.subject, model_id: model, seed: 123 })
})

test.each([{}, { voices: { angry: 'voice-2' } }])('ElevenLabs refuses a missing voice mapping %#', async (config) => {
  const { brief } = elevenlabsFixture
  const run = host(config)
  await expect(elevenlabs.generate(brief, options, run.context)).rejects.toThrow('adapters.elevenlabs.voices.calm')
  expect([...run.requests, ...run.charges]).toEqual([])
})

test('ElevenLabs charges the confirmed estimate once across 429 and 503 retries', async () => {
  const { brief, settings } = elevenlabsFixture
  const { context, requests } = host(settings)
  const spending = meter(0.0008)
  context.charge = spending.charge
  context.wait = async () => {}
  context.http = async (request) => {
    requests.push(request)
    if (requests.length === 1) throw Error('ElevenLabs answered 429. Busy.')
    if (requests.length === 2) throw Error('ElevenLabs answered 503. Busy.')
    return new Response(sample)
  }
  const { provenance } = await elevenlabs.generate(brief, options, context)
  expect(requests).toHaveLength(3)
  expect(spending.spent()).toBe(0.0008)
  expect(provenance.costUsd).toBe(spending.spent())
})

test('ElevenLabs stops before retrying an aborted submission', async () => {
  const { brief, settings } = elevenlabsFixture
  const { context, controller, requests, charges } = host(settings)
  context.http = async (request) => {
    requests.push(request)
    throw Error('ElevenLabs answered 503. Busy.')
  }
  context.wait = async () => controller.abort()
  await expect(elevenlabs.generate(brief, options, context)).rejects.toThrow(/abort/i)
  expect(requests).toHaveLength(1)
  expect(charges).toEqual([0.0008])
})

test('ElevenLabs sends duration and looping instructions for sound and music', async () => {
  const { context, requests, charges } = host()
  const sound = audioBrief('ambience', 'wind')
  const music = audioBrief('music', 'drums')
  await elevenlabs.generate(sound, options, context)
  await elevenlabs.generate(music, options, context)
  expect(requests.map(({ url }) => new URL(url).pathname)).toEqual(['/v1/sound-generation', '/v1/music'])
  expect(await requests[0]!.json()).toMatchObject({
    text: sound.prompt,
    duration_seconds: 5,
    loop: true,
    model_id: 'eleven_text_to_sound_v3',
  })
  expect(await requests[1]!.json()).toMatchObject({
    prompt: music.prompt + ' Make a seamless loop.',
    music_length_ms: 5000,
    model_id: 'music_v2',
  })
  expect(charges).toEqual([0.01, 0.0125])
})

test('Stable Audio refuses effects before charging and accepts ambience and music', async () => {
  const { context, requests, charges } = host()
  await expect(stableAudio.generate(audioBrief('interface', 'click'), options, context)).rejects.toThrow('ambience')
  expect([...requests, ...charges]).toEqual([])
  const ambience = audioBrief('ambience', 'rain')
  const music = audioBrief('music', 'drums')
  await stableAudio.generate(ambience, options, context)
  await stableAudio.generate({ ...music, request: { seconds: 9, loop: false } }, options, context)
  expect(requests[0]!.headers.get('authorization')).toBe('Bearer ' + token)
  const fields = await Promise.all(requests.map(async (request) => Object.fromEntries(await request.formData())))
  const common = { model: 'stable-audio-3', seed: '124', output_format: 'wav' }
  expect(fields[0]).toEqual({
    ...common,
    prompt: ambience.prompt + ' Make a seamless loop.',
    duration: '5',
  })
  expect(fields[1]).toEqual({ ...common, prompt: music.prompt, duration: '9' })
  expect(charges).toEqual([0.08, 0.08])
})

test.each([
  { seed: 0, seconds: 0.1, expectedSeed: '1', duration: '1' },
  { seed: 4294967295, seconds: 2.6, expectedSeed: '2', duration: '3' },
  { seed: 4294967293, seconds: 400, expectedSeed: '4294967294', duration: '380' },
])('Stable Audio sends deterministic seeds and whole seconds %#', async ({ seed, seconds, expectedSeed, duration }) => {
  const { context, requests } = host()
  const brief = { ...audioBrief('music', 'drums'), request: { seconds } }
  const { provenance } = await stableAudio.generate(brief, { ...options, seed }, context)
  expect(Object.fromEntries(await requests[0]!.formData())).toMatchObject({ seed: expectedSeed, duration })
  expect(provenance.seed).toBe(seed)
})

test('Stable Audio rejects a nonnumeric size before submitting', async () => {
  const { context, requests, charges } = host()
  const brief = { ...audioBrief('music', 'drums'), request: {}, size: { seconds: 'short' } }
  await expect(stableAudio.generate(brief, options, context)).rejects.toThrow('numeric duration')
  expect([...requests, ...charges]).toEqual([])
})

test('Stable Audio polls for twenty minutes before asking to resume', async () => {
  const { context, requests, charges } = host()
  const waits: number[] = []
  context.wait = async (milliseconds) => {
    waits.push(milliseconds)
  }
  context.http = async (request) => {
    requests.push(request)
    return new Response(null, { status: 202 })
  }
  const job = stableAudio.generate(audioBrief('music', 'drums'), { ...options, resume: 'job' }, context)
  await expect(job).rejects.toThrow('Run generate again to resume.')
  expect(waits).toEqual(Array(240).fill(5000))
  expect(requests).toHaveLength(240)
  expect(charges).toEqual([])
})

test('SoundFont renders the supplied MIDI with the configured program and bank', async () => {
  const { brief, options: midi, settings } = soundfontFixture
  const { context, commands, charges } = host(settings)
  const result = await soundfont.generate(brief, midi, context)
  expect(commands).toEqual([['fluidsynth', '-ni', '-F', 'render.wav', '-T', 'wav', 'piano.sf2', 'input.mid']])
  expect(result.files[0]!.bytes).toEqual(sample)
  expect(result.provenance).toEqual({
    provider: 'local',
    model: null,
    sourceUrl: null,
    license: 'proprietary',
    prompt: brief.prompt,
    seed: 123,
    costUsd: 0,
  })
  expect(charges).toEqual([])
})

test('SoundFont names each missing prerequisite without running a program', async () => {
  const { brief, settings } = soundfontFixture
  const cases = [
    [{}, 'adapters.soundfont.program'],
    [{ program: settings.program }, 'adapters.soundfont.soundFont'],
    [settings, '--input intake/music/bell.mid'],
  ] as const
  await Promise.all(
    cases.map(async ([config, missing]) => {
      const { context, commands } = host(config)
      await expect(soundfont.generate(brief, options, context)).rejects.toThrow(missing)
      expect(commands).toHaveLength(0)
    }),
  )
})

function localAudio(cwd: string, soundfontSettings: object, license = 'CC0-1.0') {
  const env = { XDG_CONFIG_HOME: cwd, PATH: cwd }
  const { outside } = fakeOutside({})
  const io = { cwd, env, outside, say() {} }
  const adapters = { synth: { license }, soundfont: { ...soundfontSettings, license } }
  mkdirSync(join(cwd, 'automata'), { recursive: true })
  writeFileSync(join(cwd, 'automata/adapters.json'), JSON.stringify({ format: 1, adapters }), { mode: 0o600 })
  const settings = loadAdapterSettings(cwd, env, builtinAdapters)
  const render = () =>
    soundfont.generate(
      soundfontFixture.brief,
      soundfontFixture.options,
      adapterContext(io, settings, soundfont, 'music', meter(0).charge, () => {}),
    )
  return { settings, io, render }
}

test('SoundFont readiness names each missing setting and checks the executable on PATH', () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'audio-'))
  const program = 'test-renderer'
  function status(config: object) {
    const { settings, io } = localAudio(root.path, config)
    return readiness(soundfont, settings, io)
  }
  expect(status({})).toBe('needs adapters.soundfont.program')
  expect(status({ program })).toBe('needs adapters.soundfont.soundFont')
  const config = { program, soundFont: 'bank.sf2' }
  writeFileSync(join(root.path, config.soundFont), 'bank')
  expect(status(config)).toBe('needs test-renderer')
  writeFileSync(join(root.path, program), '', { mode: 0o700 })
  expect(status(config)).toBe('ready')
})

test('local audio uses the user license and resolves the SoundFont from the project', async () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'audio-'))
  const { settings, io, render } = localAudio(root.path, soundfontFixture.settings)
  const bank = join(root.path, soundfontFixture.settings.soundFont)
  writeFileSync(bank, 'bank')
  io.outside.start = async (command, input, processOptions) => {
    expect(command.at(-2)).toBe(bank)
    return soundfontFixture.start(command, input, processOptions)
  }
  const context = adapterContext(io, settings, synth, 'sound', meter(0).charge, () => {})
  const click = await synth.generate(audioBrief('interface', 'click'), options, context)
  const music = await render()
  expect(music.files[0]!.bytes).toEqual(sample)
  for (const result of [click, music])
    expect(result.provenance).toMatchObject({ provider: 'local', license: 'CC0-1.0', costUsd: 0 })
})

test('local audio rejects invalid user licenses and project license overrides', () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'audio-'))
  expect(() => localAudio(root.path, {}, 'not-a-license')).toThrow('adapters.json')
  for (const fields of [{ license: 'MIT' }, { adapters: { synth: { license: 'MIT' } } }]) {
    writeFileSync(join(root.path, 'automata.adapters.json'), JSON.stringify({ format: 1, ...fields }))
    expect(() => localAudio(root.path, {})).toThrow('automata.adapters.json')
  }
})

test('SoundFont requires a regular bank file before starting the renderer', async () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'audio-'))
  const { io, render } = localAudio(root.path, soundfontFixture.settings)
  io.outside.start = async () => {
    throw Error('Unexpected renderer')
  }
  await expect(render()).rejects.toThrow('regular SoundFont file')
  mkdirSync(join(root.path, soundfontFixture.settings.soundFont))
  await expect(render()).rejects.toThrow('regular SoundFont file')
})

test.each(['missing', 'link', 'non-WAV'])(
  'FluidSynth rejects %s output without exposing temporary paths',
  async (kind) => {
    using root = mkdtempDisposableSync(join(tmpdir(), 'audio-'))
    const { io, render } = localAudio(root.path, soundfontFixture.settings)
    const bank = join(root.path, soundfontFixture.settings.soundFont)
    writeFileSync(bank, sample)
    io.outside.start = async (_, __, { cwd }) => {
      const file = join(cwd, 'render.wav')
      if (kind === 'link') {
        if (process.platform === 'win32') symlinkSync(join(root.path, 'automata'), file, 'junction')
        else symlinkSync(bank, file, 'file')
      }
      if (kind === 'non-WAV') writeFileSync(file, 'OggS')
      return { code: 0, output: '' }
    }
    const reason =
      kind === 'non-WAV' ? 'Expected WAV output from FluidSynth.' : 'Expected a regular WAV file of at most 512 MB.'
    expect(await render().catch(String)).toBe('Error: ' + reason)
  },
)
