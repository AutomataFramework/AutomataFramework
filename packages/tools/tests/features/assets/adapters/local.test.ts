import { expect, test } from 'bun:test'
import { existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import type { AssetAdapter } from '../../../../src/index.ts'
import { builtinAdapters } from '../../../../src/asset-acquire/builtin.ts'
import { context } from '../../../../src/asset-acquire/outside.ts'
import { blender } from '../../../../src/asset-adapters/local/blender.ts'
import { comfyui } from '../../../../src/asset-adapters/local/comfyui.ts'
import { localSpeech } from '../../../../src/asset-adapters/local/local-speech.ts'
import { loadAdapterSettings } from '../../../../src/asset-adapters/settings.ts'
import { game, image, token } from '../../../lib/adapters.ts'
import { asWritten } from '../../../lib/tools.ts'
import { blenderFixture } from './fixtures/blender.ts'
import { comfyuiFixture } from './fixtures/comfyui.ts'
import { speechFixture } from './fixtures/local-speech.ts'

type Project = ReturnType<typeof game>
function configure(project: Project, adapters: object) {
  project.io.env.XDG_CONFIG_HOME = project.cwd
  mkdirSync(project.path('automata'), { recursive: true })
  writeFileSync(project.path('automata/adapters.json'), JSON.stringify({ format: 1, adapters }), { mode: 0o600 })
}

function setup(project: Project, adapter: AssetAdapter, entry: object) {
  configure(project, { [adapter.name]: entry })
  const settings = loadAdapterSettings(project.cwd, project.io.env, [adapter])
  const io = { ...project.io, say() {} }
  return context(
    io,
    settings,
    adapter,
    adapter.capabilities[0]!,
    () => {},
    () => {},
  )
}

test('AA-13 unconfigured local adapters come last by default', () => {
  using project = game()
  const settings = loadAdapterSettings(project.cwd, project.io.env, builtinAdapters)
  expect(settings.orderFor('image')).toEqual(['openai-image', 'gemini-imagen', 'fal', 'replicate', 'comfyui'])
  expect(settings.orderFor('model3D')).toEqual(['polyhaven', 'meshy', 'tripo', 'rodin', 'fal', 'replicate', 'blender'])
  expect(settings.orderFor('voice')).toEqual(['elevenlabs', 'local-speech'])
  expect(settings.orderFor('pbr')).toEqual(['ambientcg', 'polyhaven', 'fal', 'comfyui'])
})

test('AA-13 configured local adapters precede routers and respect project preferences', () => {
  using project = game()
  configure(project, { comfyui: comfyuiFixture.settings(project.cwd) })
  const settings = () => loadAdapterSettings(project.cwd, project.io.env, builtinAdapters)
  expect(settings().orderFor('pbr')).toEqual(['ambientcg', 'polyhaven', 'comfyui', 'fal'])
  project.settings({ prefer: { pbr: ['fal'] } })
  expect(settings().orderFor('pbr')[0]).toBe('fal')
})

test('AA-13 a custom Replicate PBR model stays ahead of unconfigured ComfyUI', () => {
  using project = game()
  const maps = { replicate: 'custom/maps', capability: 'pbr', output: 'pbr', priceUsd: 0.12 }
  configure(project, { replicate: { model: 'maps', models: { maps } } })
  const settings = loadAdapterSettings(project.cwd, project.io.env, builtinAdapters)
  expect(settings.orderFor('pbr')).toEqual(['ambientcg', 'polyhaven', 'fal', 'replicate', 'comfyui'])
})

test('AA-13 PBR estimates use fal when ComfyUI is unconfigured', async () => {
  using project = game()
  project.configure('')
  project.io.env.FAL_KEY = token
  await project.brief('normal')
  writeFileSync(project.path('oak.png'), image)
  const result = await project.run('generate', 'oak', '--skip-stock', '--estimate', '--input', 'oak.png')
  expect(result.code, result.said).toBe(0)
  expect(JSON.parse(result.said).adapter).toBe('fal')
  expect(project.requests).toHaveLength(0)
})

test('AA-13 only the configured local server and port may receive workflow requests', async () => {
  using project = game()
  const baseUrl = 'http://render.test:8188'
  expect(() => setup(project, comfyui, { baseUrl })).toThrow('loopback')
  const host = setup(project, comfyui, { baseUrl, allowRemote: true })
  await expect(host.http(new Request('http://render.test:8189'))).rejects.toThrow('undeclared host')
  await expect(host.download(baseUrl)).rejects.toThrow('HTTPS')
  expect(project.requests).toHaveLength(0)
  project.network['render.test:8188/'] = () => new Response('ready')
  expect(await (await host.http(new Request(baseUrl))).text()).toBe('ready')
})

test.each(['program', 'script', 'license'])('AA-13 a project cannot set %s', async (field) => {
  using project = game()
  project.settings({ [field]: 'untrusted' })
  expect((await project.run('adapters')).said).toContain('automata.adapters.json')
})

test('AA-13 invalid user licenses stop local speech before the program starts', async () => {
  using project = game()
  await project.brief('voice')
  configure(project, { 'local-speech': { command: [process.execPath], license: 'not-valid' } })
  const message = 'Check the format and fields in adapters.json.'
  expect(() => loadAdapterSettings(project.cwd, project.io.env, [localSpeech])).toThrow(message)
  expect((await project.run('adapters')).said).toContain(message)
  const result = await project.run('generate', 'oak', '--adapter', 'local-speech', '--skip-stock')
  expect(result.code).not.toBe(0)
  expect(result.said).toContain(message)
  expect(project.commands).toHaveLength(0)
  expect(project.requests).toHaveLength(0)
})

test('AA-13 direct local speech calls validate the license before running', async () => {
  using project = game()
  const { settings, brief, options } = speechFixture
  const host = setup(project, localSpeech, settings)
  const setting = (name: string) => (name === 'license' ? 'not-valid' : host.setting(name))
  await expect(localSpeech.generate(brief, options, { ...host, setting })).rejects.toThrow()
  expect(project.commands).toHaveLength(0)
})

test('AA-13 asset adapters lists missing settings and programs on PATH', async () => {
  using project = game()
  const missing = await project.run('adapters')
  expect(missing.said).toContain('comfyui  image,pbr  local  free  needs baseUrl')
  expect(missing.said).toContain('blender  model3D  local  free  needs program')
  expect(missing.said).toContain('local-speech  voice  local  free  needs command')
  configure(project, { comfyui: { baseUrl: 'http://localhost' }, blender: { program: 'convert' } })
  const partial = await project.run('adapters')
  expect(partial.said).toContain('needs workflow')
  expect(partial.said).toContain('needs script')
  configure(project, {
    comfyui: comfyuiFixture.settings(project.cwd),
    blender: { program: 'convert', script: 'model.py' },
    'local-speech': { command: ['speak'] },
  })
  const unavailable = await project.run('adapters')
  expect(unavailable.said).toContain('needs convert')
  expect(unavailable.said).toContain('needs speak')
  project.io.env.PATH = project.cwd
  for (const name of ['convert', 'speak']) writeFileSync(project.path(name), '', { mode: 0o755 })
  const ready = await project.run('adapters')
  expect(ready.said).toContain('comfyui  image,pbr  local  free  ready')
  expect(ready.said).toContain('blender  model3D  local  free  ready')
  expect(ready.said).toContain('local-speech  voice  local  free  ready')
})

test('AA-13 ComfyUI fills a workflow and matches material maps before using unnamed nodes', async () => {
  using project = game()
  const { settings, routes, brief, options, read } = comfyuiFixture
  const host = setup(project, comfyui, { ...settings(project.cwd), license: 'CC0-1.0' })
  Object.assign(project.network, routes())
  const outputs = {
    z: { images: [{ filename: 'unused.png' }] },
    c: { images: [{ filename: 'oakORM.png' }] },
    a: { images: [{ filename: 'oak.NORMAL.png', subfolder: 'a & b' }, { filename: 'unused.png' }] },
    Height: { images: [{ filename: 'high.png' }] },
    b: { images: [{ filename: 'colour.png' }] },
  }
  let pending = true
  project.network[read] = () => {
    const response = pending ? {} : { job: { outputs } }
    pending = false
    return Response.json(response)
  }
  const prompt = 'Oak $& {seed}'
  const maps = ['albedo', 'orm', 'normal', 'height'].map((kind) => ({ class: kind, file: kind + '.png' }))
  const result = await comfyui.generate({ ...brief, capability: 'pbr', prompt, outputs: maps }, options, host)
  expect(await project.requests[0]!.json()).toMatchObject({
    prompt: { inputs: [prompt, { seed: 15, text: prompt + ' #15' }] },
  })
  expect(project.waits).toEqual([5_000, 5_000])
  const views = project.requests.slice(3).map((request) => new URL(request.url).searchParams)
  expect(views.map((query) => query.get('filename'))).toEqual([
    'colour.png',
    'oakORM.png',
    'oak.NORMAL.png',
    'high.png',
  ])
  expect(views[2]!.get('subfolder')).toBe('a & b')
  expect(result.files.map((file) => file.class)).toEqual(['albedo', 'orm', 'normal', 'height'])
  expect(result.provenance).toMatchObject({ provider: 'local', license: 'CC0-1.0', prompt, seed: 15, costUsd: 0 })
})

test.each([
  { job: { status: { status_str: 'error' } }, message: 'workflow failed' },
  { job: { outputs: {} }, message: 'too few' },
])('AA-13 ComfyUI stops on $message', async ({ job, message }) => {
  using project = game()
  const { settings, routes, brief, options, read } = comfyuiFixture
  const host = setup(project, comfyui, settings(project.cwd))
  Object.assign(project.network, routes())
  project.network[read] = () => Response.json({ job })
  await expect(comfyui.generate(brief, options, host)).rejects.toThrow(message)
  expect(project.requests).toHaveLength(2)
})

test('AA-13 ComfyUI refuses workflow links and arrays before submission', async () => {
  using project = game()
  const { settings, brief, options } = comfyuiFixture
  const entry = settings(project.cwd)
  writeFileSync(entry.workflow, '[]')
  const host = setup(project, comfyui, entry)
  await expect(comfyui.generate(brief, options, host)).rejects.toThrow('workflow object')
  const link = project.path('link.json')
  symlinkSync(entry.workflow, link)
  await expect(comfyui.generate(brief, options, setup(project, comfyui, { ...entry, workflow: link }))).rejects.toThrow(
    'regular',
  )
  expect(project.requests).toHaveLength(0)
})

test('AA-13 ComfyUI stops oversized image downloads before reading their body', async () => {
  using project = game()
  const { settings, routes, brief, options } = comfyuiFixture
  const host = setup(project, comfyui, settings(project.cwd))
  Object.assign(project.network, routes())
  project.network['127.0.0.1:8188/view'] = () => new Response('x', { headers: { 'content-length': '536870913' } })
  await expect(comfyui.generate(brief, options, host)).rejects.toThrow('512 MB')
})

test('AA-13 ComfyUI retries a busy submission and bounds pending history', async () => {
  using project = game()
  const { settings, brief, options, task, read } = comfyuiFixture
  const host = setup(project, comfyui, settings(project.cwd))
  let attempts = 0
  project.network[task.submit] = () =>
    ++attempts < 3 ? new Response('', { status: 503 }) : Response.json({ prompt_id: task.id })
  project.network[read] = () => Response.json({})
  await expect(comfyui.generate(brief, options, host)).rejects.toThrow('timed out')
  expect(attempts).toBe(3)
  expect(project.waits.slice(0, 2)).toEqual([500, 1000])
  expect(project.waits.filter((wait) => wait === 5_000)).toHaveLength(240)
})

test('AA-13 Blender converts an input model in a private working directory', async () => {
  using project = game()
  await project.brief('prop')
  const program = project.path('convert')
  writeFileSync(
    program,
    [
      '#!/bin/sh',
      'set -eu',
      '[ "$1" = --background ] && [ "$2" = --python ] && [ "$3" = convert.py ] && [ "$4" = -- ] || exit 2',
      '[ "$5" = "$PWD/input.obj" ] && [ "$6" = "$PWD/output.glb" ] && [ "$7" = 420 ] || exit 3',
      'printf glTF > "$6"',
      'cat "$5" >> "$6"',
    ].join('\n') + '\n',
    { mode: 0o755 },
  )
  configure(project, { blender: { program, script: 'convert.py' } })
  const args = ['asset', 'generate', 'oak', '--adapter', 'blender', '--skip-stock', '--remesh', '420']
  const env = { XDG_CONFIG_HOME: project.cwd, PATH: '/usr/bin:/bin' }
  expect((await asWritten(project.cwd, args, env)).said).toContain('--input')
  writeFileSync(project.path('source.obj'), 'o tree')
  const result = await asWritten(project.cwd, [...args, '--input', 'source.obj'], env)
  expect(result.code, result.said).toBe(0)
  expect(project.read('intake/models/oak.glb')).toBe('glTFo tree')
  expect(JSON.parse(project.read('SOURCE.provenance.json')).assets['oak.prop']).toMatchObject({
    provider: 'local',
    license: 'proprietary',
    prompt: null,
  })
  expect(readdirSync(project.path('intake/.acquire'))).toEqual(['oak.prop.json'])
})

test('AA-13 Blender sanitizes the input name and requires a positive triangle budget', async () => {
  using project = game()
  const { settings, brief, options } = blenderFixture
  const host = setup(project, blender, settings)
  const inputs = [{ path: '../bad.longextension', bytes: Buffer.from([0, 255]) }]
  await expect(blender.generate(brief, { ...options, remesh: 1.5 }, host)).rejects.toThrow('--remesh')
  await expect(
    host.run(['convert', '--background', '--python', 'x', '--', 'source', '../bad.glb', '9'], ''),
  ).rejects.toThrow('plain')
  expect(project.commands).toHaveLength(0)
  project.outside.start = async (args, input, { cwd }) => {
    expect(basename(args[5]!)).toBe('input.glb')
    expect(dirname(args[5]!)).toBe(cwd)
    expect(readFileSync(args[5]!)).toEqual(inputs[0]!.bytes)
    expect(args[7]).toBe('800')
    expect(input).toBe('')
    return blenderFixture.start(args)
  }
  await blender.generate(brief, { ...options, inputs }, host)
})

test('AA-13 local speech sends the exact words to a program and reads its WAV', async () => {
  using project = game()
  const words = 'Oak, $5 & rising!'
  await project.brief('voice', words)
  const script = project.path('speak.cjs')
  writeFileSync(
    script,
    [
      "const fs = require('node:fs')",
      "const output = process.argv[2].slice('--out='.length)",
      "fs.writeFileSync(output, 'RIFF1234WAVE' + fs.readFileSync(0, 'utf8'))",
      "fs.writeFileSync('z.wav', 'RIFF1234WAVEwrong')",
    ].join('\n'),
  )
  configure(project, { 'local-speech': { command: [process.execPath, script, '--out={outputFolder}/a.wav'] } })
  const args = ['asset', 'generate', 'oak', '--adapter', 'local-speech', '--skip-stock']
  const result = await asWritten(project.cwd, args, { XDG_CONFIG_HOME: project.cwd })
  expect(result.code, result.said).toBe(0)
  expect(project.read('intake/sounds/oak.wav')).toBe('RIFF1234WAVE' + words)
  expect(JSON.parse(project.read('SOURCE.provenance.json')).assets['oak.voice']).toMatchObject({
    provider: 'local',
    license: 'proprietary',
    prompt: words,
  })
  expect(readdirSync(project.path('intake/.acquire'))).toEqual(['oak.voice.json'])
})

test('AA-13 concurrent speech commands discover WAVs in separate working directories', async () => {
  using project = game()
  const host = setup(project, localSpeech, { command: ['speak'] })
  const folders = new Set<string>()
  project.outside.start = async (command, input, { cwd }) => {
    expect(command).toEqual(['speak'])
    folders.add(cwd)
    writeFileSync(join(cwd, 'voice.wav'), 'RIFF1234WAVE' + input)
    return { code: 0, output: 'ignored' }
  }
  const results = await Promise.all(
    ['one', 'two'].map((subject) =>
      localSpeech.generate({ ...speechFixture.brief, subject }, speechFixture.options, host),
    ),
  )
  expect(results.map((result) => Buffer.from(result.files[0]!.bytes).toString())).toEqual([
    'RIFF1234WAVEone',
    'RIFF1234WAVEtwo',
  ])
  expect(folders.size).toBe(2)
  for (const folder of folders) expect(existsSync(folder)).toBe(false)
})

for (const [adapter, fixture] of [
  [blender, blenderFixture],
  [localSpeech, speechFixture],
] as const) {
  test.each(['link', 'wrong format', 'oversize', 'missing', 'failure'])(
    'AA-13 ' + adapter.name + ' rejects %s and cleans up',
    async (kind) => {
      using project = game()
      const host = setup(project, adapter, fixture.settings)
      project.outside.start = async (_, __, { cwd }) => {
        const file = join(cwd, adapter === blender ? 'output.glb' : 'voice.wav')
        if (kind === 'failure') return { code: 7, output: 'x'.repeat(250) }
        if (kind === 'link') symlinkSync(project.path('package.json'), file)
        if (kind === 'wrong format') writeFileSync(file, 'OggS')
        if (kind === 'oversize') {
          writeFileSync(file, '')
          truncateSync(file, 512 * 1024 * 1024 + 1)
        }
        return { code: 0, output: '' }
      }
      const result = adapter.generate(fixture.brief, fixture.options, host)
      if (kind === 'failure')
        expect(await result.catch(String)).toBe('Error: ' + adapter.label + ' stopped with code 7. ' + 'x'.repeat(200))
      else await expect(result).rejects.toThrow(/regular|links|format|WAV/)
      expect(readdirSync(project.path('intake/.acquire'))).toEqual([])
    },
  )
}
