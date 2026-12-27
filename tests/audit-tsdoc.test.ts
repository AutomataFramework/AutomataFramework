import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { beginnerExports } from '../scripts/beginner-exports.ts'

test('the beginner surface includes named types, aliased imports and package subpaths', () => {
  const names = beginnerExports()
  expect(names).toContain('@automataframework/core SimulationView')
  expect(names).toContain('@automataframework/core sharedDeepMap')
  expect(names).toContain('@automataframework/3d camera')
  expect(names).toContain('@automataframework/3d/scene createShoulderCamera')
  expect(names).toContain('@automataframework/physics/2d worldQuery2D')
  expect(names).not.toContain('@automataframework/3d drawCamera')
  expect(names).not.toContain('@automataframework/3d/scene scene3D')
})

test('every beginner export has a summary, parameter descriptions and examples for calls', () => {
  const run = spawnSync('node', ['scripts/audit-tsdoc.ts', '--beginner'], { encoding: 'utf8' })
  expect(run.status, run.stderr + run.stdout).toBe(0)
  expect(run.stdout.trim().split('\n').at(-1)).toMatch(
    /^[1-9]\d* beginner export entries checked, 0 with documentation gaps/,
  )
}, 30000)
