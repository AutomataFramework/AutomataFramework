import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { report } from '../../scripts/bridge-checklist.ts'

test('the three categories count each claim once and accept no free text', () => {
  const claims = new Set(Array.from({ length: 16 }, (_, index) => 'B' + (index + 1)))
  claims.add('hidden')
  claims.delete('B7')
  const date = new Date('2027-01-02T00:00:00Z')
  expect(report('hidden', claims, date)).toBe(
    [
      'Commit: unavailable',
      'Date: 2027-01-02',
      'Render looks: 6 of 6',
      'Palettes and atlases: 1 of 2',
      'Character and damage extensions: 8 of 8',
    ].join('\n'),
  )
})

test('an unusable consumer fails without printing its name, folder or diagnostic', () => {
  const result = spawnSync('node', ['scripts/bridge-checklist.ts', 'missing-consumer'], { encoding: 'utf8' })
  expect(result.status).toBe(1)
  expect(result.stderr).toBe('')
  expect(result.stdout.trim()).toBe(report('', new Set()))
})
