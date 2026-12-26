import { expect, test } from 'bun:test'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

function writeGame(dir: string, setup: string, lines: string) {
  writeFileSync(
    join(dir, 'src', 'game.ts'),
    `import { defineGame, event, observe, position2D, shared, subjectName, trait } from '@automataframework/core'
${setup}
export const game = defineGame({
  ${lines}
})
`,
  )
}
function gameWith(setup: string, lines: string) {
  const dir = templateGame()
  writeGame(dir, setup, lines)
  return dir
}

function withRule(dir: string, trigger: string, extra: Record<string, unknown>[] = [], extensions: string[] = []) {
  const path = join(dir, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  // oxlint-disable-next-line no-thenable -- a rule’s "then" is an action list, never a function
  const rule = { id: 'gate', trigger, when: [], then: [{ type: 'addItem', name: 'key' }] }
  writeFileSync(join(dir, 'public/bag.png'), new Uint8Array([1]))
  manifest.assets.push({ id: 'bag', kind: 'image', path: 'bag.png' })
  const files = [{ id: 'garden', kind: 'rules', rules: [rule] }, ...extra]
  for (const file of files) {
    manifest.content.push({ id: file.id, kind: file.kind, path: `content/${file.id}.json` })
    writeFileSync(join(dir, `public/content/${file.id}.json`), JSON.stringify({ format: 1, ...file }, null, 2))
  }
  writeFileSync(path, JSON.stringify({ ...manifest, extensions }))
  return cli(dir, ['check'])
}

const slam = `const slam = event('door-slam')`
const observers = `observers: [observe(slam, () => {})],`

test('check reports a rule whose trigger nothing fires, with its line and the closest event', async () => {
  expect(await withRule(gameWith(slam, observers), 'door-slan')).toEqual({
    code: 1,
    said: 'public/content/garden.json, line 8: Nothing fires the trigger "door-slan". Did you mean "door-slam"?',
  })
  expect((await withRule(templateGame(), 'opened')).said).toContain('register "opened" in the game\'s code.')
})

test.each(['hit', 'door-slam', 'use'])('check knows the trigger "%s"', async (trigger) => {
  const dir = gameWith(`${slam}\nexport const byHand = ['use']`, observers)
  expect((await withRule(dir, trigger)).said).toBe('All good. The game is ready to play.')
})

test('check knows the triggers of the items that a game lists', async () => {
  const item = { name: 'gameName', icon: 'bag', kind: 'tool', stack: 1 }
  const items = {
    id: 'pack',
    kind: 'items',
    kinds: [{ id: 'tool', label: 'gameName' }],
    items: [
      { ...item, id: 'potion', use: {} },
      { ...item, id: 'rock' },
    ],
  }
  expect((await withRule(templateGame(), 'item.potion', [items], ['items'])).code).toBe(0)
  expect((await withRule(templateGame(), 'item.rock', [items], ['items'])).said).toContain(
    'fires the trigger "item.rock"',
  )
})

const yard = `const yard = shared('yard', { hero: { x: 1, y: 2 }, wind: { strength: 1 } })`

const player = (name: string, start = '') =>
  cli(gameWith(yard, `shared: [yard],\n  player: '${name}',\n  ${start}`), ['check'])

test('check accepts a player path that leads to a place, and only notes a name without a dot', async () => {
  expect((await player('yard.hero')).said).toBe('All good. The game is ready to play.')
  const later = await player('hero')
  expect(later.code).toBe(0)
  expect(later.said).toStartWith('src/game.ts, line 5: Nothing is called "hero" when the game starts.')
  const spawned = `start(_, simulation) { simulation.spawn(position2D, subjectName({ name: 'hero' })); return {} },`
  expect((await player('hero', spawned)).said).toBe('All good. The game is ready to play.')
})

test.each(['yard.heroine', 'yard.wind', 'field.hero'])('check reports the player path "%s"', async (missing) => {
  expect(await player(missing)).toEqual({
    code: 1,
    said: `src/game.ts, line 5: No shared thing has "${missing}" with a place. Change the \`player\` line, or give that object x and y, position2D or position3D.`,
  })
})

test('check points at the player line when two things have that name', async () => {
  const pair = `start(_, simulation) { for (const x of [1, 2]) simulation.spawn(position2D({ x }), subjectName({ name: 'hero' })); return {} },`
  expect(await player('hero', pair)).toEqual({
    code: 1,
    said: 'src/game.ts, line 5: 2 entities are called "hero". Give each its own name. The `player` line needs a name that only one thing has.',
  })
})

const traits = (requires: string, more = '') =>
  [
    `const colour = trait('colour', { name: '' })\nconst health = trait('health', { points: 1 }, { requires: [${requires}] })`,
    `traits: [colour, health], ${more}`,
  ] as const

test('check records which traits need others, and asks for a world step when one starts to need more', async () => {
  const dir = gameWith(...traits('position2D'))
  const record = join(dir, 'required-traits.json')
  const first = await cli(dir, ['check'])
  expect(first).toEqual({ code: 0, said: expect.stringContaining('Run automata check --fix to record them') })
  expect(existsSync(record)).toBe(false)
  expect((await cli(dir, ['check', '--fix'])).code).toBe(0)
  expect(JSON.parse(readFileSync(record, 'utf8'))).toEqual({
    format: 1,
    world: 1,
    traits: {
      colour: [],
      health: ['position2D'],
      inScene: [],
      animationPlayback: [],
      playingClip2D: [],
      position2D: [],
      runningScene: [],
      subjectName: [],
    },
  })
  expect((await cli(dir, ['check'])).said).toBe('All good. The game is ready to play.')

  writeGame(dir, ...traits('position2D, colour'))
  expect(await cli(dir, ['check', '--fix'])).toEqual({
    code: 1,
    said: `src/game.ts, line 3: The trait "health" now also requires "colour", which older saves do not hold. Add { part: 'world', from: 1, step } to \`versions\` in \`defineGame\`.`,
  })
  writeGame(dir, ...traits('position2D, colour', `versions: [{ part: 'world', from: 1, step: (old) => old }],`))
  expect((await cli(dir, ['check', '--fix'])).code).toBe(0)
  expect(JSON.parse(readFileSync(record, 'utf8'))).toMatchObject({
    world: 2,
    traits: { health: ['colour', 'position2D'] },
  })
})

test('check says which required trait the game does not list', async () => {
  const dir = gameWith(
    `const colour = trait('colour')\nconst health = trait('health', {}, { requires: [colour] })`,
    `traits: [health],`,
  )
  expect((await cli(dir, ['check'])).said).toStartWith(
    'src/game.ts, line 1: "health" requires "colour". Add `colour` to',
  )
})
