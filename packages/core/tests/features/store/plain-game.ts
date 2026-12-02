// A game with no entities and a plain object from `init`, as games were made before the store: it writes its state in
// place. Its save and replay hash were recorded on `main` before the store existed (`fixtures/`), and must not move.
import { type Game, type Inputs, isDown, random, win } from '../../../src/index.ts'

export type PlainState = { score: number; ticksLeft: number; rolls: number[]; name: string }

export const plainGame: Game<PlainState> = {
  init: () => ({ score: 0, ticksLeft: 90, rolls: [], name: 'plain' }),
  update(state) {
    state.game.ticksLeft -= 1
    if (isDown('right')) state.game.score += 1
    if (isDown('jump')) state.game.rolls.push(Math.floor(random(state) * 100))
    if (state.game.score >= 40) win(state)
    return state
  },
}

export const none: Inputs = [{ down: [], sticks: {} }]
export const right: Inputs = [{ down: ['right'], sticks: {} }]
export const jump: Inputs = [{ down: ['right', 'jump'], sticks: {} }]

/** The inputs of the recorded play: tick `n` of 60. */
export const inputAt = (n: number): Inputs => [none, right, jump][(n * 7) % 3] ?? none
