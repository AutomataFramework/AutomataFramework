import { expect, test } from 'bun:test'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, fires, templateGame } from '../../lib/tools.ts'
import { withoutScene } from '../../lib/own-content.ts'

function addFile(dir: string, id: string, change: Record<string, unknown> = {}): void {
  fires(dir, 'use')
  const manifestPath = join(dir, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { content: unknown[] }
  const path = `content/${id}.json`
  manifest.content.push({ id, path, kind: 'rules' })
  writeFileSync(
    manifestPath,
    JSON.stringify({ ...manifest, extensions: ['life', 'levels', 'goals', 'paths', 'brains', 'items', 'maps'] }),
  )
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

function checkAction(action: unknown, listed = false) {
  const dir = withoutScene(templateGame())
  // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
  addFile(dir, 'garden', { then: [action] })
  if (listed) {
    const path = join(dir, 'public/automata.json')
    const manifest = JSON.parse(readFileSync(path, 'utf8')) as { content: unknown[] }
    for (const file of [
      {
        kind: 'places',
        id: 'yard',
        doors: [{ id: 'gate', to: 'yard', arrive: 'gate', position2D: { x: 0, y: 0 } }],
        checkpoints: [],
        signs: [],
      },
      { kind: 'goals', id: 'jobs', goals: [{ id: 'visit', words: 'gameName' }] },
    ]) {
      const { id, kind } = file
      manifest.content.push({ id, kind, path: `content/${id}.json` })
      writeFileSync(join(dir, `public/content/${id}.json`), JSON.stringify({ format: 1, ...file }))
    }
    writeFileSync(
      path,
      JSON.stringify({ ...manifest, extensions: ['life', 'levels', 'goals', 'paths', 'brains', 'items', 'maps'] }),
    )
  }
  return cli(dir, ['check'])
}

test('A4: check points to rumble strength and gives its limit and fix', async () => {
  expect(await checkAction({ type: 'rumble', strength: 2 })).toEqual({
    code: 1,
    said: 'public/content/garden.json, line 13: "strength" is 2, but the most it can be is 1. Make it 1 or less.',
  })
  expect((await checkAction({ type: 'rumble', strength: 1, miliseconds: 500 })).said).toContain(
    'public/content/garden.json, line 14: "miliseconds"',
  )
  expect((await checkAction({ type: 'rumble', strength: 0.5 })).code).toBe(0)
})

const custom = (name: string, params: unknown) => checkAction({ type: 'custom', name, params }, true)

test('check points to an unknown objective goal', async () => {
  expect((await custom('objective', { goal: 'visit', status: 'open' })).code).toBe(0)
  expect((await custom('objective', { goal: 'absent', status: 'done' })).said).toContain(
    'line 15: No goal named "absent"',
  )
})

test('A5: check names a misspelt action, a bad destination and a missing door with the line and fix', async () => {
  expect(await custom('life.hrut', {})).toEqual({
    code: 1,
    said: 'public/content/garden.json, line 13: Unknown framework action "life.hrut". Did you mean "life.hurt"?',
  })
  expect(await custom('levels.change', { to: 'yadr', arrive: 'gate' })).toEqual({
    code: 1,
    said: 'public/content/garden.json, line 15: No places file named "yadr" is listed. Set "to" to the id of a listed places file.',
  })
  expect(await custom('levels.change', { to: 'yard', arrive: 'porch' })).toEqual({
    code: 1,
    said: 'public/content/garden.json, line 16: "yard" has no door "porch". Set "arrive" to a door id in public/content/yard.json.',
  })
  expect(await custom('life.hurt', { amount: 0 })).toEqual({
    code: 1,
    said: 'public/content/garden.json, line 15: "life.hurt" has an invalid "amount". Set "amount" to a whole number of 1 or more.',
  })
  expect((await custom('levels.change', { to: 'yard', arrive: 'gate' })).code).toBe(0)
  expect((await custom('goals.complete', { id: 'visit' })).code).toBe(0)
  expect((await custom('goals.complete', { id: 'absent' })).said).toContain('line 15: No goal named "absent"')
  expect((await custom('signs.show', { words: 'absent' })).said).toContain('line 15: It names the word "absent"')
  expect((await custom('garden.grow', { words: 'absent', amount: -1 })).code).toBe(0)
})

test.each(['life', 'levels', 'signs', 'goals', 'paths', 'brains'])(
  'check reserves %s. for framework actions',
  async (prefix) => {
    expect((await checkAction({ type: 'custom', name: prefix + '.unknown' })).said).toContain(
      'line 13: Unknown framework action',
    )
  },
)

test('an empty sign message reports only the invalid parameter', async () => {
  expect(await custom('signs.show', { words: '' })).toEqual({
    code: 1,
    said: 'public/content/garden.json, line 15: "signs.show" has an invalid "words". Set "words" to nonempty text.',
  })
})

test('check distinguishes a missing parameter from an invalid optional duration', async () => {
  expect((await custom('signs.show', {})).said).toContain('"signs.show" needs "words".')
  expect((await custom('signs.show', { words: 'gameName' })).code).toBe(0)
  expect(await custom('signs.show', { words: 'gameName', ticks: 0 })).toEqual({
    code: 1,
    said: 'public/content/garden.json, line 16: "signs.show" has an invalid "ticks". Set "ticks" to a whole number of 1 or more.',
  })
})

test('B7: check names the file and line of a zero notice count and suggests a positive count', async () => {
  const result = await checkAction({ type: 'notice', words: 'picked', count: 0 })
  expect(result.code).toBe(1)
  expect(result.said).toContain('public/content/garden.json, line 14: "count"')
  expect(result.said).toContain('1 or more')
})

test('check distinguishes numbered map slots from named equipment slots', async () => {
  const pin = await custom('map.unpin', { map: 'town', slot: 'hand' })
  expect(pin.said).toContain('Set "slot" to a whole number from 0 to 7.')
  const gear = await custom('equipment.unequip', { slot: 0 })
  expect(gear.said).toContain('Set "slot" to nonempty text.')
})
