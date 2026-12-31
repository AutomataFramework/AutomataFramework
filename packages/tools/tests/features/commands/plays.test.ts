// Criterion 27: an agent plays the template game through the tools, and its recorded plays replay to the same end.
import { expect, test } from 'bun:test'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, mcp, templateGame } from '../../lib/tools.ts'

// Right along the top, down the right side, then left along the bottom: onto each of the three yellow squares.
const toTheGoal =
  '[[80, { "sticks": { "move": [1, 0] } }], [40, { "sticks": { "move": [0, 1] } }], [80, { "sticks": { "move": [-1, 0] } }]]'

test('play: command line: inputs and ticks play the game with no screen and say where it ended', async () => {
  const won = await cli(templateGame(), ['play', '--inputs', toTheGoal])
  expect(won.code).toBe(0)
  expect(won.said).toMatch(/^It ended in a win at tick \d+\./)
  const idle = await cli(templateGame(), ['play', '--ticks', '30'])
  expect(idle.said.split('\n')).toEqual([
    'It is still going at tick 30.',
    '{"yard":{"player":{"x":20,"y":20,"speed":3},"coin":{"x":260,"y":20},"reached":0}}',
  ])
})

test('play: MCP: the same play as a tool gives the same end, and the state as JSON', async () => {
  const result = await mcp(templateGame(), 'play_game', { inputs: toTheGoal })
  expect(result.error).toBe(false)
  expect(result.said).toMatch(/It ended in a win at tick \d+\./)
  expect(result.said).toContain('"outcome": "win"')
})

/** The starter, with its player put at `x: 20, y: 20` by its own src/game.ts. */
function placedInCode() {
  const dir = templateGame()
  const file = join(dir, 'src', 'game.ts')
  const place = `placeThings, (simulation) => simulation.shared(yard).setKey('player', { ...simulation.shared(yard).get().player, ...{ x: 20, y: 20 } })`
  writeFileSync(file, readFileSync(file, 'utf8').replace('onStart: [placeThings', `onStart: [${place}`))
  return { dir, file }
}

test('play: MCP: in one long-lived process (as `automata mcp` is), a changed src/game.ts is the one played', async () => {
  const { dir, file } = placedInCode()
  const before = await mcp(dir, 'play_game', { ticks: 1 })
  expect(before.said).toContain('"x": 20')
  writeFileSync(file, readFileSync(file, 'utf8').replace('x: 20, y: 20', 'x: 33, y: 20'))
  const after = await mcp(dir, 'play_game', { ticks: 1 })
  expect(after.said).toContain('"x": 33')
})

test('play, record and replay let go of their world, so one process can run more than 16 of them', async () => {
  const dir = templateGame()
  writeFileSync(
    join(dir, 'src', 'game.ts'),
    `import { defineGame, position2D } from '@automataframework/core'
export const game = defineGame({ systems: { onStart: [(simulation) => void simulation.spawn(position2D)] } })
`,
  )
  for (let run = 0; run < 7; run++) {
    // oxlint-disable no-await-in-loop -- each command reads what the one before it wrote
    expect((await cli(dir, ['play', '--ticks', '1'])).said).toContain('still going at tick 1')
    expect((await cli(dir, ['record', '--inputs', '[[1, {}]]', '--name', 'one'])).code).toBe(0)
    expect((await cli(dir, ['replay'])).said).toBe('All 1 plays end the same as when they were kept.')
    // oxlint-enable no-await-in-loop
  }
})

test('play: wrong inputs get a plain sentence, not a stack trace', async () => {
  const result = await cli(templateGame(), ['play', '--inputs', '[[0, "left"]]'])
  expect(result.code).toBe(1)
  expect(result.said).toBe(
    'The inputs are not in the right shape. Write them like [[30, { "down": ["right"] }], [10, {}]].',
  )
  const notThere = await cli(templateGame(), ['play', '--inputs', 'moves.json'])
  expect(notThere.said).toBe(
    'moves.json, line 1: I could not read the inputs in moves.json. Write them like [[30, { "down": ["right"] }], [10, {}]].',
  )
})

test('record: command line: a play from an inputs file is kept under plays/, and replays to the same hash', async () => {
  const dir = templateGame()
  writeFileSync(join(dir, 'moves.json'), toTheGoal)
  const kept = await cli(dir, ['record', '--inputs', 'moves.json'])
  expect(kept.code).toBe(0)
  expect(kept.said).toMatch(/^Kept the play as plays\/play-1\.json\. It ends at tick \d+\.$/)
  const play = JSON.parse(readFileSync(join(dir, 'plays/play-1.json'), 'utf8'))
  expect(play).toMatchObject({ format: 1, id: 'play-1', game: 'my-game', seed: 1, players: 1 })
  const played = await mcp(dir, 'play_game', { inputs: toTheGoal })
  expect(played.said).toContain(`"hash": "${play.end.hash}"`)
  expect(await cli(dir, ['replay'])).toEqual({ code: 0, said: 'All 1 plays end the same as when they were kept.' })
})

test('record: MCP: a named play is kept under its name', async () => {
  const dir = templateGame()
  const result = await mcp(dir, 'record_play', { inputs: toTheGoal, name: 'to-the-goal' })
  expect(result.error).toBe(false)
  expect(existsSync(join(dir, 'plays/to-the-goal.json'))).toBe(true)
})

test('replay: command line: a change that moves where a play ends names that play', async () => {
  const dir = templateGame()
  await cli(dir, ['record', '--inputs', toTheGoal, '--name', 'to-the-goal'])
  writeFileSync(
    join(dir, 'public/content/yard.json'),
    readFileSync(join(dir, 'public/content/yard.json'), 'utf8').replaceAll('260', '300').replaceAll('140', '160'),
  )
  const result = await cli(dir, ['replay'])
  expect(result.code).toBe(1)
  expect(result.said).toMatch(/^plays\/to-the-goal\.json, line 1: It ends differently now: at tick \d+, not \d+\./)
})

test('replay reports both hashes when only the ending state changed', async () => {
  const dir = templateGame()
  await cli(dir, ['record', '--inputs', '[[3, {}]]'])
  const file = join(dir, 'plays/play-1.json')
  const play = JSON.parse(readFileSync(file, 'utf8'))
  const actual = play.end.hash
  play.end.hash = '0'.repeat(actual.length)
  writeFileSync(file, JSON.stringify(play))
  const { code, said } = await cli(dir, ['replay'])
  expect(code).toBe(1)
  expect(said).toContain(`Hash mismatch at tick 3. Expected ${play.end.hash}, got ${actual}.`)
})

test('replay: MCP: with no plays it says how to keep one', async () => {
  expect(await mcp(templateGame(), 'replay_plays')).toEqual({
    error: false,
    said: 'There are no plays yet. Keep one with npm run record.\n{\n  "plays": 0\n}',
  })
})

test('content: command line: each content file with its kind', async () => {
  const { code, said } = await cli(templateGame(), ['content'])
  expect(code).toBe(0)
  const lines = said.split('\n')
  const files = JSON.parse(lines.pop()!)
  expect(files[0]).toMatchObject({ id: 'yard', schema: { required: ['format', 'id', 'kind', 'objects'] } })
  expect(files[2].schema.properties.screens).toBeDefined()
  expect(lines).toEqual([
    'yard: a "scene2D" file, public/content/yard.json',
    'controls: a "controls" file, public/config/controls.json',
    'flow: a "flow" file, public/screens/flow.json',
    'hud: a "hud" file, public/screens/hud.json',
    'menu: a "screen" file, public/screens/menu.json',
    'pause: a "screen" file, public/screens/pause.json',
    'save: a "screen" file, public/screens/save.json',
    'saves: a "screen" file, public/screens/saves.json',
    'win: a "screen" file, public/screens/win.json',
  ])
})

test('content: MCP: the files come with a JSON Schema of their shape', async () => {
  const result = await mcp(templateGame(), 'list_content')
  // One line for each file, then the files as JSON.
  const files = JSON.parse(result.said.slice(result.said.indexOf('\n[') + 1))
  expect(files[0]).toMatchObject({ id: 'yard', kind: 'scene2D', path: 'public/content/yard.json' })
  // The scene's shape comes from the 2d package, read without running the game's code.
  expect(files[0].schema.required).toEqual(['format', 'id', 'kind', 'objects'])
  expect(files.find((file: { kind: string }) => file.kind === 'screen').schema.properties.items).toBeDefined()
})

test('a game whose code is missing gets a plain sentence', async () => {
  const dir = templateGame()
  writeFileSync(join(dir, 'src/game.ts'), 'export const nothing = 1\n')
  const result = await cli(dir, ['play'])
  expect(result.said).toBe(
    'src/game.ts, line 1: It does not share a game with `init` and `update`. In src/game.ts, use `export const game = ...` or `export async function createGame() { ... }`.',
  )
})

test('play: MCP: in one long-lived process, a changed file that src/game.ts imports is the one played', async () => {
  const { dir, file } = placedInCode()
  writeFileSync(join(dir, 'src', 'start.ts'), 'export const start = { x: 20, y: 20 }\n')
  const code = readFileSync(file, 'utf8').replace('{ x: 20, y: 20 }', 'start')
  writeFileSync(file, `import { start } from './start.ts'\n${code}`)
  const before = await mcp(dir, 'play_game', { ticks: 1 })
  expect(before.said).toContain('"x": 20')
  writeFileSync(join(dir, 'src', 'start.ts'), 'export const start = { x: 33, y: 20 }\n')
  const after = await mcp(dir, 'play_game', { ticks: 1 })
  expect(after.said).toContain('"x": 33')
})

test('check: MCP: in one long-lived process, a fixed file that src/game.ts imports is the one checked', async () => {
  const dir = templateGame()
  const file = join(dir, 'src', 'game.ts')
  const loop = `import { set } from '@automataframework/core'\nexport const order = [set('move', [], { after: 'catch' }), set('catch', [], { after: 'move' })]\n`
  writeFileSync(join(dir, 'src', 'order.ts'), loop)
  const code = readFileSync(file, 'utf8').replace('onTick: [', 'update: order,\n    onTick: [')
  writeFileSync(file, `import { order } from './order.ts'\n${code}`)
  const refused = await mcp(dir, 'check_game')
  expect(refused.said).toContain('each wait for the other')
  writeFileSync(join(dir, 'src', 'order.ts'), loop.replace(", { after: 'catch' }", ''))
  const fixed = await mcp(dir, 'check_game')
  expect(fixed.said).not.toContain('each wait for the other')
})

test('check: player bounds and both join exits have actionable failures', async () => {
  const dir = templateGame()
  const path = join(dir, 'public/screens/flow.json')
  const flow = JSON.parse(readFileSync(path, 'utf8'))
  const check = async (least: number, most: number) => {
    writeFileSync(path, JSON.stringify({ ...flow, players: { least, most } }))
    return cli(dir, ['check'])
  }
  for (const [least, most] of [
    [0, 1],
    [1, 5],
    [4, 2],
    [1, 1.5],
  ] as const) {
    // oxlint-disable-next-line no-await-in-loop -- each case rewrites the same flow file
    const result = await check(least, most)
    expect(result.code).toBe(1)
    expect(result.said).toMatch(/flow.json.*"(least|most|players)"/)
  }
  expect((await check(1, 1)).code).toBe(0)
  expect((await check(1, 4)).said).toContain('"screen": "join"')
  flow.screens.together = { screen: 'join', on: {} }
  const missing = await check(1, 4)
  expect(missing.said).toContain('Add "start"')
  expect(missing.said).toContain('Add "back"')
  flow.screens.together.on = { start: 'play', back: 'menu' }
  expect((await check(2, 4)).code).toBe(0)
})

test('check: join guidance follows the terminal language in all six languages', async () => {
  const dir = templateGame()
  const path = join(dir, 'public/screens/flow.json')
  const flow = JSON.parse(readFileSync(path, 'utf8'))
  writeFileSync(path, JSON.stringify({ ...flow, players: { least: 1, most: 2 } }))
  for (const [LANG, word] of Object.entries({
    en: 'Add a state',
    es: 'Añade',
    pt: 'Adicione',
    ja: '追加',
    ko: '추가',
    zh: '添加',
  })) {
    // oxlint-disable-next-line no-await-in-loop -- the commands load the same game module
    expect((await cli(dir, ['check'], { LANG })).said).toContain(word)
  }
})
