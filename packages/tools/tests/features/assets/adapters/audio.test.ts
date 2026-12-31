import { expect, test } from 'bun:test'
import { mkdtempDisposableSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Json } from '@automataframework/core'
import type { AdapterContext } from '../../../../src/index.ts'
import { builtinAdapters } from '../../../../src/asset-acquire/builtin.ts'
import { meter } from '../../../../src/asset-adapters/spend.ts'
import { loadAdapterSettings } from '../../../../src/asset-adapters/settings.ts'
import { elevenlabs } from '../../../../src/asset-adapters/audio/elevenlabs.ts'
import { stableAudio } from '../../../../src/asset-adapters/audio/stable-audio.ts'
import { soundfont } from '../../../../src/asset-adapters/audio/soundfont.ts'
import { synth } from '../../../../src/asset-adapters/audio/synth.ts'
import { game, token } from '../../../lib/adapters.ts'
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
  expect(settings.orderFor('sound')).toEqual(['elevenlabs', 'stable-audio', 'synth'])
  expect(settings.orderFor('voice')).toEqual(['elevenlabs'])
  expect(settings.orderFor('music')).toEqual(['stable-audio', 'elevenlabs', 'soundfont'])
  expect(settings.orderFor('music', 'soundfont')).toEqual(['soundfont'])
  writeFileSync(
    join(root.path, 'automata.adapters.json'),
    JSON.stringify({ format: 1, prefer: { music: ['soundfont'] } }),
  )
  expect(loadAdapterSettings(root.path, {}, builtinAdapters).orderFor('music')).toEqual([
    'soundfont',
    'stable-audio',
    'elevenlabs',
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
  expect(await request.json()).toMatchObject({ text: 'Stay here.', language_code: 'en', seed: 123 })
})

test.each([{}, { voices: { angry: 'voice-2' } }])('ElevenLabs refuses a missing voice mapping %#', async (config) => {
  const { brief } = elevenlabsFixture
  const run = host(config)
  await expect(elevenlabs.generate(brief, options, run.context)).rejects.toThrow('adapters.elevenlabs.voices.calm')
  expect([...run.requests, ...run.charges]).toEqual([])
})

test.each(['abort', 'budget'])('ElevenLabs checks %s again before retrying a paid request', async (stop) => {
  const { brief, settings } = elevenlabsFixture
  const { context, controller, requests } = host(settings)
  const spending = meter(stop === 'abort' ? 1 : 0.0008)
  context.charge = spending.charge
  context.http = async (request) => {
    requests.push(request)
    throw Error('ElevenLabs answered 503. Busy.')
  }
  context.wait = async () => {
    if (stop === 'abort') controller.abort()
  }
  await expect(elevenlabs.generate(brief, options, context)).rejects.toThrow(
    stop === 'abort' ? /abort/i : /Stopped before spending/,
  )
  expect(requests).toHaveLength(1)
  expect(spending.spent()).toBe(0.0008)
})

test('ElevenLabs sends duration and looping instructions for sound and music', async () => {
  const { context, requests, charges } = host()
  const sound = audioBrief('ambience', 'wind')
  const music = audioBrief('music', 'drums')
  await elevenlabs.generate(sound, options, context)
  await elevenlabs.generate(music, options, context)
  expect(requests.map(({ url }) => new URL(url).pathname)).toEqual(['/v1/sound-generation', '/v1/music'])
  expect(await requests[0]!.json()).toMatchObject({ text: sound.prompt, duration_seconds: 5, loop: true })
  expect(await requests[1]!.json()).toMatchObject({
    prompt: music.prompt + ' Make a seamless loop.',
    music_length_ms: 5000,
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
  expect(fields[0]).toMatchObject({
    prompt: ambience.prompt + ' Make a seamless loop.',
    duration: '5',
    loop: 'true',
    seed: '123',
  })
  expect(fields[1]).toMatchObject({ prompt: music.prompt, duration: '9', loop: 'false', seed: '123' })
  expect(charges).toEqual([0.08, 0.08])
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
