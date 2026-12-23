import { afterAll, describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { changeMade, filesWithKeys, overCeiling, readClaude, readOpenCode } from '../../scripts/fresh-agent-report.ts'

const item = { type: 'text', shows: 'game.yard.reached', where: 'top', label: 'progress' }
const hud = JSON.stringify({ items: [{}, item] })
const words = JSON.stringify({ progress: 'Reached' })

test('the change is made only when the HUD shows what was reached and its word is there', () => {
  expect(changeMade(hud, words)).toBe(true)
  for (const wrong of [{ shows: 'game.score' }, { where: 'bottom' }, { label: 'other' }]) {
    expect(changeMade(JSON.stringify({ items: [{ ...item, ...wrong }] }), words)).toBe(false)
  }
  for (const bad of [null, 'broken', 'null', '{}', '{"items":{}}', '{"progress":"Score"}']) {
    expect(changeMade(bad, words)).toBe(false)
    expect(changeMade(hud, bad)).toBe(false)
  }
})

test('both reports require the change and a passing check, and identify the starter', () => {
  const game = mkdtempSync(join(tmpdir(), 'starter-'))
  try {
    mkdirSync(join(game, 'public/screens'), { recursive: true })
    mkdirSync(join(game, 'messages'))
    const dependencies = { '@automataframework/tools': '1.0.0-preview.2' }
    writeFileSync(join(game, 'package.json'), JSON.stringify({ dependencies }))
    writeFileSync(join(game, 'public/screens/hud.json'), hud)
    const output = join(game, 'result.json')
    writeFileSync(output, '{}')
    for (const changed of [false, true]) {
      if (changed) writeFileSync(join(game, 'messages/en.json'), words)
      for (const checked of [false, true]) {
        for (const agent of ['claude', 'opencode']) {
          const extra = agent === 'claude' ? [] : ['example', '0.2']
          const result = spawnSync(
            'node',
            ['scripts/fresh-agent-report.ts', agent, output, game, '12', ...extra, String(checked)],
            {
              encoding: 'utf8',
              env: { PATH: process.env.PATH, ...(agent === 'claude' ? { STARTER_VERSION: '1.0.0' } : {}) },
            },
          )
          expect(result.status).toBe(0)
          expect(JSON.parse(result.stdout)).toMatchObject({
            agent,
            starter: agent === 'claude' ? '1.0.0' : '1.0.0-preview.2',
            seconds: 12,
            checked,
            changed,
            made: checked && changed,
            usd: agent === 'claude' ? 0 : 0.2,
          })
        }
      }
    }
    for (const invalid of [[], ['yes']]) {
      const result = spawnSync('node', ['scripts/fresh-agent-report.ts', 'claude', output, game, '12', ...invalid])
      expect(result.status).toBe(1)
    }
  } finally {
    rmSync(game, { recursive: true })
  }
})

describe('readClaude', () => {
  test('reads the dollars, the tokens and the models', () => {
    const text = JSON.stringify({
      total_cost_usd: 0.4123,
      usage: {
        input_tokens: 10,
        output_tokens: 2000,
        cache_read_input_tokens: 30000,
        cache_creation_input_tokens: 5000,
      },
      modelUsage: { 'claude-sonnet-5-5': {}, 'claude-haiku-5-5': {} },
    })
    expect(readClaude(text)).toEqual({
      model: 'claude-sonnet-5-5, claude-haiku-5-5',
      tokens: { input: 10, output: 2000, cacheRead: 30000, cacheWrite: 5000 },
      usd: 0.4123,
    })
  })

  test('counts what is missing as nothing', () => {
    expect(readClaude('{}')).toEqual({
      model: 'unknown',
      tokens: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      usd: 0,
    })
  })
})

const step = (input: number, output: number, cost: number): string =>
  JSON.stringify({
    type: 'step_finish',
    part: { type: 'step-finish', cost, tokens: { input, output, reasoning: 1, cache: { read: 2, write: 3 } } },
  })

describe('readOpenCode', () => {
  test('sums the finished steps and skips every other line', () => {
    const text = [step(100, 10, 0.01), 'not json', JSON.stringify({ part: { type: 'text' } }), step(50, 5, 0.02)].join(
      '\n',
    )
    const read = readOpenCode(text)
    expect(read.tokens).toEqual({ input: 150, output: 17, cacheRead: 4, cacheWrite: 6 })
    expect(read.usd).toBeCloseTo(0.03)
  })
})

const key = (data: object): string => JSON.stringify({ data })

describe('overCeiling', () => {
  test('refuses a key with no credit limit', () => {
    expect(overCeiling(key({ limit: null, limit_remaining: null, usage: 0 }), 10)).toContain('no credit limit')
  })

  test('refuses a key with more left than the ceiling', () => {
    expect(overCeiling(key({ limit: 50, limit_remaining: 40 }), 10)).toContain('over the $10 ceiling')
  })

  test('lets a key through when what is left is at most the ceiling', () => {
    expect(overCeiling(key({ limit: 10, limit_remaining: 9.5 }), 10)).toBeNull()
    expect(overCeiling(key({ limit: 10, limit_remaining: 10 }), 10)).toBeNull()
  })
})

describe('filesWithKeys', () => {
  const folder = mkdtempSync(join(tmpdir(), 'keep-'))
  afterAll(() => rmSync(folder, { recursive: true }))
  writeFileSync(join(folder, 'change.patch'), '+ accidental value')
  writeFileSync(join(folder, 'report.json'), '{"usd": 0.1}')
  mkdirSync(join(folder, 'below'))

  test('names each file that holds a key', () => {
    expect(filesWithKeys(folder, ['accidental value'])).toEqual(['change.patch'])
  })

  test('finds nothing when no file holds one', () => {
    expect(filesWithKeys(folder, ['different value'])).toEqual([])
  })

  test('refuses to pass when no key was given, since that would check nothing', () => {
    expect(() => filesWithKeys(folder, ['', ' '])).toThrow('No key')
  })
})
