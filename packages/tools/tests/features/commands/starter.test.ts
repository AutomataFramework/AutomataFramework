// FI-2 (full integration spec, "Then, in order", 1): the starter's 2D game is built the way a real game is. Its two
// squares and how many yellow ones were reached are one shared thing called `yard`, and the places come from the scene file. Played through the tools with no screen, it walks the white square onto each yellow one and wins.
import { expect, test } from 'bun:test'
import { mcp, templateGame } from '../../lib/tools.ts'

type Point = { x: number; y: number }
type Yard = { player: Point & { speed: number }; coin: Point; reached: number }
type Played = { state: { outcome: string | null; game: { yard: Yard } } }

/** Right along the top, down the right side, then left along the bottom: the three yellow squares, in order. */
const allThree = [
  [80, { sticks: { move: [1, 0] } }],
  [40, { sticks: { move: [0, 1] } }],
  [80, { sticks: { move: [-1, 0] } }],
]

const play = async (inputs: unknown[]): Promise<Played> => {
  const result = await mcp(templateGame(), 'play_game', { inputs: JSON.stringify(inputs) })
  expect(result.error).toBe(false)
  return JSON.parse(result.said.slice(result.said.indexOf('{\n'))) as Played
}
const where = (played: Played, kind: 'player' | 'coin') => {
  const { x, y } = played.state.game.yard[kind]
  return { x, y }
}

test('the starter starts with both squares where the scene file says and nothing reached', async () => {
  const started = await play([[1, {}]])
  expect(started.state.game).toEqual({
    yard: { player: { x: 20, y: 20, speed: 3 }, coin: { x: 260, y: 20 }, reached: 0 },
  })
})

test('reaching the yellow square counts it and moves it to its next spot', async () => {
  const one = await play([allThree[0]])
  expect(one.state.game.yard.reached).toBe(1)
  expect(one.state.outcome).toBe(null)
  expect(where(one, 'coin')).toEqual({ x: 260, y: 140 })
})

test('reaching all three wins, and the square never leaves the picture', async () => {
  const won = await play(allThree)
  expect(won.state.outcome).toBe('win')
  expect(won.state.game.yard.reached).toBe(3)
  const pushed = await play([[200, { sticks: { move: [1, 1] } }]])
  // The game is 320 by 180 and the square is 16: held against the corner, it waits there.
  expect(where(pushed, 'player')).toEqual({ x: 304, y: 164 })
})

test('the starter ignores a held pointer and follows the move stick', async () => {
  const finger = { down: ['pointer'], sticks: { pointer: [100, 60] } }
  const moving = { down: ['pointer'], sticks: { pointer: [100, 60], move: [1, 0] } }
  const [sixty, sixtyOne, both] = await Promise.all([play([[60, finger]]), play([[61, finger]]), play([[1, moving]])])
  expect(where(sixty, 'player')).toEqual({ x: 20, y: 20 })
  expect(where(sixtyOne, 'player')).toEqual({ x: 20, y: 20 })
  expect(where(both, 'player')).toEqual({ x: 23, y: 20 })
})
