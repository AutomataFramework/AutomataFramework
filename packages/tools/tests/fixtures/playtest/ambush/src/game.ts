import { type Game, death, gameTick, lose, playSound, wasPressed, win } from '@automataframework/core'

type Mode = 'sniper' | 'pit' | 'eaten' | 'fair'
export type Ambush = { mode: Mode; jumpUntil: number; shot: number | null; gap: number }

export function createGame(mode: Mode): Game<Ambush> {
  return {
    init: () => ({ mode, jumpUntil: 0, shot: null, gap: 100 }),
    update(state, _inputs, simulation) {
      const tick = gameTick(simulation) + 1
      const player = state.game
      const impact = 120
      const warning = mode === 'sniper' ? 6 : 40
      const cooldown = mode === 'eaten' && tick >= impact - 11 && tick <= impact
      if (wasPressed(simulation, 'jump') && !cooldown) {
        player.jumpUntil = tick + 12
        playSound(simulation, 'jump')
      }
      if (mode === 'pit') player.gap = Math.min(100, (impact - tick) * 4)
      else if (tick >= impact - warning && tick <= impact) {
        player.shot = (impact - tick) * (mode === 'sniper' ? 20 : 2)
        if (tick === impact - warning && mode !== 'sniper') playSound(simulation, 'warning')
      } else player.shot = null
      if (tick === impact && (mode === 'pit' || tick >= player.jumpUntil)) {
        death(simulation, tick)
        lose(simulation)
      }
      if (tick === 180) win(simulation)
      return state
    },
  }
}

export const game = createGame('sniper')
