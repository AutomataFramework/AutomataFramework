import { expect, test } from 'bun:test'
import {
  existsSync,
  mkdirSync,
  mkdtempDisposableSync,
  readFileSync,
  readdirSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineAssetAdapter, defineTools, type Provenance } from '../../../../src/index.ts'
import { configuration } from '../../../../src/extensions/configuration.ts'
import { provenanceSchema } from '../../../../src/asset-adapters/contract/contract.ts'
import { readBrief } from '../../../../src/asset-adapters/brief.ts'
import { readLedger, writeLedger } from '../../../../src/asset-adapters/ledger.ts'
import { loadAdapterSettings } from '../../../../src/asset-adapters/settings.ts'
import { asWritten } from '../../../lib/tools.ts'

const adapter = defineAssetAdapter({
  name: 'paint',
  hosts: [],
  source: 'generated',
  async generate() {
    throw Error('Unexpected generation')
  },
  label: 'Paint',
  capabilities: ['image'],
  authMode: 'api-key',
  secrets: ['TOKEN'],
})

test('AA-2 read one written brief or combine only the requested material maps', async () => {
  using game = mkdtempDisposableSync(join(tmpdir(), 'briefs-'))
  const root = game.path
  const modules = join(root, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  symlinkSync(join(import.meta.dirname, '../../../../../world-builder'), join(modules, 'world-builder'), 'junction')
  async function write(kind: string, ...flags: string[]) {
    const result = await asWritten(root, ['asset', 'brief', kind, 'oak', '--subject', 'dry wood', ...flags])
    expect(result.code, result.said).toBe(0)
  }
  expect(() => readBrief(root, 'oak')).toThrow('Write the brief first with automata asset brief.')
  await write('normal', '--tiling')
  expect(readBrief(root, 'oak')).toEqual(readBrief(root, 'oak.normal'))
  await write('albedo', '--tiling')
  const combined = readBrief(root, 'oak', { pbr: 'warm palette', image: 'ink' })
  expect(combined.request).toEqual({ tiling: true })
  expect(combined.outputs.map((entry) => entry.class)).toEqual(['albedo', 'normal'])
  expect(combined.must).toContain('sRGB RGB without alpha or baked light')
  expect(combined.mustNot).toEqual(['perspective', 'directional light'])
  expect(combined.size).toEqual({ width: 1024, height: 1024, pixelsPerMetre: 256 })
  expect(combined.budget).toEqual({ side: 2048 })
  expect(combined.prompt).toBe(
    'dry wood. ' + combined.must.join('; ') + '. Avoid: perspective; directional light. warm palette',
  )
  expect(combined.prompt).toContain('linear unit normals')
  expect(combined.prompt).toEndWith('warm palette')
  expect(readBrief(root, 'oak.normal').outputs).toHaveLength(1)
  await write('prop')
  expect(() => readBrief(root, 'oak')).toThrow('Name one brief, such as oak.albedo.')
  expect(readBrief(root, 'oak.prop').capability).toBe('model3D')
  await write('reference')
  const reference = readBrief(root, 'oak.reference')
  expect(reference.preparation[0]?.prepare.class).toBe('albedo')
  expect(reference.preparation[0]?.commands[0]).toStartWith('automata asset prepare ')
  await write('cubemap')
  const sky = readBrief(root, 'oak.cubemap')
  expect(sky.capability).toBe('hdri')
  expect(sky.outputs).toEqual([{ class: 'cubemap', file: 'intake/textures/oak.cubemap.png' }])
  expect(sky.prompt).toBe(
    'dry wood. sRGB equirectangular panorama, twice as wide as tall; power-of-two sides; no tiling required; flat, straight-on view. Avoid: perspective; directional light.',
  )
  await write('voice', '--language', 'English', '--manner', 'calm', '--seconds', '2')
  expect(readBrief(root, 'oak.voice').request).toEqual({ language: 'English', manner: 'calm', seconds: 2 })
  expect(() => readBrief(root, '../oak')).toThrow('Write the brief first')
  const file = join(root, 'intake/briefs/oak.normal.json')
  const data = JSON.parse(readFileSync(file, 'utf8'))
  for (const invalid of [
    { request: undefined },
    { prepare: undefined },
    { request: { tiling: 'yes' } },
    { budget: { side: 'large' } },
    { deliver: { ...data.deliver, file: 'public/oak.png' } },
  ]) {
    writeFileSync(file, JSON.stringify({ ...data, ...invalid }))
    expect(() => readBrief(root, 'oak.normal')).toThrow('Run automata asset brief again for oak.')
  }
}, 30000)

const source: Provenance = {
  provider: 'Paint',
  model: null,
  license: 'CC-BY-4.0',
  costUsd: 0,
  prompt: null,
  seed: null,
  sourceUrl: 'https://example.org/one',
}

test('provenance accepts SPDX identifiers or proprietary terms and rejects private URLs and invalid prices', () => {
  for (const license of ['CC0-1.0', 'MIT', 'Apache-2.0', ['GPL', '2.0-only'].join('-'), 'proprietary'])
    expect(provenanceSchema.parse({ ...source, license, sourceUrl: null }).license).toBe(license)
  for (const sourceUrl of [
    'http://example.org',
    'https://key@example.org',
    'https://example.org/?secret',
    'https://example.org?',
  ])
    expect(provenanceSchema.safeParse({ ...source, sourceUrl }).success).toBe(false)
  for (const fields of [
    { license: 'made-up' },
    { adapter: 'paint' },
    { prompt: undefined },
    { model: undefined },
    { sourceUrl: undefined },
    { seed: undefined },
    { key: 'hidden' },
    { costUsd: -1 },
    { costUsd: Infinity },
    { costUsd: NaN },
  ])
    expect(provenanceSchema.safeParse({ ...source, ...fields }).success).toBe(false)
})

test('the root ledger replaces complete records in order and refuses secrets before writing', async () => {
  using game = mkdtempDisposableSync(join(tmpdir(), 'ledger-'))
  const root = game.path
  const file = join(root, 'SOURCE.provenance.json')
  const secret = 'private"value'
  const hash = 'a'.repeat(64)
  const { redact } = loadAdapterSettings(root, { TOKEN: secret }, [adapter])
  const record = { ...source, adapter: 'paint', at: '2026-12-30', rawSha256: [hash] }
  const empty = await readLedger(root)
  expect(empty).toEqual({ format: 1, assets: {} })
  await writeLedger(root, { ...empty, assets: { 'zebra.sign': record } }, redact)
  const ledger = await readLedger(root)
  ledger.assets['apple.decal'] = { ...record, model: 'brush', prompt: 'red', seed: 1234, costUsd: 0.4, sourceUrl: null }
  await writeLedger(root, ledger, redact)
  const before = readFileSync(file, 'utf8')
  expect(JSON.parse(before)).toEqual(ledger)
  expect(await readLedger(root)).toEqual(ledger)
  expect(Object.keys(JSON.parse(before).assets)).toEqual(['apple.decal', 'zebra.sign'])
  const keys = Object.keys(JSON.parse(before).assets['zebra.sign'])
  expect(keys).toEqual(keys.toSorted())
  expect(existsSync(join(root, 'public'))).toBe(false)
  const changed = (fields: Partial<typeof record>) => ({
    ...empty,
    assets: { 'apple.decal': { ...record, ...fields } },
  })
  await expect(writeLedger(root, changed({ prompt: secret }), redact)).rejects.toThrow('Remove secrets')
  await Promise.all(
    ['apple.decal', hash, '"format": 1'].map(async (token) => {
      const settings = loadAdapterSettings(root, { TOKEN: token }, [adapter])
      await expect(writeLedger(root, ledger, settings.redact)).rejects.toThrow('Remove secrets')
    }),
  )
  await expect(writeLedger(root, changed({ costUsd: -1 }), redact)).rejects.toThrow()
  await expect(writeLedger(root, changed({ at: '2026-02-30' }), redact)).rejects.toThrow()
  await expect(writeLedger(root, changed({ rawSha256: ['bad'] }), redact)).rejects.toThrow()
  await expect(writeLedger(root, { ...empty, assets: { apple: record } }, redact)).rejects.toThrow()
  expect(readFileSync(file, 'utf8')).toBe(before)
  expect(readdirSync(root)).toEqual(['SOURCE.provenance.json'])
  const invalidRecords = [
    ledger.assets,
    { ...ledger, format: 2 },
    { ...ledger, extra: true },
    { ...empty, assets: { 'apple.decal': { ...record, taskId: 'hidden' } } },
  ]
  await Promise.all(
    invalidRecords.map(async (invalid) => {
      using broken = mkdtempDisposableSync(join(tmpdir(), 'ledger-'))
      writeFileSync(join(broken.path, 'SOURCE.provenance.json'), JSON.stringify(invalid))
      await expect(readLedger(broken.path)).rejects.toThrow('Check the source records')
    }),
  )
})

test('tool modules register adapters and reject duplicate claims across installed and project modules', async () => {
  using game = mkdtempDisposableSync(join(tmpdir(), 'modules-'))
  const { modules } = defineTools({ modules: [{ name: 'installed', adapters: [adapter] }] })
  expect((await configuration(game.path, modules)).adapters).toEqual([adapter])
  const project = { modules: [{ name: 'game', adapters: [adapter] }] }
  writeFileSync(join(game.path, 'automata.config.ts'), 'export default ' + JSON.stringify(project))
  await expect(configuration(game.path, modules)).rejects.toThrow(
    'Asset adapter paint is declared by both installed and game.',
  )
})
