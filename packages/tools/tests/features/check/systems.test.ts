// C14 in the tools: `automata check` refuses a game whose systems wait for each other in a loop, or name a set that is
// not there, each in one plain sentence naming the sets.
import { expect, test } from 'bun:test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { systemProblems } from '../../../src/check-game-runtime/systems.ts'
import { cli, mcp, templateGame } from '../../lib/tools.ts'

const writeGame = (dir: string, update: string): void =>
  writeFileSync(
    join(dir, 'src', 'game.ts'),
    `import { type Game, set } from '@automataframework/core'

export const game: Game<{ count: number }> = {
  init: () => ({ count: 0 }),
  update: (state) => state,
  systems: { update: [${update}] },
}
`,
  )

const gameWith = (update: string): string => {
  const dir = templateGame()
  writeGame(dir, update)
  return dir
}

const loop = `set('move', [], { after: 'catch' }), set('catch', [], { after: 'move' })`

function drawingGame(systems: string, modules = 'module2D()'): string {
  const dir = templateGame()
  writeFileSync(
    join(dir, 'src', 'game.ts'),
    `import { defineGame, group } from '@automataframework/core'
import { module2D } from '@automataframework/2d'
export const game = defineGame({
  modules: [${modules}],
  systems: { ${systems} },
})
`,
  )
  return dir
}

test('check resolves groups from the game and its modules without loading content or opening a renderer', async () => {
  const dir = drawingGame(
    `onPrepare: [group('players', [], { after: ['draw entities 2D'] })],
    onDraw: [group('score', [], { after: ['overlay'], before: ['present 2D'] })]`,
    `module2D(), {
      name: 'extra',
      build(engine) {
        engine.systems({ onPrepare: [group('sky', [], { after: ['begin 2D'], before: ['players'] })] })
          .systems({ onDraw: [group('overlay', [])] })
      },
      load() { throw Error('Unexpected load') },
      openRenderer() { throw Error('Unexpected renderer') },
    }`,
  )
  expect((await cli(dir, ['check'])).said).toContain('All good.')
})

test('check rejects missing and misplaced module groups and reports both source lines', async () => {
  const dir = drawingGame(
    `onPrepare: [group('players', [], { after: ['draw entities 2D'] })],
    onDraw: [group('score', [], { before: ['begin 2D'] })]`,
    '',
  )
  const missing = await systemProblems(dir)
  expect(missing.map((problem) => problem.line)).toEqual([5, 6])
  expect(missing[0]?.message).toContain('no set called "draw entities 2D"')
  const misplaced = await systemProblems(drawingGame(`onDraw: [group('score', [], { before: ['begin 2D'] })]`))
  expect(misplaced[0]?.message).toContain('no set called "begin 2D" in that group')
})

test('check finds duplicate names and cycles across game and module frame boundaries', async () => {
  const dir = drawingGame(
    `onPrepare: [group('draw entities 2D', [])],
    onDraw: [group('score', [], { after: ['present 2D'] })]`,
  )
  const problems = await systemProblems(dir)
  expect(problems.map((problem) => problem.line)).toEqual([5, 6])
  expect(problems[0]?.message).toContain('Two sets in the "onPrepare" group are called "draw entities 2D"')
  expect(problems[1]?.message).toContain('"score" and "present 2D"')
  expect(problems[1]?.message).toContain('each wait for the other')
})

test('check reports ordering errors in schedules supplied entirely by a module', async () => {
  const dir = drawingGame(
    '',
    `{
      name: 'movement',
      build(engine) {
        engine.systems({ onTick: [
          group('move', [], { phase: 'game', after: ['finish'] }),
          group('finish', [], { phase: 'late' }),
        ] })
      },
    }`,
  )
  const [problem] = await systemProblems(dir)
  expect(problem?.message).toContain('"move" and "finish" in the "onTick" group each wait for the other')
  expect(problem?.line).toBe(8)
})

test('check: a before/after loop is refused, naming both sets', async () => {
  const dir = gameWith(loop)
  const result = await cli(dir, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain(
    'src/game.ts, line 6: The sets "move" and "catch" in the "update" group each wait for the other, so neither can run first.',
  )
})

test('check: MCP: a set named in before or after that is not there is refused in one sentence', async () => {
  const dir = gameWith(`set('move', [], { after: 'read keys' })`)
  const result = await mcp(dir, 'check_game')
  expect(result.error).toBe(true)
  expect(result.said).toContain('there is no set called "read keys" in that group')
})

test('check: a loop names the line in src/game.ts where the first of its sets is made', async () => {
  const dir = templateGame()
  writeFileSync(
    join(dir, 'src', 'game.ts'),
    `import { type Game, set } from '@automataframework/core'

export const game: Game<{ count: number }> = {
  init: () => ({ count: 0 }),
  update: (state) => state,
  systems: {
    update: [
      set('move', [], { after: 'catch' }),
      set('catch', [], { after: 'move' }),
    ],
  },
}
`,
  )
  const [found] = await systemProblems(dir)
  expect(found?.line).toBe(8)
})

test('check: a group that is not a list of sets is named, with its line, in one sentence', async () => {
  const dir = templateGame()
  writeFileSync(
    join(dir, 'src', 'game.ts'),
    `import { type Game, set } from '@automataframework/core'

export const game: Game<{ count: number }> = {
  init: () => ({ count: 0 }),
  update: (state) => state,
  systems: {
    late: set('move', []),
  } as never,
}
`,
  )
  expect(await systemProblems(dir)).toEqual([
    {
      file: 'src/game.ts',
      line: 7,
      message: 'The "late" group is not a list of sets.',
      fix: "Put its sets in square brackets in src/game.ts, like late: [set('move', [moveAll])].",
    },
  ])
})

test('check: a group named like the game own update or draw is found inside systems, not above it', async () => {
  const dir = templateGame()
  writeFileSync(
    join(dir, 'src', 'game.ts'),
    `import { type Game, set } from '@automataframework/core'

export const game: Game<{ count: number }> = {
  init: () => ({ count: 0 }),
  update: (state) => state,
  draw: () => {},
  systems: {
    update: set('move', []),
    draw: set('paint', []),
  } as never,
}
`,
  )
  const found = await systemProblems(dir)
  expect(found.map((problem) => [problem.message, problem.line])).toEqual([
    ['The "update" group is not a list of sets.', 8],
    ['The "draw" group is not a list of sets.', 9],
  ])
})

test('check: systems in a good order pass', async () => {
  const dir = gameWith(`set('move', []), set('catch', [], { after: 'move' })`)
  const result = await cli(dir, ['check'])
  expect(result.said).toContain('All good.')
  expect(result.code).toBe(0)
})

test('check: in one long-lived process (as `automata mcp` is), a fixed loop is no longer refused', async () => {
  const dir = gameWith(loop)
  expect((await systemProblems(dir)).map((problem) => problem.message).join('\n')).toContain('each wait for the other')
  writeGame(dir, `set('move', []), set('catch', [], { after: 'move' })`)
  expect(await systemProblems(dir)).toEqual([])
})

const twoMoves = `import { type Game, set } from '@automataframework/core'

export const game: Game<{ count: number }> = {
  init: () => ({ count: 0 }),
  update: (state) => state,
  systems: {
    update: [
      set('move', []),
      set('move', []),
    ],
  },
}
`

test('check: two sets with one name get the rename fix, at the line of the second', async () => {
  const dir = templateGame()
  writeFileSync(join(dir, 'src', 'game.ts'), twoMoves)
  expect(await systemProblems(dir)).toEqual([
    {
      file: 'src/game.ts',
      line: 9,
      message: 'Two sets in the "update" group are called "move".',
      fix: 'Give one of the two sets called "move" another name in src/game.ts.',
    },
  ])
})

test('check: two sets with one name made on one line are named at that line', async () => {
  const [found] = await systemProblems(gameWith(`set('move', []), set('move', [])`))
  expect(found?.line).toBe(6)
  expect(found?.fix).toBe('Give one of the two sets called "move" another name in src/game.ts.')
})

test('check: a set that names a missing set gets the fix naming both sets', async () => {
  const [found] = await systemProblems(gameWith(`set('move', [], { after: 'jump' })`))
  expect(found?.fix).toBe(
    'Make a set called "jump" in the "update" group, or take "jump" out of the "before" or "after" of "move", in src/game.ts.',
  )
})

test('check: the fix for two sets with one name is said once, at the end', async () => {
  const dir = templateGame()
  writeFileSync(join(dir, 'src', 'game.ts'), twoMoves)
  const result = await cli(dir, ['check'])
  expect(result.said).toContain(
    'src/game.ts, line 9: Two sets in the "update" group are called "move". Give one of the two sets called "move" another name in src/game.ts.',
  )
  expect(result.said.match(/another name/g)).toHaveLength(1)
})

test('check: the fix for a loop is said once, at the end, naming the file', async () => {
  const result = await cli(gameWith(loop), ['check'])
  expect(result.said).toContain(
    'src/game.ts, line 6: The sets "move" and "catch" in the "update" group each wait for the other, so neither can run first. Take out one "before" or "after" in src/game.ts.',
  )
  expect(result.said.match(/Take out/g)).toHaveLength(1)
  const alone = await cli(gameWith(`set('spin', [], { after: 'spin' })`), ['check'])
  expect(alone.said).toContain(
    'waits for itself, so it can never run. Take out its "before" or "after" that names "spin" in src/game.ts.',
  )
})

test('check: a set made in a file src/game.ts imports is named at that file and line', async () => {
  const dir = templateGame()
  writeFileSync(
    join(dir, 'src', 'order.ts'),
    `import { set } from '@automataframework/core'

export const order = [
  set('move', [], { after: 'catch' }),
  set('catch', [], { after: 'move' }),
]
`,
  )
  writeFileSync(
    join(dir, 'src', 'game.ts'),
    `import { type Game } from '@automataframework/core'
import { order } from './order.ts'

export const game: Game<{ count: number }> = {
  init: () => ({ count: 0 }),
  update: (state) => state,
  systems: { update: order },
}
`,
  )
  const [found] = await systemProblems(dir)
  expect(found?.file).toBe('src/order.ts')
  expect(found?.line).toBe(4)
  expect(found?.fix).toBe('Take out one "before" or "after" in src/order.ts.')
})

test('check: a folder under src/ named like a code file does not stop the check', async () => {
  const dir = gameWith(loop)
  mkdirSync(join(dir, 'src', 'levels.ts'))
  const [found] = await systemProblems(dir)
  expect(found?.file).toBe('src/game.ts')
  expect(found?.line).toBe(6)
})
