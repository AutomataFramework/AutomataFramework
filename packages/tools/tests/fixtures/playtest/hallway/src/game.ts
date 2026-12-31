import {
  type Game,
  death,
  gameTick,
  hitMark,
  isDown,
  lose,
  popup,
  stick,
  wasPressed,
  win,
} from '@automataframework/core'

type Mode = 'empty' | 'relentless' | 'snowball' | 'heartbeat'
export type Hallway = { mode: Mode; distance: number; speed: number; health: number; chaser: number }

export function createGame(mode: Mode): Game<Hallway> {
  return {
    init: () => ({ mode, distance: 0, speed: 1, health: 1, chaser: mode === 'snowball' ? -2088 : -120 }),
    update(state, _inputs, simulation) {
      const tick = gameTick(simulation) + 1
      const player = state.game
      const phase = ((tick - 1) % 720) + 1
      const hit = () => hitMark(simulation, { x: player.distance, y: 0 }, { defeat: true })
      if (mode === 'heartbeat' && (wasPressed(simulation, 'jump') || wasPressed(simulation, 'fire')))
        popup(simulation, 'action')
      if (mode === 'empty') {
        if (tick === 1200) win(simulation)
      } else if (mode === 'relentless') {
        if (tick % 6 === 0) hit()
      } else if (mode === 'snowball') {
        if (tick === 60) {
          hit()
          player.health = 0.4
          player.speed = 0.5
        }
        player.distance += Math.max(0, stick(simulation, 'move')[0]) * player.speed
        player.chaser += 1.5
        if (player.chaser >= player.distance) {
          player.health = 0
          death(simulation, tick)
          lose(simulation)
        }
      } else if (phase <= 480) {
        if (phase % 60 === 0 && !isDown(simulation, 'jump')) {
          hit()
          player.health = Math.max(0.125, player.health - 0.125)
        }
      } else if (phase === 481) {
        player.health = 1
        popup(simulation, 'heal')
      }
      if (tick === 3600) win(simulation)
      return state
    },
  }
}

export const game = createGame('empty')
