import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { beforeEach, expect, test } from 'bun:test'
import {
  type WrittenRule,
  createEngine,
  createSimulation,
  drawFrame,
  openRenderer,
  step,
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
  const queueSimulation = testSimulation()

  takeCheckpoint(queueSimulation)
  takeFeedback(queueSimulation)
})

test('A11: swap at +21, finish at +42 and run urgent changes first in request order', () => {
  const simulation = testSimulation()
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
    const next = updateLevels(simulation, { tick }, levels)
    if (next) swaps.push(`${tick}:${levels.now}`)
    if (tick <= 50) {
      expect(levelBusy(levels)).toBe(tick < 50)
      expect(levels.now).toBe(tick < 29 ? 'yard' : 'hall')
      expect(takeCheckpoint(simulation)).toBe(tick === 50)
      expect(takeFeedback(simulation)).toEqual(tick === 8 ? [{ type: 'fade', at: 8, out: 18, hold: 6, in: 18 }] : [])
    }
  }
  expect(swaps).toEqual(['29:hall', '72:three', '115:four', '158:one', '201:two'])
})

test('A12: a door stays shut through the fade and until doneAt plus 60', () => {
  const levels = createLevels('yard')
  expect(useDoor({ tick: 0 }, levels, gate)).toBe(true)
  expect(useDoor({ tick: 0 }, levels, gate)).toBe(false)
  for (let tick = 0; tick <= 102; tick++) {
    updateLevels(testSimulation(), { tick }, levels)
    expect(useDoor({ tick }, levels, gate)).toBe(tick === 102)
  }
})

test('A13: checkpoints refuse a fade and death, including a death before the fade ends', () => {
  const simulation = testSimulation()
  const levels = createLevels('yard')
  const life = player()
  useDoor({ tick: 0 }, levels, gate)
  for (let tick = 0; tick <= 42; tick++) {
    if (tick === 30) kill(simulation, { tick }, life)
    updateLevels(simulation, { tick, game: { life } }, levels)
    expect(reachCheckpoint(simulation, life, levels, lamp)).toBe(false)
    expect(takeCheckpoint(simulation)).toBe(false)
  }
  expect(life.respawn.level).toBe('yard')
})

test('A14: a door, checkpoint, death and urgent respawn replay with empty saves', () => {
  const result = checkReplay(
    {
      init: () => ({ levels: createLevels('yard'), life: player(), here: { ...origin } }),
      update(state, _inputs, simulation) {
        const { life, levels } = state.game
        if (state.tick === 1) useDoor(state, levels, gate)
        if (state.tick === 44) {
          state.game.here = { ...lamp }
          reachCheckpoint(simulation, life, levels, state.game.here)
          state.game.here.x = 20
        }
        if (state.tick === 45) kill(simulation, state, life)
        if (updateLife(simulation, state, life))
          requestLevel(levels, {
            reason: 'respawn',
            urgent: true,
            to: life.respawn.level,
            position2D: life.respawn.position2D,
          })
        const swap = updateLevels(simulation, state, levels)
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
      update(state, _inputs, simulation) {
        const { tick } = state
        updateSigns(simulation, state, state.game.signs, { x: tick === 0 || tick === 3 ? 49 : 48, y: 0 }, room.signs)
        return state
      },
    },
    2,
    6,
    ({ signs }) => expect(signs.inside).toBe('first'),
    (from, until, simulation) => {
      const expected = [
        { words: 'hello', at: 1 },
        { words: 'again', at: 1 },
        { words: 'again', at: 4 },
      ].filter(({ at }) => at >= from && at < until)
      expect(takeFeedback(simulation)).toEqual(
        expected.map(({ words, at }) => ({ words, at, type: 'sign', ticks: 180 })),
      )
    },
  )
  expect(result.signs.seen).toEqual({ first: true })
})

test('registered place actions check parameters and use the current position and tick', () => {
  const simulation = testSimulation()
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
    const rule = (values: Record<string, unknown>): WrittenRule => ({
      id: name,
      trigger: name,
      when: [],
      // oxlint-disable-next-line no-thenable -- rule actions
      then: [{ type: 'custom', name, params: values }],
    })
    expect(() => rules.addRule(rule({ bad: true }))).toThrow()
    rules.addRule(rule(params))
    rules.fire(simulation, memory, name, { tick: 7 })
  }
  expect(data.life.respawn).toEqual({ level: 'yard', position2D: lamp })
  expect(takeCheckpoint(simulation)).toBe(true)
  expect(takeFeedback(simulation)).toEqual([{ type: 'sign', words: 'hello', ticks: 6, at: 7 }])
  expect(data.levels.queue).toEqual([{ ...gate, reason: 'door' }])
})

const readPosition = (point: { x: number }) => point.x

test('a door crossing and a respawn cut the motion of the same player for one tick', async () => {
  const life = player()
  const levels = createLevels('yard')
  const point = { x: 0 }
  const frames: number[] = []
  const { plan, content } = await createEngine()
    .systems({
      onTick: [
        (simulation) => {
          const { state } = simulation
          point.x += 2
          if (state.tick === 1) {
            useDoor(state, levels, gate)
            if (updateLevels(simulation, state, levels, { outTicks: 0, holdTicks: 0, inTicks: 0, doorWaitTicks: 0 }))
              point.x = 100
          }
          if (state.tick === 3) {
            life.health.now = 0
            if (updateLife(simulation, state, life)) point.x = 0
          }
        },
      ],
      onPrepare: [
        (_view, renderer) => {
          const from = renderer.previous(point, readPosition) ?? point.x
          frames.push(from + renderer.tickProgress * (point.x - from))
        },
      ],
    })
    .build()
  const simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  drawFrame(simulation, renderer)
  for (let tick = 0; tick < 5; tick++) {
    renderer.beforeTick(simulation)
    step(simulation, [])
    drawFrame(simulation, renderer, 0, 0.5)
  }
  expect(frames).toEqual([0, 1, 100, 101, 0, 1])
  plan.destroy()
})
