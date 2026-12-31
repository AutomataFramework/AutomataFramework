// The sounds that never stop: air that rises with speed, the river below, and the music.
import { clamp, gameTick, playMusic, playSound } from '@automataframework/core'
import type { Play } from './flight.ts'

export function sing(simulation: Play) {
  const { game } = simulation
  const now = gameTick(simulation)
  if (now === 1) playMusic(simulation, 'canyon')
  if (now % 6 !== 1) return
  const rush = clamp((game.speed - 14) / 32)
  playSound(simulation, 'wind', {
    loop: true,
    volume: 0.1 + rush * rush * 0.8 + game.skim * 0.12,
  })
  playSound(simulation, 'river', {
    loop: true,
    volume: 0.06 + 0.5 * clamp(1 - game.place3D.y / 26),
  })
}
