// A player made of code. It reads the state and answers with one stick and the buttons it holds.
import { angleOf, clamp, cosine, sine } from '@automataframework/core'
import { type Town, beforeGarage, carOf, flatDistance, garage, personOf, turnBetween } from '../src/things.ts'

export type Hands = { stick: [number, number]; down: string[] }
const alley = [
  [0.6, 14.5],
  [0.6, 9],
  [0.1, 0],
  [0.6, -9.5],
  [0.6, -13.6],
  [-8.6, -17.4],
] as const
const corners = [
  [-23, 16],
  [23, 16],
  [23, -16],
  [-23, -16],
] as const

export function makeBot(options: { still?: boolean; wild?: boolean } = {}) {
  let leg = 0,
    corner = 3,
    back = 0,
    stuck = 0,
    pressed = false
  return (game: Town): Hands => {
    const { hero, eye } = game
    if (options.still) return { stick: [0, 0], down: [] }
    if (!hero.car) {
      const coupe = carOf(game, 'coupe')
      const near = flatDistance(hero, coupe) < 2.2
      pressed = near && !pressed
      if (near) return { stick: [0, 0], down: pressed ? ['use'] : [] }
      while (leg < alley.length - 1 && flatDistance({ x: alley[leg]![0], z: alley[leg]![1] }, hero) < 0.8) leg += 1
      const [x, z] = leg < alley.length - 1 ? alley[leg]! : [coupe.x, coupe.z]
      const way = angleOf(x - hero.x, z - hero.z) - eye.yaw
      return { stick: [-sine(way), -cosine(way)], down: ['sprint'] }
    }
    const car = carOf(game, hero.car)
    let target: { x: number; z: number }
    if (game.stage === 'deliver') {
      const entry = car.x > 20 && car.z < -4 && car.z > -15.5
      const inside = car.x > 28.5 || (entry && car.x > 23.6)
      target = inside ? garage : flatDistance(car, { x: 21.8, z: -15.5 }) < 3.5 || entry ? beforeGarage : follow(car)
      if (inside && flatDistance(car, garage) < 2.2)
        return { stick: [0, car.speed > 0.3 ? 1 : 0], down: car.speed > 1 ? ['sprint'] : [] }
    } else target = follow(car)
    const turn = turnBetween(car.yaw, angleOf(target.x - car.x, target.z - car.z))
    if (back > 0) {
      back -= 1
      return { stick: [clamp(-turn * -2, -1, 1), 1], down: [] }
    }
    stuck = Math.abs(car.speed) < 0.5 ? stuck + 1 : 0
    if (stuck > 45) {
      stuck = 0
      back = 50
    }
    const top =
      game.stage === 'deliver'
        ? car.x > 19
          ? 6
          : 10
        : options.wild
          ? Math.abs(turn) > 0.45
            ? 9.5
            : 30
          : Math.abs(turn) > 0.4
            ? 8
            : 16
    return {
      stick: [clamp(-turn * 2.2, -1, 1), car.speed > top ? 0.6 : -1],
      down: options.wild && Math.abs(turn) > 0.9 && car.speed > 7 ? ['sprint'] : [],
    }
  }
  function follow(car: { x: number; z: number; yaw: number; vx: number; vz: number }) {
    const [x, z] = corners[corner]!
    if (flatDistance(car, { x, z }) < 7.5) corner = (corner + 1) % 4
    // From the first corner the way runs west, then south, then east.
    const [nextX, nextZ] = corners[corner]!
    return { x: nextX, z: nextZ }
  }
}
void personOf
