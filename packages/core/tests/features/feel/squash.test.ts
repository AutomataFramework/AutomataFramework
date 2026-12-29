import { test, expect } from 'bun:test'
import {
  cameraShake,
  createFeel,
  createSimulation,
  defineGame,
  engineFor,
  feelShake,
  feelTarget,
  openRenderer,
  secondOrderCeiling,
  secondOrderState,
  secondOrderStep,
  secondsFromTicks,
  shared,
  stepSecondOrder,
} from '../../../src/index.ts'
import { displayOf } from '../../../src/feel/display.ts'
import { squashResponses } from '../../../src/feel/squash.ts'

test('a six-tick squash rings at the ceiling without softening', () => {
  const seconds = secondsFromTicks(1)
  const frequency = secondOrderCeiling(0.45, seconds)
  const settings = { frequency, dampingRatio: 0.45 }
  const rate = 2 * Math.PI * frequency
  expect(secondOrderStep(settings, seconds).stableK2).toBe(1 / (rate * rate))
  const responses = squashResponses()
  responses.hit('guard', {}, 0, 1, 6)
  let expected = { ...secondOrderState(), value: 1 }
  for (let tick = 1; tick <= 6; tick++) {
    expected = stepSecondOrder(expected, 0, settings, seconds)
    expect(responses.draw(tick).next().value?.state).toEqual(expected)
  }
})

const advance = (state: ReturnType<typeof secondOrderState>) =>
  stepSecondOrder(state, 0, { frequency: 1.5 / secondsFromTicks(24), dampingRatio: 0.45 }, secondsFromTicks(1))

test('overlapping hits preserve velocity, stack once per tick and clear on rewind', async () => {
  const yard = shared('yard', { guard: { x: 4, y: 5 }, gate: { x: 2, y: 1 } })
  const game = defineGame({ modules: [createFeel()], shared: [yard] })
  const { plan, content } = await engineFor(game).build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 7 })
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const { guard, gate } = simulation.shared(yard)
  let tick = 0
  const display = displayOf(simulation, () => tick)
  const hit = (target: string, amount: number) =>
    display.stretch({ id: 'hit', event: 'hit', squash: { amount, ticks: 24 } }, { target }, 0)
  const draw = () => {
    display.prepare(renderer)
    return feelTarget(renderer, guard)?.squash
  }
  hit('yard.guard', 0.3)
  hit('yard.gate', 0.9)
  hit('yard.gate', 0.4)
  expect(draw()).toBe(0.3)
  expect(feelTarget(renderer, gate)?.squash).toBe(1)
  let expected = { ...secondOrderState(), value: 0.3 }
  tick = 2
  expected = advance(advance(expected))
  hit('yard.guard', 0.25)
  expected.value += 0.25
  expect(draw()).toBe(expected.value)
  expect(draw()).toBe(expected.value)
  tick++
  expected = advance(expected)
  expect(draw()).toBe(expected.value)
  tick += 8
  for (let count = 0; count < 8; count++) expected = advance(expected)
  expect(draw()).toBe(expected.value)
  tick += 9
  expect(draw()).toBeUndefined()
  hit('yard.guard', 0.4)
  display.impulse(0.75, 42)
  display.kick(1, { x: 1, y: 0 })
  expect(draw()).toBe(0.4)
  expect(cameraShake(renderer)).toBeDefined()
  const legacy = feelShake(renderer)
  display.kick(0.5, { x: 0, y: 1 })
  draw()
  expect(feelShake(renderer)).toBe(legacy)
  display.rewind()
  expect(draw()).toBeUndefined()
  expect(cameraShake(renderer)).toBeUndefined()
  expect(feelShake(renderer)).toBeUndefined()
  renderer.destroy()
})
