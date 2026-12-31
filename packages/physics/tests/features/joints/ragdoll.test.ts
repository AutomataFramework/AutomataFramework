import { expect, test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { dropRagdoll } from '../../fixtures/ragdoll/drop.ts'

test('a 600-tick ragdoll drop and a tick-300 restore agree across runtimes', async () => {
  const fixture = new URL('../../fixtures/ragdoll/drop.ts', import.meta.url)
  const script = "import { dropRagdoll } from '" + fixture.href + "'; console.log(JSON.stringify(await dropRagdoll()))"
  const node = JSON.parse(execFileSync('node', ['--input-type=module', '-e', script], { encoding: 'utf8' }))
  const bun = await dropRagdoll()
  expect(bun.straight).toHaveLength(10)
  expect(bun.restored).toEqual(bun.straight)
  expect(node).toEqual(bun)
  console.log('Ragdoll hashes at 60-tick intervals', JSON.stringify({ node, bun }))
}, 60000)
