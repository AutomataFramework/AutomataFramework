import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  type Game,
  type Target,
  type Vector2D,
  distanceSquared2D,
  hashState,
  pickTarget,
  pullPickup2D,
  recordPlay,
  replayPlay,
  restoreState,
  serialize,
  step,
} from '../../../src/index.ts'

const from = { x: 0, y: 0 }
const east = { x: 3, y: 0 }
const none = { id: null, until: 0 }
const thing = (id: number, x: number, y = 0) => ({ id, position2D: { x, y } })

test('A6: facing includes 45 degrees, then distance and lower id decide', () => {
  const pick = (...things: ReturnType<typeof thing>[]) =>
    pickTarget({ tick: 0 }, none, from, east, things, { reach: 5 }).id
  expect(pick(thing(1, -1), thing(2, 3, 3))).toBe(2)
  expect(pick(thing(1, -1), thing(2, 3, 4))).toBe(1)
  expect(pick(thing(1, -3), thing(2, -1))).toBe(2)
  expect(pick(thing(4, 0, 3), thing(1, -3))).toBe(1)
  expect(pick(thing(4, 5), thing(1, 6))).toBe(4)
  expect(pick(thing(1, 6))).toBeNull()
  expect(pick(thing(1, 0), thing(2, 5))).toBe(2)
  expect(distanceSquared2D({ x: -2, y: 1 }, { x: 1, y: 5 })).toBe(25)
})

test('A6: walking between targets holds for 12 ticks unless the choice leaves reach', () => {
  const pair = [thing(1, -2), thing(2, 2)]
  let target: Target = none
  for (let tick = 0; tick <= 24; tick++) {
    const x = tick === 0 || tick > 12 ? -1 : 1
    target = pickTarget({ tick }, target, { x, y: 0 }, from, pair)
    expect(target.id).toBe(tick < 12 || tick === 24 ? 1 : 2)
  }
  expect(pickTarget({ tick: 25 }, target, east, east, pair, { reach: 2, holdTicks: 60 })).toEqual({ id: 2, until: 85 })
  expect(pickTarget({ tick: 25 }, target, from, east, [])).toEqual(none)
})

const pull = { pullReach: 5, takeReach: 1, speed: 1 }
test('A7: outside by one pixel stays still, the boundary pulls and a large step stops at the player', () => {
  const pickup = { x: 6, y: 0 }
  expect(pullPickup2D(pickup, from, pull)).toBe('idle')
  expect(pickup).toEqual({ x: 6, y: 0 })
  pickup.x = 5
  expect(pullPickup2D(pickup, from, pull)).toBe('pulled')
  expect(pickup.x).toBe(4)
  expect(pullPickup2D(pickup, from, { ...pull, speed: 10 })).toBe('taken')
  expect(pickup).toEqual(from)
})

test('A7: a pickup is taken on the same tick in play, replay and after loading mid-pull', () => {
  const game: Game<{ pickup: Vector2D | null; collected: number[]; target: Target }> = {
    init: () => ({ pickup: { x: 4, y: 0 }, collected: [], target: none }),
    update(state) {
      const data = state.game
      data.target = pickTarget(state, data.target, from, east, [thing(1, -1), thing(2, 2)])
      if (data.pickup && pullPickup2D(data.pickup, from, pull) === 'taken') {
        data.collected.push(state.tick)
        data.pickup = null
      }
      return state
    },
  }
  const recording = recordPlay(game, { players: 1, seed: 7 })
  const inputs = [{ down: [], sticks: {} }]
  const saved = structuredClone(serialize(recording.push(inputs)))
  for (let tick = 1; tick < 6; tick++) recording.push(inputs)
  const play = recording.finish()
  const replay = replayPlay(game, play)
  expect(replay.same).toBe(true)
  expect(replay.state.game.collected).toEqual([2])
  const loaded = restoreState(saved)
  if (!loaded.ok) throw new Error(loaded.missing)
  let state = loaded.state
  while (state.tick < play.end.tick) state = step(game, state, inputs)
  expect(hashState(state)).toBe(play.end.hash)
})

test('reach uses only deterministic maths', () => {
  const folder = join(import.meta.dir, '../../../src/features/reach')
  for (const file of readdirSync(folder))
    expect(readFileSync(join(folder, file), 'utf8')).not.toMatch(/Math\.(hypot|a?sin|a?cos|a?tan|pow)/)
})
