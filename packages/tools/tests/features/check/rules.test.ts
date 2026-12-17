import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

function addFile(dir: string, id: string, change: Record<string, unknown> = {}): void {
  const manifestPath = join(dir, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { content: unknown[] }
  const path = `content/${id}.json`
  manifest.content.push({ id, path, kind: 'rules' })
  writeFileSync(manifestPath, JSON.stringify(manifest))
  // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
  const rule = { id: 'gate', trigger: 'use', when: [], then: [{ type: 'addItem', name: 'key' }], ...change }
  writeFileSync(join(dir, 'public', path), JSON.stringify({ format: 1, id, kind: 'rules', rules: [rule] }, null, 2))
}

test('check points at the empty action list and says how to fix it', async () => {
  const dir = templateGame()
  // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
  addFile(dir, 'garden', { then: [] })
  expect(await cli(dir, ['check'])).toEqual({
    code: 1,
    said: 'public/content/garden.json, line 10: "rules.0.then" has no actions. Add at least one action to "then".',
  })
})

test('check accepts a rules file in content and identifies both files when a rule id repeats', async () => {
  const dir = templateGame()
  addFile(dir, 'garden')
  expect((await cli(dir, ['check'])).code).toBe(0)
  addFile(dir, 'gate')
  expect(await cli(dir, ['check'])).toEqual({
    code: 1,
    said: 'public/content/gate.json, line 7: The rule id "gate" is already used in public/content/garden.json. Give each rule its own id.',
  })
})
