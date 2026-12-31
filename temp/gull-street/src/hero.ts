// The player on foot and behind the wheel, and the one camera that follows both.
import {
  angleOf,
  clamp,
  clampLength2D,
  cosine,
  gameTick,
  isDown,
  playMusic,
  playSound,
  sine,
  stick,
  stopMusic,
  ticksPerSecond,
  wasPressed,
} from '@automataframework/core'
import { cameras3D, lookTurns, readLook } from '@automataframework/3d/scene'
import { type Pedals, drive, pushFromCar } from './driving.ts'
import { type Block, clearShare, groundAt, pushOut } from './ground.ts'
import { type Car, type Eye, type Play, at, carOf, flatDistance, turnBetween } from './things.ts'

const settings = cameras3D({
  format: 4,
  orbit: { distance: 4, pitch: -12, fieldOfView: 56, pitchLow: -50, pitchHigh: 14 },
})
const step = 1 / ticksPerSecond
const jog = 3.9,
  sprint = 6.1
const personRadius = 0.32
const reach = 2.4

/** The driver's side of a car: its left. */
const beside = (car: Car, across: number, along = -0.2) => ({
  x: car.x + cosine(car.yaw) * across + sine(car.yaw) * along,
  z: car.z - sine(car.yaw) * across + cosine(car.yaw) * along,
})
/** The car the player could get into from here. */
export function nearestCar({ game }: Play): Car | undefined {
  const { hero } = game
  if (hero.car) return
  return game.cars
    .filter(
      (car) => (car.id === 'coupe' || car.id === 'parked') && !car.driver && flatDistance(beside(car, 0), hero) < reach,
    )
    .toSorted((one, two) => flatDistance(one, hero) - flatDistance(two, hero))[0]
}
const playing = (simulation: Play) => simulation.game.stage !== 'done' && simulation.game.stage !== 'lost'

export function useCar(blocks: readonly Block[]) {
  return (simulation: Play) => {
    const { game } = simulation
    const { hero } = game
    if (!playing(simulation) || !wasPressed(simulation, 'use')) return
    if (!hero.car) {
      const car = nearestCar(simulation)
      if (!car) return
      hero.car = car.id
      hero.since = gameTick(simulation)
      car.driver = 'hero'
      playSound(simulation, 'door', { position3D: at(car.x, 0.8, car.z) })
      playMusic(simulation, 'radio', { resume: true, fadeSeconds: 0.6 })
      playSound(simulation, 'start', { position3D: at(car.x, 0.5, car.z) })
      return
    }
    const car = carOf(game, hero.car)
    if (Math.abs(car.speed) > 5) return
    const free = [beside(car, 1.35), beside(car, -1.35), beside(car, 0, -2.7), beside(car, 0, 2.8)].find(
      (spot) =>
        clearShare(blocks, car, spot, 0.1, false) === 1 &&
        blocks.every((block) => !pushOut(spot.x, spot.z, personRadius, block)) &&
        game.cars.every((other) => other === car || !pushFromCar(other, spot.x, spot.z, personRadius)),
    )
    if (!free) return
    Object.assign(hero, {
      ...free,
      y: groundAt(free.x, free.z),
      vx: 0,
      vz: 0,
      yaw: car.yaw,
      car: null,
      since: gameTick(simulation),
    })
    car.driver = null
    stopMusic(simulation)
    playSound(simulation, 'door', { position3D: at(car.x, 0.8, car.z) })
  }
}

export function moveHero(blocks: readonly Block[]) {
  return (simulation: Play) => {
    const { game } = simulation
    const { hero, eye } = game
    const [x, y] = playing(simulation) ? stick(simulation, 'move') : [0, 0]
    const held = playing(simulation) && isDown(simulation, 'sprint')
    if (hero.car) {
      const car = carOf(game, hero.car)
      const pedals: Pedals = playing(simulation)
        ? { gas: -y, steer: -x, handbrake: held }
        : { gas: 0, steer: 0, handbrake: true }
      drive(simulation, car, pedals)
      Object.assign(hero, { x: car.x, y: car.y, z: car.z, vx: car.vx, vz: car.vz, yaw: car.yaw })
      return
    }
    const push = clampLength2D({ x, y }, 1)
    const fast = held ? sprint : jog
    const ahead = { x: sine(eye.yaw), z: cosine(eye.yaw) }
    const wantX = (-push.y * ahead.x - push.x * ahead.z) * fast,
      wantZ = (-push.y * ahead.z + push.x * ahead.x) * fast
    walk(hero, wantX, wantZ, 0.16)
    if (push.x || push.y) hero.yaw += clamp(turnBetween(hero.yaw, angleOf(wantX, wantZ)) * 0.2, -0.24, 0.24)
    stayOut(hero, blocks, game.cars)
    hero.y += (groundAt(hero.x, hero.z) - hero.y) * 0.35
    const pace = Math.sqrt(hero.vx ** 2 + hero.vz ** 2)
    hero.stride += pace * step
    if (hero.stride > 0.75 + pace * 0.11) {
      hero.stride = 0
      playSound(simulation, 'step', { position3D: at(hero.x, hero.y, hero.z), volume: 0.12 + pace * 0.05, pitch: 0.14 })
    }
  }
}
type Walker = { x: number; z: number; vx: number; vz: number }
export function walk(walker: Walker, wantX: number, wantZ: number, ease: number) {
  walker.vx += (wantX - walker.vx) * ease
  walker.vz += (wantZ - walker.vz) * ease
  if (Math.abs(walker.vx) + Math.abs(walker.vz) < 0.03) walker.vx = walker.vz = 0
  walker.x += walker.vx * step
  walker.z += walker.vz * step
}
/** Keeps someone on foot outside walls and cars. */
export function stayOut(walker: Walker, blocks: readonly Block[], cars: readonly Car[]) {
  for (const block of blocks) {
    const push = pushOut(walker.x, walker.z, personRadius, block)
    if (!push) continue
    walker.x += push.x * push.depth
    walker.z += push.z * push.depth
  }
  for (const car of cars) {
    const push = pushFromCar(car, walker.x, walker.z, personRadius)
    if (!push) continue
    walker.x += push.x * push.depth
    walker.z += push.z * push.depth
  }
}

const rad = Math.PI / 180
export const newEye = (yaw: number, x: number, y: number, z: number): Eye => ({
  yaw,
  pitch: -0.14,
  distance: 4,
  lift: 0,
  focus3D: at(x, y + 1.5, z),
  fieldOfView: 56,
  held: -999,
  turning: { x: 0, y: 0 },
})
/** The camera sits behind the player's right shoulder on foot, and swings in behind the car when driving. */
export function followWithEye(blocks: readonly Block[]) {
  return (simulation: Play) => {
    const { game } = simulation
    const { eye, hero } = game
    const now = gameTick(simulation)
    const input = readLook(simulation)
    const turns = lookTurns(eye.turning, input, settings.look, step)
    const x = turns.stick.x + turns.drag.x + turns.mouse.x,
      y = turns.stick.y + turns.drag.y + turns.mouse.y
    if (Math.abs(x) + Math.abs(y) > 0.02) eye.held = now
    eye.yaw -= x * rad
    eye.pitch = clamp(eye.pitch + y * rad, -0.85, 0.24)
    const car = hero.car ? carOf(game, hero.car) : undefined
    const free = now - eye.held > 80
    const pace = Math.sqrt(hero.vx ** 2 + hero.vz ** 2)
    if (wasPressed(simulation, 'recenter')) {
      eye.yaw += turnBetween(eye.yaw, hero.yaw)
      eye.pitch = -0.14
    }
    if (car && free) {
      // Look where the car is going, not where its nose points, so that a slide shows its side.
      const heading = pace > 2.5 && car.speed > 0 ? angleOf(car.vx, car.vz) : car.yaw
      eye.yaw += turnBetween(eye.yaw, heading) * (0.018 + Math.min(pace, 14) * 0.0036)
      eye.pitch += (-0.16 - eye.pitch) * 0.04
    } else if (!car && free && pace > 1) {
      const turn = turnBetween(eye.yaw, angleOf(hero.vx, hero.vz))
      // Walking towards the camera leaves it alone.
      if (Math.abs(turn) < 2.3) eye.yaw += turn * 0.014
      eye.pitch += (-0.13 - eye.pitch) * 0.02
    }
    const right = { x: -cosine(eye.yaw), z: sine(eye.yaw) }
    const aside = car ? 0 : 0.38
    const high = car ? 1.25 : 1.5
    const wanted = at(hero.x + right.x * aside, hero.y + high, hero.z + right.z * aside)
    const hold = car ? 0.5 : 0.3
    // A focus that trails a little reads as weight. It never falls far behind, because it moves with the player.
    eye.focus3D.x += hero.vx * step + (wanted.x - eye.focus3D.x - hero.vx * step) * hold
    eye.focus3D.z += hero.vz * step + (wanted.z - eye.focus3D.z - hero.vz * step) * hold
    eye.focus3D.y += (wanted.y - eye.focus3D.y) * 0.16
    const far = car ? 5.7 + Math.min(pace, 20) * 0.06 : 3.7
    const back = {
      x: eye.focus3D.x - sine(eye.yaw) * cosine(eye.pitch) * far,
      z: eye.focus3D.z - cosine(eye.yaw) * cosine(eye.pitch) * far,
    }
    const share = clearShare(blocks, eye.focus3D, back, 0.28)
    // Behind a car it cannot come close, so it climbs instead.
    const room = Math.max(car ? 3.6 : 1.1, far * share)
    // In at once, so no wall gets between them. Out again slowly.
    eye.distance = room < eye.distance ? room : eye.distance + (room - eye.distance) * 0.05
    eye.lift += ((car ? clamp(1 - share) * 1.5 : 0) - eye.lift) * 0.08
    const field = 56 + (car ? 4 + clamp((pace - 5) / 15) * 13 : clamp((pace - 4) / 2.2) * 5)
    eye.fieldOfView += (field - eye.fieldOfView) * 0.06
  }
}
export function shotOf(eye: Eye) {
  const flat = cosine(eye.pitch)
  const { focus3D } = eye
  const way = at(sine(eye.yaw) * flat, sine(eye.pitch), cosine(eye.yaw) * flat)
  return {
    position3D: at(
      focus3D.x - way.x * eye.distance,
      Math.max(focus3D.y - way.y * eye.distance + eye.lift, 0.35),
      focus3D.z - way.z * eye.distance,
    ),
    target3D: at(focus3D.x + way.x * 4, focus3D.y + way.y * 4, focus3D.z + way.z * 4),
    fieldOfView: eye.fieldOfView,
  }
}
