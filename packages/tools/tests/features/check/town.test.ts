import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

function town(kind: string, fields: Record<string, unknown>) {
  const dir = templateGame()
  const manifestPath = join(dir, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { content: unknown[] }
  const path = 'content/town.json'
  manifest.content.push({ id: 'town', kind, path })
  writeFileSync(manifestPath, JSON.stringify({ ...manifest, extensions: ['goals', 'brains', 'paths'] }))
  writeFileSync(join(dir, 'public', path), JSON.stringify({ format: 1, id: 'town', kind, ...fields }, null, 2))
  return dir
}

test('A18: check names the goal, file, line and fix for a cycle through needsAny and needs', async () => {
  const dir = town('goals', {
    goals: [
      { id: 'bread', words: 'gameName', needs: ['flour'] },
      { id: 'flour', words: 'gameName', needsAny: ['wheat'] },
      { id: 'wheat', words: 'gameName', needs: ['bread'] },
    ],
  })
  expect(await cli(dir, ['check'])).toEqual({
    code: 1,
    said: 'public/content/town.json, line 24: "goals.2.needs.0" makes "bread" need itself through "wheat". Remove "bread" from "needs" on "wheat".',
  })
})

test('check finds an untranslated goal', async () => {
  const dir = town('goals', { goals: [{ id: 'bread', words: 'missingBread' }] })
  expect((await cli(dir, ['check'])).said).toContain(
    'public/content/town.json, line 8: It names the word "missingBread"',
  )
})

const brain = {
  near: { steps: 3, stepSize: 32 },
  dayTicks: 3600,
  schedule: [{ from: 0, want: 'work' }],
  wants: [{ id: 'work', score: 0, tree: { type: 'action', name: 'work' } }],
}

test('check reads a brain and locates an unknown scheduled want', async () => {
  const dir = town('brain', brain)
  expect((await cli(dir, ['check'])).code).toBe(0)
  expect((await cli(dir, ['content'])).said).toContain('town: a "brain" file')
  const bad = town('brain', { ...brain, schedule: [{ from: 0, want: 'sleep' }] })
  expect(await cli(bad, ['check'])).toEqual({
    code: 1,
    said: 'public/content/town.json, line 13: "schedule.0.want" names an unknown want "sleep". Use a want id from this file.',
  })
})
