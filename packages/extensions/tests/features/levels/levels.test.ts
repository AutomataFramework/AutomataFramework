import { beforeEach, expect, test } from 'bun:test'
import {
  type Rule,
  createRuleManager,
  createRuleMemory,
  newState,
  snapshot,
  takeCheckpoint,
  takeFeedback,
} from '@automataframework/core'
import {
  type PlacesFile,
  addPlaces,
  createLevels,
  createSigns,
  levelBusy,
  reachCheckpoint,
  registerLevelActions,
  requestLevel,
  updateLevels,
  updateSigns,
  useDoor,
} from '../../../src/entries/levels.ts'
import { createLife, kill, updateLife } from '../../../src/entries/life.ts'
import { checkReplay } from '../../../../core/tests/lib/replay.ts'

const gate = { to: 'hall', arrive: 'west' }
const origin = { x: 0, y: 0 }
const lamp = { x: 9, y: 12 }
const player = () => createLife(2, { level: 'yard', position2D: origin })
beforeEach(() => {
  takeCheckpoint()
  takeFeedback()
})

test('A11: swap at +21, finish at +42 and run urgent changes first in request order', () => {
  const levels = createLevels('yard')
  expect(useDoor({ tick: 8 }, levels, gate)).toBe(true)
  const swaps: string[] = []
  for (let tick = 8; tick <= 222; tick++) {
    if (tick === 10) {
      requestLevel(levels, { to: 'one', reason: 'game' })
      requestLevel(levels, { to: 'two', reason: 'game' })
      for (const to of ['three', 'three', 'four']) requestLevel(levels, { to, reason: 'respawn', urgent: true })
      expect(levels.queue.length).toBe(4)
    }
    const next = updateLevels({ tick }, levels)
    if (next) swaps.push(`${tick}:${levels.now}`)
    if (tick <= 50) {
      expect(levelBusy(levels)).toBe(tick < 50)
      expect(levels.now).toBe(tick < 29 ? 'yard' : 'hall')
      expect(takeCheckpoint()).toBe(tick === 50)
      expect(takeFeedback()).toEqual(tick === 8 ? [{ type: 'fade', at: 8, out: 18, hold: 6, in: 18 }] : [])
    }
  }
  expect(swaps).toEqual(['29:hall', '72:three', '115:four', '158:one', '201:two'])
})

test('A12: a door stays shut through the fade and until doneAt plus 60', () => {
  const levels = createLevels('yard')
  expect(useDoor({ tick: 0 }, levels, gate)).toBe(true)
  expect(useDoor({ tick: 0 }, levels, gate)).toBe(false)
  for (let tick = 0; tick <= 102; tick++) {
    updateLevels({ tick }, levels)
    expect(useDoor({ tick }, levels, gate)).toBe(tick === 102)
  }
})

test('A13: checkpoints refuse a fade and death, including a death before the fade ends', () => {
  const levels = createLevels('yard')
  const life = player()
  useDoor({ tick: 0 }, levels, gate)
  for (let tick = 0; tick <= 42; tick++) {
    if (tick === 30) kill({ tick }, life)
    updateLevels({ tick, game: { life } }, levels)
    expect(reachCheckpoint(life, levels, lamp)).toBe(false)
    expect(takeCheckpoint()).toBe(false)
  }
  expect(life.respawn.level).toBe('yard')
})

test('A14: a door, checkpoint, death and urgent respawn replay with empty saves', () => {
  const result = checkReplay(
    {
      init: () => ({ levels: createLevels('yard'), life: player(), here: { ...origin } }),
      update(state) {
        const { life, levels } = state.game
        if (state.tick === 1) useDoor(state, levels, gate)
        if (state.tick === 44) {
          state.game.here = { ...lamp }
          reachCheckpoint(life, levels, state.game.here)
          state.game.here.x = 20
        }
        if (state.tick === 45) kill(state, life)
        if (updateLife(state, life))
          requestLevel(levels, {
            reason: 'respawn',
            urgent: true,
            to: life.respawn.level,
            position2D: life.respawn.position2D,
          })
        const swap = updateLevels(state, levels)
        if (swap?.position2D) state.game.here = { ...swap.position2D }
        return state
      },
    },
    205,
    250,
    ({ levels }) => expect(levels.change).toMatchObject({ reason: 'respawn', swapAt: 216, doneAt: 237 }),
  )
  expect(result.here).toEqual(lamp)
  expect(result.life.deaths).toBe(1)
  expect(result.levels.now).toBe('hall')
})

const room: PlacesFile = {
  id: 'yard',
  kind: 'places',
  format: 1,
  doors: [{ id: 'east', position2D: origin, ...gate }],
  checkpoints: [{ id: 'lamp', position2D: lamp }],
  signs: [
    { id: 'first', words: 'hello', repeat: 'once', position2D: origin },
    { id: 'every', words: 'again', repeat: 'always', position2D: origin, reach: 48 },
  ],
}

test('addPlaces makes named things in file order, with the default reach', () => {
  const state = newState({ init: () => ({}), update: (current) => current }, { players: 1, seed: 1 })
  addPlaces(state.world, room)
  expect(snapshot(state.world)).toEqual([
    { door: { id: 'east', ...gate }, position2D: origin },
    { savePoint: { id: 'lamp' }, position2D: lamp },
    { sign: { id: 'first', words: 'hello', repeat: 'once', reach: 48 }, position2D: origin },
    { sign: { id: 'every', words: 'again', repeat: 'always', reach: 48 }, position2D: origin },
  ])
})

test('A16: a once sign survives save and load and an always sign repeats only on reentry', () => {
  const result = checkReplay(
    {
      init: () => ({ signs: createSigns() }),
      update(state) {
        const { tick } = state
        updateSigns(state, state.game.signs, { x: tick === 0 || tick === 3 ? 49 : 48, y: 0 }, room.signs)
        expect(takeFeedback()).toEqual(
          (tick === 1 ? ['hello', 'again'] : tick === 4 ? ['again'] : []).map((words) => ({
            type: 'sign',
            words,
            at: tick,
            ticks: 180,
          })),
        )
        return state
      },
    },
    2,
    6,
    ({ signs }) => expect(signs.inside).toBe('first'),
  )
  expect(result.signs.seen).toEqual({ first: true })
})

test('registered place actions check parameters and use the current position and tick', () => {
  const rules = createRuleManager()
  const memory = createRuleMemory()
  const data = { levels: createLevels('yard'), life: player(), position2D: lamp }
  registerLevelActions(rules, () => data)
  for (const [name, params] of [
    ['levels.checkpoint', {}],
    ['signs.show', { words: 'hello', ticks: 6 }],
    ['levels.change', gate],
  ] as const) {
    rules.registerTrigger(name)
    const rule = (values: Record<string, unknown>): Rule => ({
      id: name,
      trigger: name,
      when: [],
      // oxlint-disable-next-line no-thenable -- rule actions
      then: [{ type: 'custom', name, params: values }],
    })
    expect(() => rules.addRule(rule({ bad: true }))).toThrow()
    rules.addRule(rule(params))
    rules.fire(memory, name, { tick: 7 })
  }
  expect(data.life.respawn).toEqual({ level: 'yard', position2D: lamp })
  expect(takeCheckpoint()).toBe(true)
  expect(takeFeedback()).toEqual([{ type: 'sign', words: 'hello', ticks: 6, at: 7 }])
  expect(data.levels.queue).toEqual([{ ...gate, reason: 'door' }])
})
