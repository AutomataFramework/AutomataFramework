import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

test('S33 the starter adds only 2D Rapier and the standalone entry draws nothing', () => {
  const output = execFileSync('node', ['packages/physics/tests/lib/bundles.ts'], {
    cwd: resolve(import.meta.dir, '../../..'),
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: 'production', TEST_WORKER_INDEX: '', AUTOMATA_CHARACTERIZE: '' },
  })
  const { entry, plain, physics } = JSON.parse(output)
  expect(entry).toEqual({ three: [], threeD: [], rapier: true })
  expect(plain.rapier).toBe(false)
  expect(plain.threeD).toEqual([])
  expect(plain.three.length).toBeGreaterThan(0)
  expect(plain.bytes).toBeGreaterThan(0)
  // Production starter at ad381919, including terrains, paths and sprites.
  expect(plain.bytes).toBeLessThanOrEqual(3_587_498)
  expect(physics.rapier).toBe(true)
  expect(physics.threeD).toEqual([])
  expect(physics.three).toEqual(plain.three)
}, 120000)
