import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { expect, test } from 'bun:test'
import { poseHashes } from './hashes.ts'

test('five solvers produce identical matrix hashes across 1,000 seeded poses in Node and Bun', async () => {
  const file = join(import.meta.dirname, 'hashes.ts')
  const node = JSON.parse(execFileSync('node', [file], { encoding: 'utf8' }))
  expect(await poseHashes()).toEqual(node)
}, 30000)
