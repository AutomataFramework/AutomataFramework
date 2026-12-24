import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Life,
  createLife,
  heal,
  health,
  hurt,
  isDead,
  keepDeaths,
  kill,
  lifeSettings,
  registerLifeActions,
  updateLife,
} from '../../../src/entries/life.ts'
import {
  type WrittenRule,
  createRuleManager,
  createRuleMemory,
  newState,
  takeFeedback,
  snapshot,
} from '@automataframework/core'
import { checkReplay } from '../../../../core/tests/lib/replay.ts'

const start = () => createLife(4, { level: 'yard', position2D: { x: 2, y: 5 } })

test('A8: hits change neither health nor feedback during safety and land at tick 60', () => {
  const simulation = testSimulation()
  const life = start()
  takeFeedback(simulation)
  expect(hurt(simulation, { tick: 0 }, life, 1)).toBe('hurt')
  expect(takeFeedback(simulation)).toEqual([
    { type: 'hud', name: 'hit' },
    { type: 'shake', strength: 0.25 },
    { type: 'flash', strength: 0.25 },
    { type: 'rumble', strength: 0.25, milliseconds: 200 },
  ])
  const before = structuredClone(life)
  for (let tick = 0; tick < 60; tick++) expect(hurt(simulation, { tick }, life, 8)).toBe('safe')
  expect(life).toEqual(before)
  expect(takeFeedback(simulation)).toEqual([])
  expect(hurt(simulation, { tick: 60 }, life, 1)).toBe('hurt')
  expect(life.health.now).toBe(2)
})

test('A9: healing waits 180 ticks after each hit and adds one every 60 ticks up to full', () => {
  const simulation = testSimulation()
  const life = start()
  hurt(simulation, { tick: 0 }, life, 3)
  for (let tick = 0; tick <= 600; tick++) {
    if (tick === 220) hurt(simulation, { tick }, life, 1)
    updateLife(simulation, { tick }, life)
    const beforeSecond = tick < 180 ? 1 : 2
    const afterSecond = tick < 400 ? 1 : Math.min(4, 2 + Math.floor((tick - 400) / 60))
    expect(life.health.now).toBe(tick < 220 ? beforeSecond : afterSecond)
  }
  expect(life.health.healAt).toBe(0)
})

test('A10: a fatal hit counts once and respawns once after 150 ticks with safety', () => {
  const simulation = testSimulation()
  const life = start()
  takeFeedback(simulation)
  expect(hurt(simulation, { tick: 7 }, life, 7)).toBe('died')
  expect(isDead(life)).toBe(true)
  expect(life.deadUntil).toBe(157)
  expect(hurt(simulation, { tick: 8 }, life, 1)).toBe('safe')
  kill(simulation, { tick: 9 }, life)
  heal(simulation, life, 4)
  expect(life.health.now).toBe(0)
  expect(life.deaths).toBe(1)
  expect(takeFeedback(simulation)).toEqual([
    { type: 'hud', name: 'hit' },
    { type: 'shake', strength: 1 },
    { type: 'flash', strength: 1 },
    { type: 'rumble', strength: 1, milliseconds: 200 },
    { type: 'death', at: 7, ticks: 150 },
    { type: 'shake', strength: 1 },
    { type: 'rumble', strength: 1, milliseconds: 400 },
  ])
  for (let tick = 7; tick <= 158; tick++)
    expect(updateLife(simulation, { tick }, life)).toBe(tick === 157 ? 'respawn' : null)
  expect(life.health.now).toBe(4)
  expect(isDead(life)).toBe(false)
  expect(hurt(simulation, { tick: 216 }, life, 1)).toBe('safe')
  expect(hurt(simulation, { tick: 217 }, life, 1)).toBe('hurt')
  const checkpoint = start()
  keepDeaths(checkpoint, life)
  expect(checkpoint).toEqual({ ...start(), deaths: 1 })
})

test('life actions validate on registration of rules and read the current subject', () => {
  const rules = createRuleManager<Life>()
  registerLifeActions(rules, ({ subject }) => {
    if (!subject) throw new Error('Missing player')
    return subject
  })
  const memory = createRuleMemory()
  const player = start()
  for (const [name, params, now] of [
    ['life.hurt', { amount: 2 }, 2],
    ['life.heal', { amount: 1 }, 3],
    ['life.kill', {}, 0],
  ] as const) {
    rules.registerTrigger(name)
    const rule = (data: Record<string, unknown>): WrittenRule => ({
      id: name,
      trigger: name,
      when: [],
      // oxlint-disable-next-line no-thenable -- rule actions
      then: [{ type: 'custom', name, params: data }],
    })
    expect(() => rules.addRule(rule({ amount: -1 }))).toThrow()
    rules.addRule(rule(params))
    rules.fire(testSimulation(), memory, name, { tick: 2, subject: player })
    expect(player.health.now).toBe(now)
  }
})

test('A10: a save during death and a replay give the same respawn tick', () => {
  const game = checkReplay(
    {
      init: () => ({ life: start(), respawned: 0 }),
      update(state, _inputs, simulation) {
        if (state.tick === 10) kill(simulation, state, state.game.life)
        if (updateLife(simulation, state, state.game.life)) state.game.respawned = state.tick
        return state
      },
    },
    80,
    220,
    ({ life }) => expect(life.deadUntil).toBe(160),
  )
  expect(game.respawned).toBe(160)
})

test('custom healing and death durations use game ticks and health stays whole', () => {
  const simulation = testSimulation()
  const life = start()
  const settings = { ...lifeSettings, healAfterTicks: 2, healBy: 2, deathTicks: 3 }
  expect(() => hurt(simulation, { tick: 0 }, life, 0.5)).toThrow()
  hurt(simulation, { tick: 0 }, life, 3, settings)
  updateLife(simulation, { tick: 2 }, life, settings)
  expect(life.health.now).toBe(3)
  kill(simulation, { tick: 3 }, life, settings)
  expect(updateLife(simulation, { tick: 6 }, life, settings)).toBe('respawn')
})

test('the health trait saves the same four fields as player health', () => {
  const life = start()
  hurt(testSimulation(), { tick: 7 }, life, 1)
  const state = newState({ init: () => ({}), update: (current) => current }, { players: 1, seed: 1 })
  state.world.spawn(health(life.health))
  expect(snapshot(state.world)).toEqual([{ health: { now: 3, most: 4, safeUntil: 67, healAt: 187 } }])
})

test.each([0, -1, 0.5])('invalid amount %s fails even during safety and death', (amount) => {
  const life = start()
  hurt(testSimulation(), { tick: 0 }, life, 1)
  expect(() => hurt(testSimulation(), { tick: 1 }, life, amount)).toThrow(RangeError)
  expect(() => heal(testSimulation(), life, amount)).toThrow(RangeError)
  kill(testSimulation(), { tick: 1 }, life)
  expect(() => hurt(testSimulation(), { tick: 2 }, life, amount)).toThrow(RangeError)
  expect(() => heal(testSimulation(), life, amount)).toThrow(RangeError)
})

test('HUD: life sends one event for a real change', () => {
  const simulation = testSimulation()
  takeFeedback(simulation)
  const life = start()
  hurt(simulation, { tick: 0 }, life, 1)
  takeFeedback(simulation)
  heal(simulation, life, 1)
  heal(simulation, life, 1)
  expect(takeFeedback(simulation)).toEqual([{ type: 'hud', name: 'heal' }])
})
