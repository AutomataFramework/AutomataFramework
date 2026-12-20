import { expect, test } from 'bun:test'
import {
  type Game,
  type Inputs,
  context,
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
  step(game, state, [input, idle])
  state.game.held = true
  const sent = [{ ...input, commands: [{ name: 'close' }] }, input]
  step(game, state, sent)
  drawFrame(game, state)
  expect(state.game.held).toBe(false)
  expect(context().now).toBe(sent)
  expect(sent[0]).toEqual({ ...input, commands: [{ name: 'close' }] })
  expect(reads.slice(-3)).toEqual(Array.from({ length: 3 }, () => [{ ...sent[0], down: [], sticks: {} }, input]))
  expect([isDown('use'), wasPressed('use'), heldTicks('use'), takePress('use'), stick('move')]).toEqual([
    false,
    false,
    0,
    false,
    [0, 0],
  ])
  expect([isDown('use', 1), wasPressed('use', 1), stick('move', 1)]).toEqual([true, true, [1, 0]])
  const round = recordRound(state)
  round.note(inputs)
  step(game, state, inputs)
  round.stepped(state, false)
  expect([isDown('use'), wasPressed('use'), stick('move')]).toEqual([false, false, [1, 0]])
  const saved = round.finish(state)
  step(game, state, [idle, idle])
  step(game, state, inputs)
  expect(wasPressed('use')).toBe(true)
  seekRound(game, saved, 3)
  expect(isDown('use')).toBe(false)
  expect(stick('move')).toEqual([1, 0])
  const plain = { init: game.init, update: game.update }
  step(plain, newState(plain, start), inputs)
  expect(reads.at(-1)).toBe(inputs)
})
test('run validates custom actions before ordered execution without firing a rule', () => {
  const manager = createRuleManager()
  const memory = createRuleMemory()
  const options = { tick: 2, trigger: 'sequence' }
  const action = { type: 'custom', name: 'note', params: { value: 1 } } as const
  expect(() => manager.run(memory, [action], options)).toThrow('Register')
  const events: string[] = []
  manager.registerAction(
    'note',
    (event) => {
      events.push(event.trigger + event.memory.qualities.count)
    },
    { value: z.number() },
  )
  expect(() => manager.run(memory, [{ ...action, params: {} }], options)).toThrow()
  manager.run(memory, [action, { type: 'setQuality', name: 'count', value: 2, order: -1 }], options)
  expect(events).toEqual(['sequence2'])
  expect(memory.fired).toEqual({})
})
