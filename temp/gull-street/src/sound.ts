import { clamp, gameTick, playSound } from '@automataframework/core'
import { type Play, at, carOf } from './things.ts'

/** Loops keep one copy for each id, so each engine has its own sound. Pitch follows a make-believe gearbox. */
export function listenToTown(simulation: Play) {
  const { game } = simulation
  if (gameTick(simulation) % 4 !== 1) return
  playSound(simulation, 'surf', {
    position3D: at(game.hero.x, 0, 46),
    loop: true,
    volume: 0.5,
    reach: { near: 14, far: 70 },
  })
  for (const [id, sound] of [
    ['coupe', 'engine-coupe'],
    ['parked', 'engine-parked'],
    ['chaser', 'engine-chaser'],
    ['stroller', 'engine-stroller'],
  ] as const) {
    const car = carOf(game, id)
    const pace = Math.abs(car.speed)
    const gear = pace < 6 ? pace / 6 : pace < 12 ? 0.35 + (pace - 6) / 9.5 : 0.45 + (pace - 12) / 16
    playSound(simulation, sound, {
      position3D: at(car.x, 0.5, car.z),
      velocity3D: at(car.vx, 0, car.vz),
      loop: true,
      volume: car.driver ? (car.driver === 'hero' ? 0.3 : 0.42) + clamp(pace / 40, 0, 0.2) : 0,
      playbackRate: 0.75 + gear * 1.05,
      reach: { near: 4, far: 46 },
      ...(id === 'chaser' && { mark: 'chaserMark', danger: game.stage === 'escape' }),
    })
  }
}
