import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { mkdtempSync, rmSync } from 'node:fs'
import { create } from '../../create-automata/src/index.ts'

function measure() {
  const root = resolve(import.meta.dir, '../../..')
  const folder = mkdtempSync(resolve(root, 'node_modules/starter-physics-'))
  try {
    for (const name of ['plain', 'physics'])
      create(resolve(folder, name), resolve(root, 'packages/create-automata/template'), '0.0.1')
    return execFileSync('node', ['packages/physics/tests/lib/bundles.ts', folder], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, NODE_ENV: 'production', TEST_WORKER_INDEX: '', AUTOMATA_CHARACTERIZE: '' },
    })
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

test('S33 the starter adds only 2D Rapier and the standalone entry draws nothing', () => {
  const { entry, plain, physics } = JSON.parse(measure())
  expect(entry).toEqual({ three: [], threeD: [], rapier: true })
  expect(plain.rapier).toBe(false)
  expect(plain.threeD).toEqual([])
  expect(plain.three.length).toBeGreaterThan(0)
  expect(plain.bytes).toBeGreaterThan(0)
  expect(physics.rapier).toBe(true)
  expect(physics.threeD).toEqual([])
  expect(physics.three).toEqual(plain.three)
  // Production starter at 24329d8d, including the emitter kind.
  expect(plain.bytes).toBeLessThanOrEqual(3_585_925)
}, 120000)
