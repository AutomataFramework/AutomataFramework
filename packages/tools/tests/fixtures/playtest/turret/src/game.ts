import { type Game, clamp, death, gameTick, isDown, lose, stick, wasPressed, win } from '@automataframework/core'

type Mode = 'mash' | 'corner' | 'spawn' | 'healthy'
export type Turret = { mode: Mode; x: number; y: number; score: number; enemy: number; health: number }

export function createGame(mode: Mode): Game<Turret> {
  return {
    init: () => ({ mode, x: 0, y: 0, score: 0, enemy: 40, health: 1 }),
    update(state, _inputs, simulation) {
      const tick = gameTick(simulation) + 1
      const player = state.game
      const [horizontal, vertical] = stick(simulation, 'move')
      player.x = clamp(player.x + horizontal, -40, 40)
      player.y = clamp(player.y + vertical, -40, 40)
      const firing = isDown(simulation, 'fire')
      if (mode === 'mash') {
        if (firing) player.score++
      } else if (mode === 'corner') {
        player.score++
        if (tick % 90 === 0 && (player.x > -38 || player.y > -38)) player.health = 0
      } else if (mode === 'spawn') {
        player.enemy = Math.max(0, 30 - tick)
        if (tick === 30 && Math.hypot(player.x, player.y) < 5) player.health = 0
      } else {
        const phase = ((tick - 1) % 90) + 1
        player.enemy = Math.floor((tick - 1) / 90) % 2 ? -32 : 32
        const aligned = Math.abs(player.x - player.enemy) <= 8
        if (phase >= 76 && aligned && wasPressed(simulation, 'fire')) player.score = Math.ceil(tick / 90)
        if (phase === 90 && player.score < tick / 90) player.health = 0
      }
      if (!player.health) {
        death(simulation, tick)
        lose(simulation)
      }
      if (player.score >= (mode === 'healthy' ? 4 : 180)) win(simulation)
      return state
    },
  }
}

export const game = createGame('mash')
