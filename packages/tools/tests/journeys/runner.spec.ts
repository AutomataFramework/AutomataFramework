import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { enterPlay, openAt } from '../../src/game-browser/enter.ts'
import { openGame, type GameWindow } from '../../src/game-browser/open.ts'
import { play } from '../../src/play-commands/play.ts'
import { builtTemplate, handBuiltGame } from '../lib/built-game.ts'
import { cli } from '../lib/tools.ts'

const env = { AUTOMATA_CHROMIUM: process.env['AUTOMATA_CHROMIUM'] }
function state(cwd: string, from: object) {
  mkdirSync(join(cwd, 'tests/states'), { recursive: true })
  writeFileSync(
    join(cwd, 'tests/states/walk.json'),
    JSON.stringify({
      format: 1,
      kind: 'testState',
      id: 'walk',
      label: 'Walk',
      from,
    }),
  )
}

function picture(cwd: string, file: string) {
  const bytes = readFileSync(join(cwd, file))
  expect(bytes.subarray(1, 4).toString()).toBe('PNG')
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
}

test('the phone and computer replay the same first 13 ticks of the 2D starter', async () => {
  const cwd = await builtTemplate()
  const seed = 7319
  const inputs = '[[25,{"sticks":{"move":[1,0]}}]]'
  const recorded = await cli(cwd, ['record', '--name', 'right', '--seed', String(seed), '--inputs', inputs])
  expect(recorded.code, recorded.said).toBe(0)
  state(cwd, { play: 'right', tick: 13 })
  const result = await cli(cwd, ['shot', '--size', 'tablet', '--sizes', 'phone,computer', '--state', 'walk'], env)
  expect(result.code, result.said).toBe(0)
  expect(picture(cwd, 'shots/phone-13.png')).toEqual([750, 1334])
  expect(picture(cwd, 'shots/computer-13.png')).toEqual([1440, 900])
  const headless = await play.run({ state: 'walk', seed: 1, players: 1 }, { cwd, env, say() {} })
  if (!headless.ok) throw Error(JSON.stringify(headless.problems))
  const opened = await openGame(cwd, env, () => {}, { size: 'phone', seed })
  try {
    const runs = JSON.parse(readFileSync(join(cwd, 'plays/right.json'), 'utf8')).runs
    expect(await openAt(opened, { runs, tick: 13 })).toEqual({ tick: 13, seed })
    const hash = await opened.page.evaluate(() => (window as unknown as GameWindow)['__automata'].hash())
    expect(hash).toBe(headless.value.hash)
  } finally {
    await opened.close()
  }
})

test('shot reports the draw error and missing file after saving the picture', async () => {
  const cwd = await builtTemplate({
    'src/game.ts': `import { module2D } from '@automataframework/2d'
import { defineGame } from '@automataframework/core'
function draw() {
  void fetch('missing-picture.png')
  throw Error('The yard could not draw')
}
export const game = defineGame({ modules: [module2D()], systems: { onPrepare: [draw] } })`,
  })
  const result = await cli(cwd, ['shot'], env)
  expect(result.code, result.said).toBe(1)
  expect(result.said).toContain('The yard could not draw')
  expect(result.said).toContain('missing-picture.png')
  expect(picture(cwd, 'shots/phone-0.png')).toEqual([750, 1334])
})

test('shot enters play from title through begin without flags', async () => {
  const cwd = await builtTemplate()
  const path = join(cwd, 'dist/screens/flow.json')
  const flow = JSON.parse(readFileSync(path, 'utf8'))
  flow.start = 'title'
  flow.screens.title = { screen: 'menu', on: { loop: 'title', begin: 'play' } }
  writeFileSync(path, JSON.stringify(flow))
  const result = await cli(cwd, ['shot'], env)
  expect(result.code, result.said).toBe(0)
  const opened = await openGame(cwd, env, () => {}, { size: 'computer' })
  try {
    expect(await enterPlay(opened, opened.flow)).toContain('begin')
  } finally {
    await opened.close()
  }
  expect(picture(cwd, 'shots/phone-0.png')).toEqual([750, 1334])
})

test('a stale build fails the input hash check after the picture is saved', async () => {
  const cwd = await builtTemplate()
  const path = join(cwd, 'dist/content/yard.json')
  const yard = JSON.parse(readFileSync(path, 'utf8'))
  yard.objects[0].position2D.x += 10
  writeFileSync(path, JSON.stringify(yard))
  const result = await cli(cwd, ['shot', '--inputs', '[[5,{}]]', '--seed', '314', '--output', 'proof'], env)
  expect(result.code, result.said).toBe(1)
  expect(result.said).toContain('Hash mismatch at tick 5')
  expect(picture(cwd, 'proof/phone-5.png')).toEqual([750, 1334])
})

test('browser states preserve idle command ticks and reject saves before opening them', async () => {
  const cwd = await builtTemplate()
  state(cwd, { start: { players: 1, seed: 19 }, commands: [{ tick: 4, command: { name: 'jump' } }] })
  const result = await cli(cwd, ['shot', '--state', 'walk'], env)
  expect(result.code, result.said).toBe(0)
  expect(picture(cwd, 'shots/phone-5.png')).toEqual([750, 1334])
  state(cwd, { save: 'absent', version: 1 })
  const saved = await cli(cwd, ['shot', '--state', 'walk'], env)
  expect(saved.code).toBe(1)
  expect(saved.said).toContain('save screen')
})

test('route and search reach the nested game and warnings fold without hiding errors', async () => {
  const cwd = handBuiltGame()
  const folder = join(cwd, 'dist/yard')
  mkdirSync(folder)
  writeFileSync(
    join(folder, 'index.html'),
    `<script>
    window.__automata = { ready: true, state: () => ({ tick: 1 }) }
    for (let i = 0; i < 25; i++) console.warn(String(i))
    console.warn(location.search)
    console.warn(location.search)
  </script>`,
  )
  const opened = await openGame(cwd, env, () => {}, { size: 'tablet', route: '/yard/', search: 'mode=proof' })
  try {
    expect(opened.problems()).toHaveLength(20)
    expect(opened.problems()[0]).toMatchObject({ message: '?mode=proof', level: 'warning', count: 2 })
    expect(opened.errors()).toEqual([])
    await opened.page.evaluate(() => console.error('Late error'))
    expect(opened.errors()).toContainEqual({ message: 'Late error', file: '', line: 0, fix: '' })
  } finally {
    await opened.close()
  }
  writeFileSync(join(folder, 'index.html'), '<div data-automata="box" role="alert">Broken game file</div>')
  const result = await cli(cwd, ['smooth', '--route', '/yard/'], env)
  expect(result.code).toBe(1)
  expect(result.said).toContain('Broken game file')
})

test('all sizes replay a named recording in the selected output folder', async () => {
  const cwd = await builtTemplate()
  const kept = await cli(cwd, ['record', '--name', 'idle', '--seed', '82', '--inputs', '[[7,{}]]'])
  expect(kept.code, kept.said).toBe(0)
  const result = await cli(cwd, ['shot', '--play', 'idle', '--sizes', 'all', '--output', 'captures'], env)
  expect(result.code, result.said).toBe(0)
  expect(picture(cwd, 'captures/phone-7.png')).toEqual([750, 1334])
  expect(picture(cwd, 'captures/tablet-7.png')).toEqual([1640, 2360])
  expect(picture(cwd, 'captures/computer-7.png')).toEqual([1440, 900])
})
