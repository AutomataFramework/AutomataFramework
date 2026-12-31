import { expect, test } from 'bun:test'
import { existsSync, mkdtempDisposableSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AssetAdapter, AssetBrief, AssetResult, GenerateOptions } from '../../../../src/index.ts'
import { provenanceSchema } from '../../../../src/asset-adapters/contract/contract.ts'
import { loadAdapterSettings } from '../../../../src/asset-adapters/settings.ts'
import { meter } from '../../../../src/asset-adapters/spend.ts'
import { builtinAdapters } from '../../../../src/asset-acquire/builtin.ts'
import { context, extension } from '../../../../src/asset-acquire/outside.ts'
import { assetCommands } from '../../../../src/asset-acquire/command.ts'
import { runCommand } from '../../../../src/commands/builtins.ts'
import { fakeOutside, game, image, library, raw, routes, state, studio, token } from '../../../lib/adapters.ts'

const brief: AssetBrief = {
  id: 'oak',
  capability: 'pbr',
  subject: 'dry oak',
  prompt: 'dry oak.',
  outputs: [{ file: raw, class: 'albedo' }],
  must: [],
  mustNot: [],
  size: {},
  budget: {},
  request: {},
}
const options: GenerateOptions = { inputs: [], seed: 15 }
const fixtures = new Map([
  [library.name, { brief, options: { ...options, pick: 'library:oak' }, routes, charges: [], tasks: [], waits: [] }],
  [studio.name, { brief, options, routes, charges: [0.25], tasks: ['task-4'], waits: [500] }],
])
function setup(cwd: string, adapter: AssetAdapter, network = routes()) {
  const fake = fakeOutside(network)
  const tasks: string[] = [],
    lines: string[] = []
  const env = { PATH: 'programs', HOME: cwd, STUDIO_KEY: token, PRIVATE: 'never pass' }
  const settings = loadAdapterSettings(cwd, env, [studio, library, ...builtinAdapters])
  const io = { cwd, env, outside: fake.outside, say: (line: string) => lines.push(line) }
  const host = context(io, settings, adapter, brief.capability, meter(0.25).charge, (task) => tasks.push(task))
  return { ...fake, tasks, lines, host }
}
for (const adapter of [library, studio, ...builtinAdapters]) {
  test('C1?C6 ' + adapter.name + ' declares its access, cost and outputs and runs on fixture data', async () => {
    const fixture = fixtures.get(adapter.name)
    if (!fixture) throw Error('Add a contract fixture for ' + adapter.name)
    using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
    const run = setup(root.path, adapter, fixture.routes())
    expect(adapter.name).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    expect(adapter.capabilities).toContain(fixture.brief.capability)
    const cost = adapter.estimateCost?.(fixture.brief, fixture.options, run.host) ?? 0
    expect(run.requests).toHaveLength(0)
    const result = await run.observe(adapter).generate(fixture.brief, fixture.options, run.host)
    expect(run.charges).toEqual(fixture.charges)
    expect(run.tasks).toEqual(fixture.tasks)
    expect(run.waits).toEqual(fixture.waits)
    expect(result.files.map((file) => file.class)).toEqual(fixture.brief.outputs.map((output) => output.class))
    expect(result.files[0]?.bytes).toEqual(Buffer.from(image))
    expect(provenanceSchema.parse(result.provenance).costUsd).toBe(cost)
    expect(JSON.stringify(result.provenance)).not.toContain(token)
    for (const request of run.requests) {
      expect(request.redirect).toBe('manual')
      expect(request.headers.get('user-agent')).toBe('automata-tools')
      if (new URL(request.url).hostname === 'files.test') expect(request.headers.has('authorization')).toBe(false)
    }
  })
}
test('C7 request boundaries refuse undeclared hosts and preserve only bounded redacted errors', async () => {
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
test('C8 downloads refuse credentials, insecure links, oversize and wrong bytes', async () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
  const { host, requests } = setup(root.path, studio, {
    'files.test/large': () => new Response('x', { headers: { 'Content-Length': '536870913' } }),
    'files.test/wrong': () => new Response('OggS'),
  })
  await expect(host.download('http://files.test/oak')).rejects.toThrow('HTTPS')
  await expect(host.download('https://user@files.test/oak')).rejects.toThrow('credentials')
  expect(requests).toHaveLength(0)
  await expect(host.download('https://files.test/large')).rejects.toThrow('512 MB')
  await expect(host.download('https://files.test/wrong')).rejects.toThrow('format')
  await expect(host.download('https://absent.test')).rejects.toThrow('Unexpected request to absent.test')
  expect(extension('model3D', Buffer.from('glTF'))).toBe('glb')
  expect(extension('voice', Buffer.from('ID3'))).toBe('mp3')
  expect(extension('sound', Buffer.from('OggS'))).toBe('ogg')
  expect(extension('sound', Buffer.from('RIFF1234WAVE'))).toBe('wav')
  expect(extension('image', Buffer.from('RIFF1234WEBP'))).toBe('png')
})
test('C9 only declared keys reach adapters and their programs', async () => {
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
test('C10 charges stop before the next billable request', async () => {
  using root = mkdtempDisposableSync(join(tmpdir(), 'contract-'))
  const { host, requests } = setup(root.path, studio)
  host.charge(0.01)
  await expect(studio.generate(brief, options, host)).rejects.toThrow('Stopped before spending')
  expect(requests).toHaveLength(0)
})
async function generate(project: ReturnType<typeof game>, implementation: AssetAdapter['generate']) {
  const lines: string[] = []
  const command = assetCommands([{ ...studio, generate: implementation }]).find(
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
test.each(invalid)('C11 invalid delivery %# never reaches disk', async (result) => {
  using project = game()
  await project.brief()
  await generate(project, async () => result)
  for (const path of [raw, state, 'SOURCE.provenance.json']) expect(existsSync(project.path(path))).toBe(false)
})
test('C12 messages are redacted and secret-bearing task and provenance records are refused', async () => {
  using project = game()
  await project.brief()
  const lines = await generate(project, async (_, __, host) => {
    host.say(token)
    host.checkpoint(token)
    throw Error(token)
  })
  expect(lines).toEqual(['[secret]'])
  expect(existsSync(project.path(state))).toBe(false)
  await generate(project, async () => ({ files: [file], provenance: { ...provenance, prompt: token } }))
  expect(existsSync(project.path(state))).toBe(false)
  expect(existsSync(project.path('SOURCE.provenance.json'))).toBe(false)
})
