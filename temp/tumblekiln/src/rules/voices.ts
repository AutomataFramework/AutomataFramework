// Which sound, shake and buzz goes with each thing that happens.
import { buzz, clamp, gameTick, playMusic, playSound } from '@automataframework/core'
import { type Play, ago } from './state.ts'

const loudness = {
  curl: 0.4,
  wind: 0.5,
  loose: 0.8,
  jump: 0.5,
  dart: 0.7,
  land: 0.6,
  smash: 0.9,
  hurt: 0.9,
  spill: 0.7,
  bellows: 0.8,
  slick: 0.7,
  bump: 0.7,
  lamp: 0.8,
  lost: 0.8,
  kiln: 1,
} as const
export type Cry = keyof typeof loudness
export function cry(simulation: Play, name: Cry, share = 1) {
  playSound(simulation, name, { volume: loudness[name] * share })
  if (name === 'smash' || name === 'hurt' || name === 'loose') buzz(simulation, name === 'hurt' ? 90 : 30)
}

/** The sounds that never stop: air that rises with speed, the purr of a rolling ball, and the music. */
export function sing(simulation: Play) {
  const { game } = simulation
  const { hero } = game
  const now = gameTick(simulation)
  if (now === 1) playMusic(simulation, 'ridge')
  if (now % 4 !== 1) return
  const pace = hero.path >= 0 ? Math.abs(hero.speed) : Math.sqrt(hero.vx * hero.vx + hero.vy * hero.vy)
  const live = game.homeAt < 0 && ago(now, game.lostAt) === Infinity
  playSound(simulation, 'rush', { loop: true, volume: live ? clamp((pace - 12) / 26) ** 2 * 0.7 : 0 })
  playSound(simulation, 'purr', {
    loop: true,
    volume: live && hero.curled && hero.path >= 0 ? 0.12 + clamp(pace / 38) * 0.45 : 0,
  })
}
