import { testSimulation } from '../../../../../tests/lib/simulation.ts'
import { test, expect } from 'bun:test'
import { createContext, provide } from '@automataframework/core'
import { cameras3D, readLook3D, lookTurns3D } from '../../../src/scene.ts'
test('recorded channels use the requested action and player', () => {
  const game = createContext()
  const simulation = testSimulation(game)
  game.seen = [
    { down: [], sticks: { look: [1, 0], 'look-mouse': [2, 3], 'look-drag': [4, 5] } },
    { down: [], sticks: { turn: [6, 7] } },
  ]
  provide(game, () => {
    expect(readLook3D(simulation)).toEqual({ stick: { x: 1, y: 0 }, mouse: { x: 2, y: 3 }, drag: { x: 4, y: 5 } })
    expect(readLook3D(simulation, { mouse: 'turn' }, 1).mouse).toEqual({ x: 6, y: 7 })
  })
})
test('only the stick eases and all three channels flip vertically', () => {
  const speed = { x: 0, y: 0 }
  const { look } = cameras3D()
  const turn = (x: number, y = 0, seconds = 1, flipVertical = false) =>
    lookTurns3D(
      speed,
      { stick: { x, y }, mouse: { x: 1, y: -1 }, drag: { x: 1, y: -1 } },
      { ...look, flipVertical },
      seconds,
    )
  expect(turn(0.25).stick.x).toBe(0)
  expect(turn(1).stick.x).toBe(180)
  expect(turn(0, 0, 0.1).stick.x).toBe(6)
  turn(0)
  expect(turn(1, 0, 0.1).stick.x).toBe(9)
  expect(turn(0, -1)).toEqual({ stick: { x: 0, y: 120 }, mouse: { x: 25, y: 25 }, drag: { x: 40, y: 40 } })
  expect(turn(0, -1, 1, true)).toEqual({ stick: { x: 0, y: -120 }, mouse: { x: 25, y: -25 }, drag: { x: 40, y: -40 } })
})
