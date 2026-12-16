// FI-2 (full integration spec, "Then, in order", 1): the starter's 2D game is built the way a real game is. Its squares
// are things in the world (Koota entities with `position2D` and `shape2D`), and how many yellow squares were reached is in
// the store. Played through the tools with no screen, it walks the white square onto each yellow one and wins.
import { expect, test } from 'bun:test'
import { mcp, templateGame } from '../../lib/tools.ts'

type Thing = { position2D?: { x: number; y: number }; player?: true; goal?: true; shape2D?: { color: string } }
type Played = { state: { outcome: string | null; game: { reached: number }; entities?: Thing[] } }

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
const where = (played: Played, kind: 'player' | 'goal') =>
  played.state.entities?.find((thing) => thing[kind] === true)?.position2D

test('the starter starts with two things in the world and nothing reached in the store', async () => {
  const started = await play([[1, {}]])
  expect(started.state.game).toEqual({ reached: 0 })
  expect(started.state.entities).toHaveLength(2)
  expect(where(started, 'player')).toEqual({ x: 20, y: 20 })
  expect(where(started, 'goal')).toEqual({ x: 260, y: 20 })
})

test('reaching the yellow square counts it in the store and moves it to its next spot', async () => {
  const one = await play([allThree[0]])
  expect(one.state.game.reached).toBe(1)
  expect(one.state.outcome).toBe(null)
  expect(where(one, 'goal')).toEqual({ x: 260, y: 140 })
})

test('reaching all three wins, and the square never leaves the picture', async () => {
  const won = await play(allThree)
  expect(won.state.outcome).toBe('win')
  expect(won.state.game.reached).toBe(3)
  const pushed = await play([[200, { sticks: { move: [1, 1] } }]])
  // The game is 320 by 180 and the square is 16: held against the corner, it waits there.
  expect(where(pushed, 'player')).toEqual({ x: 304, y: 164 })
})

// Step 10a, criterion 21: the starter moves with `moveToward2D`, so the square comes to rest under a finger held still
// (its middle on the finger) instead of stepping up to 3 px past it and back on every tick.
test('a finger held on the picture walks the square to it, and it stays there', async () => {
  const finger = { down: ['pointer'], sticks: { pointer: [100, 60] } }
  const [sixty, sixtyOne] = await Promise.all([play([[60, finger]]), play([[61, finger]])])
  expect(where(sixty, 'player')).toEqual({ x: 92, y: 52 })
  expect(where(sixtyOne, 'player')).toEqual({ x: 92, y: 52 })
})
