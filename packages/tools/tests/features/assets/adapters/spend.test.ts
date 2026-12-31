import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempDisposableSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineAssetAdapter, type AssetBrief } from '../../../../src/index.ts'
import { loadAdapterSettings } from '../../../../src/asset-adapters/settings.ts'
import { gate, meter } from '../../../../src/asset-adapters/spend.ts'

test('T-1 use the request estimate, a configured price or zero for a free adapter', () => {
  using game = mkdtempDisposableSync(join(tmpdir(), 'prices-'))
  const root = game.path
  const free = defineAssetAdapter({
    name: 'free',
    label: 'Paint',
    capabilities: ['image'],
    authMode: 'none',
    source: 'generated',
    hosts: [],
    async generate() {
      throw Error('Unexpected generation')
    },
  })
  const adapter = defineAssetAdapter({
    ...free,
    name: 'paint',
    authMode: 'api-key',
    estimateCost(brief, options, context) {
      expect(context.setting('apiKey')).toBeUndefined()
      expect(context.setting('model')).toBe('brush')
      return options.seed === 123 ? brief.outputs.length * 0.25 : 1
    },
  })
  const brief: AssetBrief = {
    id: 'oak',
    capability: 'image',
    subject: 'wood',
    prompt: 'wood',
    outputs: [{ class: 'sign', file: 'intake/textures/oak.sign.png' }],
    must: [],
    mustNot: [],
    size: {},
    budget: {},
    request: {},
  }
  const options = { seed: 123, inputs: [] }
  const bridge = { ...free, name: 'studio', authMode: 'subscription-cli' as const }
  mkdirSync(join(root, 'automata'))
  const adapters = {
    paint: { model: 'brush', apiKey: 'private-value' },
    studio: { kind: 'cli', capabilities: ['image'], command: ['studio'], perCallUsd: 0.5 },
  }
  writeFileSync(join(root, 'automata/adapters.json'), JSON.stringify({ format: 1, adapters }), { mode: 0o600 })
  const settings = loadAdapterSettings(root, { XDG_CONFIG_HOME: root }, [adapter, bridge, free])
  expect(settings.estimateFor(adapter, brief, options)).toBe(0.25)
  expect(settings.estimateFor(bridge, brief, options)).toBe(0.5)
  expect(settings.estimateFor(free, brief, options)).toBe(0)
})

test('T-1 paid estimates require a budget and explicit confirmation in that order', () => {
  const missing = 'Set budgetUsd in adapters.json before paying for assets.'
  const confirm = 'Paint would cost about $0.25. Add --confirm 0.25 to pay.'
  const cases = [
    [0, undefined, undefined, undefined],
    [0, 0, 1, undefined],
    [0.25, undefined, undefined, missing],
    [0.25, undefined, 0.25, missing],
    [2, 1, undefined, 'Paint would cost about $2. The limit for one run is $1.'],
    [0.25, 1, undefined, confirm],
    [0.25, 1, 0.1, confirm],
    [0.25, 1, 2, '--confirm is above the limit of $1 for one run.'],
    [0.25, 0.25, 0.25, undefined],
    [0.25, 1, 0.5, undefined],
  ] as const
  for (const [estimateUsd, budgetUsd, confirmUsd, message] of cases) {
    const problem = gate({ label: 'Paint', estimateUsd, budgetUsd, confirmUsd })
    if (message) expect(problem?.message).toBe(message)
    else expect(problem).toBeUndefined()
  }
  for (const amount of [-1, Infinity, NaN]) {
    for (const field of ['estimateUsd', 'budgetUsd', 'confirmUsd']) {
      expect(gate({ label: 'Paint', estimateUsd: 1, budgetUsd: 1, confirmUsd: 1, [field]: amount })?.message).toBe(
        'Use finite, non-negative dollar amounts.',
      )
    }
    expect(() => meter(amount)).toThrow()
  }
})

test('T-1 the meter refuses the next charge before exceeding the cap', () => {
  const { charge, spent } = meter(0.3)
  expect(spent()).toBe(0)
  charge(0.1)
  for (const value of [-1, 0.21, NaN, Infinity])
    expect(() => charge(value)).toThrow('Stopped before spending more than $0.3.')
  expect(spent()).toBe(0.1)
  charge(0.2)
  charge(0)
  expect(() => charge(0.00001)).toThrow('Stopped before spending more than $0.3.')
  expect(spent()).toBe(0.3)
  expect(() => meter(0).charge(Number.MIN_VALUE)).toThrow()
})
