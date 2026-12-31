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
import { defineAssetAdapter, defineTools, provenanceSchema } from '../../../../src/index.ts'
import { configuration } from '../../../../src/extensions/configuration.ts'
import { readBrief } from '../../../../src/asset-adapters/brief.ts'
import { readLedger, writeLedger } from '../../../../src/asset-adapters/ledger.ts'
import { loadAdapterSettings } from '../../../../src/asset-adapters/settings.ts'
import { asWritten } from '../../../lib/tools.ts'

const adapter = defineAssetAdapter({
  id: 'paint',
  label: 'Paint',
  capabilities: ['image'],
  authMode: 'key',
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
  expect(combined.prompt).toStartWith('dry wood')
  expect(combined.prompt).toContain('linear unit normals')
  expect(combined.prompt).toEndWith('warm palette')
  expect(readBrief(root, 'oak.normal').outputs).toHaveLength(1)
  await write('prop')
  expect(() => readBrief(root, 'oak')).toThrow('Name one brief, such as oak.albedo.')
  expect(readBrief(root, 'oak.prop').capability).toBe('model3D')
  await write('reference')
  expect(readBrief(root, 'oak.reference').outputs[0]?.prepare.class).toBe('albedo')
  expect(() => readBrief(root, '../oak')).toThrow('Write the brief first')
  const file = join(root, 'intake/briefs/oak.normal.json')
  const data = JSON.parse(readFileSync(file, 'utf8'))
  for (const key of ['request', 'prepare']) {
    writeFileSync(file, JSON.stringify({ ...data, [key]: undefined }))
    expect(() => readBrief(root, 'oak.normal')).toThrow('Run automata asset brief again for oak.')
  }
}, 30000)

const source = { adapter: 'paint', licence: 'CC-BY-4.0', costUsd: 0, sourceUrl: 'https://example.org/one' }

test('provenance accepts SPDX identifiers or proprietary terms and rejects private URLs and invalid prices', () => {
  for (const licence of ['CC0-1.0', 'MIT', 'Apache-2.0', 'proprietary'])
    expect(provenanceSchema.parse({ ...source, licence }).licence).toBe(licence)
  for (const sourceUrl of [
    'http://example.org',
    'https://key@example.org',
    'https://example.org/?secret',
    'https://example.org?',
  ])
    expect(provenanceSchema.safeParse({ ...source, sourceUrl }).success).toBe(false)
  for (const fields of [
    { licence: 'made-up' },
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
  const { redact } = loadAdapterSettings(root, { TOKEN: secret }, [adapter])
  expect(await readLedger(root)).toEqual({})
  await writeLedger(root, { zebra: source }, redact)
  await writeLedger(root, { zebra: source, apple: source }, redact)
  const before = readFileSync(file, 'utf8')
  expect(Object.keys(await readLedger(root))).toEqual(['apple', 'zebra'])
  expect(existsSync(join(root, 'public'))).toBe(false)
  await expect(writeLedger(root, { apple: { ...source, author: secret } }, redact)).rejects.toThrow('Remove secrets')
  await expect(writeLedger(root, { [secret]: source }, redact)).rejects.toThrow('Remove secrets')
  await expect(writeLedger(root, { apple: { ...source, costUsd: -1 } }, redact)).rejects.toThrow()
  expect(readFileSync(file, 'utf8')).toBe(before)
  expect(readdirSync(root)).toEqual(['SOURCE.provenance.json'])
  writeFileSync(file, '{"bad":true}')
  await expect(readLedger(root)).rejects.toThrow('Check the source records')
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
