import { gameTick, playSound } from '@automataframework/core'
import { type Play, at, fountain3D } from './things.ts'

/** A loop keeps one copy for each sound id and moves when it is asked for again, so every voice has its own file. */
export function sing(simulation: Play) {
  const { game } = simulation
  // Ten times a second is plenty for things that walk.
  if (gameTick(simulation) % 6 !== 1) return
  playSound(simulation, 'fountain', {
    position3D: at(fountain3D.x, 0.6, fountain3D.z),
    loop: true,
    volume: 0.5,
    reach: { near: 1.5, far: 11 },
  })
  for (const { id, position3D, taken } of game.songs) {
    const place = taken ? game.feet3D : position3D
    playSound(simulation, id, {
      position3D: at(place.x, place.y + 1.2, place.z),
      loop: true,
      volume: taken ? 0.16 : 0.75,
      reach: { near: 1.5, far: 17 },
      mark: 'songMark',
      markKind: 'voice',
    })
  }
  for (const { id, mood, feet3D, velocity3D } of game.listeners) {
    const moving = velocity3D.x || velocity3D.z
    playSound(simulation, id, {
      position3D: at(feet3D.x, feet3D.y + 0.3, feet3D.z),
      velocity3D,
      loop: true,
      volume: mood === 'stone' || !moving ? 0 : mood === 'chase' ? 1 : 0.7,
      reach: { near: 1.5, far: 15 },
      mark: 'listenerMark',
      markKind: 'beast',
      danger: mood === 'chase',
    })
  }
}
