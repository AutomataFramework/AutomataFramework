import { expect, test } from 'bun:test'
import { chmodSync, mkdirSync, mkdtempDisposableSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkProjectAdapterSettings, loadAdapterSettings } from '../../../../src/asset-adapters/settings.ts'
import { defineAssetAdapter } from '../../../../src/index.ts'
import { asWritten, templateGame } from '../../../lib/tools.ts'

const adapter = defineAssetAdapter({
  id: 'studio',
  label: 'Studio',
  authMode: 'local',
  capabilities: ['image'],
  secrets: ['ART_KEY', 'SHORT'],
})
const load = (root: string, env: Record<string, string> = {}) => loadAdapterSettings(root, env, [adapter])
function settings(folder: string, options: object) {
  const path = join(folder, 'automata', 'adapters.json')
  mkdirSync(join(folder, 'automata'), { recursive: true })
  writeFileSync(path, JSON.stringify({ format: 1, ...options }), { mode: 0o600 })
  return path
}

test('T-2 the environment wins over ignored local secrets and user settings, retaining only declared names', () => {
  using game = mkdtempDisposableSync(join(tmpdir(), 'settings-'))
  const root = game.path
  settings(root, { secrets: { ART_KEY: 'global-value', SHORT: 'small' }, budgetUsd: 2, models: { studio: 'first' } })
  const env = { XDG_CONFIG_HOME: root, HOME: root }
  expect(load(root, env).secrets.ART_KEY).toBe('global-value')
  writeFileSync(join(root, '.env.local'), 'ART_KEY="local-value"\nUNUSED=other-value')
  writeFileSync(
    join(root, 'automata.adapters.json'),
    JSON.stringify({ format: 1, models: { studio: 'second' }, budgetUsd: 3 }),
  )
  for (const pattern of ['.env.local', '.env.*', '.env*']) {
    writeFileSync(join(root, '.gitignore'), pattern + '\n')
    expect(load(root, env).secrets.ART_KEY).toBe('local-value')
  }
  const current = load(root, { ...env, ART_KEY: 'local-value-longer', EXTRA: 'private-value' })
  expect(current.secrets).toEqual({ ART_KEY: 'local-value-longer', SHORT: 'small' })
  expect(current.redact('global-value local-value local-value-longer local-value small other-value')).toBe(
    '[secret] [secret] [secret] [secret] small other-value',
  )
  expect(current.models.studio).toBe('second')
  expect(current.budgetUsd).toBe(2)
  writeFileSync(join(root, 'automata.adapters.json'), '{"format":1,"budgetUsd":0}')
  expect(load(root, env).budgetUsd).toBe(0)
})

test('T-3 refuse unignored local secrets, unsafe global permissions and unknown user fields', () => {
  using game = mkdtempDisposableSync(join(tmpdir(), 'settings-'))
  const root = game.path
  const path = settings(join(root, '.config'), { budgetUsd: 1 })
  expect(load(root, { USERPROFILE: root }).budgetUsd).toBe(1)
  expect(load(root, { HOME: root }).budgetUsd).toBe(1)
  if (process.platform !== 'win32') {
    chmodSync(path, 0o640)
    expect(() => load(root, { HOME: root })).toThrow('Run chmod 600 on adapters.json.')
    chmodSync(path, 0o600)
  }
  settings(join(root, '.config'), { extra: 'unknown' })
  expect(() => load(root, { HOME: root })).toThrow('Check the format and fields in adapters.json.')
  writeFileSync(join(root, '.env.local'), 'ART_KEY=private-value')
  expect(() => load(root)).toThrow('Add .env.local to .gitignore.')
  for (const exception of ['!.env.local', '!.env.l*', '!**/.env.local', '!*']) {
    writeFileSync(join(root, '.gitignore'), '.env*\n' + exception + '\n')
    expect(() => load(root)).toThrow('Add .env.local to .gitignore.')
  }
})

test('T-4 automata check rejects private settings without echoing values', async () => {
  const root = templateGame()
  try {
    const file = join(root, 'automata.adapters.json')
    expect(checkProjectAdapterSettings(root)).toEqual([])
    writeFileSync(
      file,
      JSON.stringify({
        format: 1,
        prefer: { image: 'studio' },
        off: ['legacy'],
        models: { studio: 'second' },
        promptSuffix: { image: 'soft light' },
        budgetUsd: 0.25,
      }),
    )
    expect(checkProjectAdapterSettings(root)).toEqual([])
    for (const key of [
      'secret',
      'secrets',
      'command',
      'server',
      'baseUrl',
      'workflow',
      'clearance',
      'perCallUsd',
      'allowRemote',
    ]) {
      writeFileSync(file, JSON.stringify({ format: 1, [key]: 'private-value' }))
      expect(checkProjectAdapterSettings(root)).toHaveLength(1)
      expect(() => load(root)).toThrow('Check the format and fields in automata.adapters.json.')
    }
    const result = await asWritten(root, ['check'])
    expect(result.code).toBe(1)
    expect(result.said).toContain('automata.adapters.json')
    expect(result.said).not.toContain('private-value')
    for (const invalid of [
      '{',
      '{}',
      '{"format":2}',
      '{"format":1,"budgetUsd":-1}',
      '{"format":1,"prefer":{"other":"x"}}',
    ]) {
      writeFileSync(file, invalid)
      expect(checkProjectAdapterSettings(root)).toHaveLength(1)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}, 30000)

test('a local adapter needs explicit user permission to connect beyond loopback', () => {
  using game = mkdtempDisposableSync(join(tmpdir(), 'settings-'))
  const root = game.path
  const env = { XDG_CONFIG_HOME: root }
  function connection(baseUrl: string, allowRemote = false) {
    settings(root, { adapters: { studio: { baseUrl, allowRemote } } })
    return load(root, env).adapters.studio?.baseUrl
  }
  for (const host of ['localhost', '127.0.0.1', '[::1]']) {
    const address = 'http://' + host + ':8080'
    expect(connection(address)).toBe(address)
  }
  for (const host of ['localhost.example.org', '127.0.0.1.example.org', '192.168.1.1', 'localhost@example.org'])
    expect(() => connection('https://' + host)).toThrow()
  expect(connection('https://example.org', true)).toBe('https://example.org')
})
