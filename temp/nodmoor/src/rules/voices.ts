// The sounds that never stop: what the place itself sounds like, and its few slow notes.
import { gameTick, playMusic, playSound } from '@automataframework/core'
import { places } from '../places/index.ts'
import type { Play } from './state.ts'

export function sing(simulation: Play) {
  const { game } = simulation
  const { id } = places[game.place]!
  const song = game.morning ? 'morning-song' : id + '-song'
  if (game.song !== song && !game.trip) {
    game.song = song
    playMusic(simulation, song, { fadeSeconds: 1.6 })
  }
  if (gameTick(simulation) % 6 !== 1) return
  for (const [sound, volume] of [
    ['frogs', id === 'marsh' ? 0.4 : 0],
    ['wind', id === 'washing' ? 0.5 : id === 'orchard' ? 0.35 : id === 'landing' ? 0.18 : 0],
    ['hum', id === 'under' || id === 'doll' ? 0.4 : 0],
  ] as const)
    playSound(simulation, sound, { loop: true, volume })
}
