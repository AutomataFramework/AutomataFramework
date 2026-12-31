import { type Game, clamp, death, gameTick, lose, randomInteger, stick, wasPressed } from '@automataframework/core'

type Mode = 'coward' | 'toothless' | 'dice' | 'healthy'
export type Orchard = { mode: Mode; x: number; score: number; dodgeUntil: number }

export function createGame(mode: Mode): Game<Orchard> {
  return {
    init: () => ({ mode, x: 0, score: 0, dodgeUntil: 0 }),
    update(state, _inputs, simulation) {
      const player = state.game
      const tick = gameTick(simulation) + 1
      const [move] = stick(simulation, 'move')
      player.x = clamp(player.x + move, -50, 50)
      const fruit = player.x >= 35
      if (mode === 'dice') player.score = randomInteger(state, 0, 1000)
      else {
        const risky = fruit || move !== 0
        if (mode === 'coward') player.score += risky ? 0.5 : 1
        else player.score += fruit ? 2 : 1
        if (tick % 90 === 0 && fruit && mode !== 'toothless' && tick > player.dodgeUntil) {
          death(simulation, tick)
          lose(simulation)
        }
        if (wasPressed(simulation, 'jump')) player.dodgeUntil = tick + 10
      }
      return state
    },
  }
}

export const game = createGame('coward')
