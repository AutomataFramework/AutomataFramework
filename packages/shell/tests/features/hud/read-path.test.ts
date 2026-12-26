import survival, { runScore } from '../../../../../tests/fixtures/external-extension/index.ts'
import { expect, test } from 'bun:test'
import {
  createSimulation,
  defineGame,
  drawFrame,
  engineFor,
  openRenderer,
  shared,
  sharedAtom,
} from '@automataframework/core'
import type { Hud } from '../../../src/formats/screen-schemas.ts'
import { hudBinding, readPath, readsGame, valuesOf } from '../../../src/hud/read-path.ts'

test('a path reads a value from the game state as text', () => {
  const state = { game: { score: 12, name: 'x', nested: { a: true } } }
  expect(readPath(state, 'game.score')).toBe('12')
  expect(readPath(state, 'game.nested.a')).toBe('true')
})

test('a missing value, a whole object or a path through nothing is empty text', () => {
  const state = { game: { score: 12, nested: {} } }
  expect(readPath(state, 'game.nope')).toBe('')
  expect(readPath(state, 'game.nested')).toBe('')
  expect(readPath(state, 'game.score.deeper')).toBe('')
  expect(readPath(null, 'game.score')).toBe('')
})

test('A28: bars accept a fraction, a fixed total or a changing total from the game', () => {
  const bar = { type: 'bar', where: 'top-left', label: 'health', shows: 'now', temporary: true } as const
  const path = { ...bar, of: 'game.max' }
  expect(readsGame(path)).toBe(true)
  expect(valuesOf([bar, { ...bar, of: 2 }, path], { now: 0.5, game: { max: 4 } })).toEqual(['0.5', '0.25', '0.125'])
  expect(valuesOf([path], { now: 0.5, game: { max: 0 } })).toEqual(['0'])
})

test('G16: a game gap refreshes even when the message name stays the same', () => {
  const item = {
    type: 'text',
    where: 'top',
    label: 'goal',
    shows: 'task',
    as: 'words',
    gaps: { count: 'game.amount' },
  } as const
  expect(readsGame(item)).toBe(true)
  const values = (amount: number | string) => valuesOf([item], { task: 'bring', game: { amount } })
  expect(values(12500)).not.toEqual(values('12500'))
  expect(values(12500)).not.toEqual(values(12501))
  expect(valuesOf([item], { task: '' })).toEqual([''])
})

test('HUD store paths repaint on notice and plain paths compare after each frame', async () => {
  const score = sharedAtom('score', 0)
  const level = shared('level', { total: 4 })
  const { plan, content } = await engineFor(defineGame({ shared: [score, level] })).build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const item = { type: 'bar', where: 'top-left', label: 'score', shows: 'game.score' } as const
  const hud: Hud = { kind: 'hud', id: 'play', format: 2, items: [item] }
  const values: string[] = []
  let active = hud
  const bind = hudBinding(() => values.push(valuesOf(active.items, simulation.state)[0]!))
  bind(active, simulation)
  simulation.shared(score).set(1)
  simulation.shared(score).set(2)
  expect(values).toEqual(['0'])
  drawFrame(simulation, renderer)
  bind(active, simulation)
  expect(values).toEqual(['0', '2'])
  active = { ...hud, items: [{ ...item, of: 'game.level.total' }] }
  bind(active, simulation)
  simulation.shared(level).total = 8
  bind(active, simulation)
  expect(values).toEqual(['0', '2', '0.5', '0.25'])
  bind(undefined, undefined)
  simulation.shared(score).set(3)
  drawFrame(simulation, renderer)
  expect(values.at(-1)).toBe('0.25')
})

test('an outside module store repaints a game path once on notice', async () => {
  const { plan, content } = await engineFor(defineGame({ modules: [survival] })).build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const hud: Hud = {
    kind: 'hud',
    id: 'play',
    format: 2,
    items: [{ type: 'text', where: 'top-left', label: 'stars', shows: 'game.score:run.points' }],
  }
  const values: string[] = []
  const bind = hudBinding(() => values.push(valuesOf(hud.items, simulation.state)[0]!))
  bind(hud, simulation)
  simulation.shared(runScore).setKey('points', 9)
  expect(values).toEqual(['0'])
  drawFrame(simulation, renderer)
  bind(hud, simulation)
  expect(values).toEqual(['0', '9'])
  bind(undefined, undefined)
})
