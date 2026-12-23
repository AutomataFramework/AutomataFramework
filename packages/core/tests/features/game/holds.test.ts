import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { expect, test } from 'bun:test'
import {
  type Game,
  type Inputs,
  hostOf,
  drawFrame,
  heldTicks,
  isDown,
  newState,
  recordRound,
  seekRound,
  set,
  step,
  stick,
  takePress,
  wasPressed,
  createRuleManager,
  createRuleMemory,
} from '../../../src/index.ts'
import { z } from 'zod'

const start = { players: 2, seed: 1 }
const input: Inputs[number] = { down: ['use'], sticks: { move: [1, 0] }, early: { use: 5 } }
const inputs = [input, input]
const idle = { down: [], sticks: {} }
test('A hold hides controls from gameplay and drawing while commands and recordings keep the originals', () => {
  const reads: Inputs[] = []
  const observe = (_: unknown, view: Inputs) => {
    reads.push(view)
  }
  const game: Game<{ held: boolean }> = {
    init: () => ({ held: false }),
    holds: (state, player) => player === 0 && state.game.held,
    command(state) {
      state.game.held = false
    },
    systems: { input: [set('input', [observe])], draw: [set('draw', [observe])] },
    update(state, view) {
      observe(state, view)
      return state
    },
  }
  const state = newState(game, start)
  const simulation = testSimulation(hostOf(state))
  step(game, state, [input, idle])
  state.game.held = true
  const sent = [{ ...input, commands: [{ name: 'close' }] }, input]
  step(game, state, sent)
  drawFrame(game, state)
  expect(state.game.held).toBe(false)
  expect(hostOf(state).now).toBe(sent)
  expect(sent[0]).toEqual({ ...input, commands: [{ name: 'close' }] })
  expect(reads.slice(-3)).toEqual(Array.from({ length: 3 }, () => [{ ...sent[0], down: [], sticks: {} }, input]))
  expect([
    isDown(simulation, 'use'),
    wasPressed(simulation, 'use'),
    heldTicks(simulation, 'use'),
    takePress(simulation, 'use'),
    stick(simulation, 'move'),
  ]).toEqual([false, false, 0, false, [0, 0]])
  expect([isDown(simulation, 'use', 1), wasPressed(simulation, 'use', 1), stick(simulation, 'move', 1)]).toEqual([
    true,
    true,
    [1, 0],
  ])
  const round = recordRound(state)
  round.note(inputs)
  step(game, state, inputs)
  round.stepped(state, false)
  expect([isDown(simulation, 'use'), wasPressed(simulation, 'use'), stick(simulation, 'move')]).toEqual([
    false,
    false,
    [1, 0],
  ])
  const saved = round.finish(state)
  step(game, state, [idle, idle])
  step(game, state, inputs)
  expect(wasPressed(simulation, 'use')).toBe(true)
  seekRound(game, saved, 3, hostOf(state))
  expect(isDown(simulation, 'use')).toBe(false)
  expect(stick(simulation, 'move')).toEqual([1, 0])
  const plain = { init: game.init, update: game.update }
  step(plain, newState(plain, start), inputs)
  expect(reads.at(-1)).toBe(inputs)
})
test('run validates custom actions before ordered execution without firing a rule', () => {
  const simulation = testSimulation()
  const manager = createRuleManager()
  const memory = createRuleMemory()
  const options = { tick: 2, trigger: 'sequence' }
  const action = { type: 'custom', name: 'note', params: { value: 1 } } as const
  expect(() => manager.run(simulation, memory, [action], options)).toThrow('Register')
  const events: string[] = []
  manager.registerAction(
    'note',
    (event) => {
      events.push(event.trigger + event.memory.qualities.count)
    },
    { value: z.number() },
  )
  expect(() => manager.run(simulation, memory, [{ ...action, params: {} }], options)).toThrow()
  manager.run(simulation, memory, [action, { type: 'setQuality', name: 'count', value: 2, order: -1 }], options)
  expect(events).toEqual(['sequence2'])
  expect(memory.fired).toEqual({})
})
