// How a coded player gets through each level, as short moves. `tests/solver.ts` finds them.
import type { Inputs } from '@automataframework/core'
import type { Table } from './play.ts'

/** One move: where the stick points, the button to press, and how long to hold both. */
type Move = { x: number; y: number; button?: 'jump' | 'ring'; ticks: number }
export const moves: Readonly<Record<string, Move>> = {
  r: { x: 1, y: 0, ticks: 10 },
  l: { x: -1, y: 0, ticks: 10 },
  R: { x: 1, y: 0, button: 'jump', ticks: 20 },
  L: { x: -1, y: 0, button: 'jump', ticks: 20 },
  J: { x: 0, y: 0, button: 'jump', ticks: 14 },
  n: { x: 0, y: 0, ticks: 12 },
  d: { x: 0, y: 1, ticks: 10 },
  s: { x: 0.7, y: 0.7, ticks: 10 },
  u: { x: 0, y: -1, ticks: 10 },
  B: { x: 0, y: 0, button: 'ring', ticks: 24 },
  b: { x: 1, y: 0, button: 'ring', ticks: 24 },
}

const at = (x: number, y: number, down: string[] = []): Inputs => [{ down, sticks: { move: [x, y] } }]

/** The buttons of a move, tick by tick. Each starts with every button up, so its own press is a new one. */
export function runsOf(name: string): [number, Inputs][] {
  const { x, y, button, ticks } = moves[name]!
  if (button === 'ring')
    return [
      [1, at(0, 0)],
      [1, at(x, y, ['ring'])],
      [ticks, at(x, y)],
    ]
  return button
    ? [
        [1, at(0, 0)],
        [ticks, at(x, y, [button])],
        [1, at(x, y)],
      ]
    : [[ticks + 1, at(x, y)]]
}

/** Between two levels the player lets go until the screen is clear again. */
export const pause: [number, Inputs] = [60, at(0, 0)]

export const routes: Readonly<Record<string, string>> = {
  harbour: 'RbRRRRRRRRJRRRRBJJLJBRRRbbb',
  crabs: 'bbRJRRRRRbRRRRLBBJbRbbbbRbRRRRRRRRRRb',
  cave: 'RRJbRRRRRbbbbJJBLRJbRRRRRRRLRRbbbbRRRb',
  reef: 'bRRRRRRRRRRbJRLRBBRbbbbRbRRRRbRRRbLbBBJbJbJRRbbb',
  storm: 'bbbbRRbbbRLBRJBRRbRRBRRRRRRBRRRRbRRLRRbbRRRRRRRRRbRLRRbb',
  undertow: 'RbRRRRRbbbRRRbRRRRRRRRRJJbRRRbRbRbRRRRRRLbRRb',
}

/** Plays a level's route to its end. Says if the keeper got out of the level. */
export function follow(table: Table, path: string) {
  const { now } = table.simulation.game.levels
  for (const name of path) for (const [ticks, inputs] of runsOf(name)) table.run(ticks, inputs)
  table.run(...pause)
  return table.simulation.game.levels.now !== now || !!table.simulation.game.homeAt
}
