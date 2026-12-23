// Criterion 14: the "move a shape" example is under 15 lines, and it is a real game: it moves.
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createSimulation, engineFor, step } from '@automataframework/core'
import { game } from './fixtures/move-a-shape.ts'

test('the move a shape game is under 15 lines', () => {
  const lines = readFileSync(new URL('./fixtures/move-a-shape.ts', import.meta.url), 'utf8')
    .trimEnd()
    .split('\n')
  expect(lines.length).toBeLessThan(15)
})

test('holding right moves the shape right and nothing else', async () => {
  const { plan, content } = await engineFor(game).build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  for (let i = 0; i < 10; i += 1) step(simulation, [{ down: [], sticks: { move: [1, 0] } }])
  expect(simulation.game).toEqual({ x: 40, y: 20 })
})
