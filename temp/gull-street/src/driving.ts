// How a car moves: tyres that grip until they are asked too much, a body that leans, and walls that hurt.
import { angleOf, clamp, cosine, gameTick, playSound, rumble, shake, sine } from '@automataframework/core'
import { type Block, groundAt, pushOut } from './ground.ts'
import { type Car, type Play, at } from './things.ts'
import { leave } from './traces.ts'

const step = 1 / 60
const wheelbase = 2.7
const middles = [1.4, 0.05, -1.3] as const
const carRadius = 0.86
export type Pedals = { gas: number; steer: number; handbrake: boolean }
const paces = { coupe: { top: 21, power: 10.5 }, sedan: { top: 15.8, power: 8.4 } } as const

export const newCar = (id: Car['id'], body: Car['body'], hue: Car['hue'], x: number, z: number, yaw: number): Car => ({
  id,
  body,
  hue,
  x,
  y: 0,
  z,
  vx: 0,
  vz: 0,
  yaw,
  yawRate: 0,
  steer: 0,
  spin: 0,
  pitch: 0,
  pitchRate: 0,
  roll: 0,
  rollRate: 0,
  speed: 0,
  slide: 0,
  health: 1,
  brake: false,
  driver: null,
  backing: 0,
  stuck: 0,
  mark: 0,
})

export function drive(simulation: Play, car: Car, pedals: Pedals, top?: number) {
  const pace = paces[car.body]
  const most = top ?? pace.top
  const ahead = { x: sine(car.yaw), z: cosine(car.yaw) }
  const left = { x: ahead.z, z: -ahead.x }
  let forward = car.vx * ahead.x + car.vz * ahead.z
  let across = car.vx * left.x + car.vz * left.z
  const before = forward
  const gas = clamp(pedals.gas, -1, 1)
  car.brake = pedals.handbrake || gas * forward < -0.4
  if (gas * forward < -0.4) forward -= Math.sign(forward) * Math.min(Math.abs(forward), 19 * Math.abs(gas) * step)
  else if (gas > 0) forward += gas * pace.power * Math.max(0, 1 - forward / most) ** 0.8 * step
  else if (gas < 0) forward += gas * 7 * Math.max(0, 1 + forward / 6.5) * step
  forward -= (forward * 0.12 + Math.sign(forward) * Math.min(Math.abs(forward), gas ? 0 : 1.4) * 0.9) * step
  if (pedals.handbrake) forward -= Math.sign(forward) * Math.min(Math.abs(forward), 7.5 * step)
  // Tyres let go a little at a time: the farther they slide, the less they hold.
  const grip = pedals.handbrake ? 1.5 : 9.5 / (1 + Math.max(0, Math.abs(across) - 1.6) * 0.55)
  across /= 1 + grip * step
  const lock = 0.62 / (1 + Math.abs(forward) / 13)
  car.steer += clamp(clamp(pedals.steer, -1, 1) * lock - car.steer, -3.4 * step, 3.4 * step)
  const wanted =
    clamp((forward * (sine(car.steer) / cosine(car.steer))) / wheelbase, -2.5, 2.5) * (pedals.handbrake ? 1.5 : 1)
  car.yawRate += (wanted - car.yawRate) * Math.min(1, (pedals.handbrake ? 5 : 11) * step)
  car.vx = ahead.x * forward + left.x * across
  car.vz = ahead.z * forward + left.z * across
  car.x += car.vx * step
  car.z += car.vz * step
  car.yaw += car.yawRate * step
  car.speed = forward
  car.slide = across
  car.spin += (forward / 0.335) * step
  lean(car, (forward - before) / step, forward * car.yawRate)
  smoke(simulation, car, pedals.handbrake, gas > 0.8)
}
/** Two springs: one for the nose, one for the sides. Each settles on the slope of the ground under the wheels. */
function lean(car: Car, push: number, pull: number) {
  const ahead = { x: sine(car.yaw), z: cosine(car.yaw) }
  const under = (along: number, across: number) =>
    groundAt(car.x + ahead.x * along + ahead.z * across, car.z + ahead.z * along - ahead.x * across)
  const nose = (under(1.36, 0.7) + under(1.36, -0.7)) / 2,
    tail = (under(-1.34, 0.7) + under(-1.34, -0.7)) / 2
  const near = (under(1.36, 0.7) + under(-1.34, 0.7)) / 2,
    far = (under(1.36, -0.7) + under(-1.34, -0.7)) / 2
  car.y += ((nose + tail) / 2 - car.y) * 0.3
  const pitch = (nose - tail) / 2.7 + clamp(push * 0.0042, -0.07, 0.05),
    roll = (near - far) / 1.4 + clamp(pull * 0.0062, -0.1, 0.1)
  car.pitchRate += ((pitch - car.pitch) * 110 - car.pitchRate * 11) * step
  car.pitch += car.pitchRate * step
  car.rollRate += ((roll - car.roll) * 90 - car.rollRate * 9) * step
  car.roll += car.rollRate * step
}
function smoke(simulation: Play, car: Car, handbrake: boolean, hard: boolean) {
  const spinning = hard && car.speed > 0.3 && car.speed < 3.4 && car.driver === 'hero'
  const sliding = spinning || Math.abs(car.slide) > 1.9 || (handbrake && Math.abs(car.speed) > 4)
  const { game } = simulation
  const tick = gameTick(simulation)
  const ahead = { x: sine(car.yaw), z: cosine(car.yaw) }
  if (!sliding) {
    car.mark = 0
    return
  }
  const fast = Math.sqrt(car.vx * car.vx + car.vz * car.vz)
  car.mark += fast * step
  if (car.mark > 0.34) {
    for (const side of [-0.74, 0.74])
      game.skids.push({
        x: car.x - ahead.x * 1.34 + ahead.z * side,
        z: car.z - ahead.z * 1.34 - ahead.x * side,
        yaw: angleOf(car.vx, car.vz),
        long: car.mark + 0.06,
        strength: clamp(Math.abs(car.slide) / 6, 0.35, 1),
      })
    if (game.skids.length > 240) game.skids.splice(0, game.skids.length - 240)
    car.mark = 0
  }
  if (tick % 3 === 0)
    for (const side of [-0.74, 0.74])
      leave(
        simulation,
        'smoke',
        car.x - ahead.x * 1.34 + ahead.z * side,
        car.y + 0.12,
        car.z - ahead.z * 1.34 - ahead.x * side,
        1,
      )
  if (tick % 9 === 0)
    playSound(simulation, 'skid', {
      position3D: at(car.x, 0.3, car.z),
      volume: clamp(Math.abs(car.slide) / 7, 0.2, 0.7),
      reach: { near: 5, far: 40 },
    })
}

const circles = (car: Car) =>
  middles.map((along) => ({ x: car.x + sine(car.yaw) * along, z: car.z + cosine(car.yaw) * along }))
/** Pushes a car by a hit at one place. Returns how hard it was, in metres a second. */
function knock(car: Car, place: { x: number; z: number }, away: { x: number; z: number }, vx: number, vz: number) {
  const armX = place.x - car.x,
    armZ = place.z - car.z
  const closing = -(vx * away.x + vz * away.z)
  if (closing <= 0) return 0
  car.vx += away.x * closing * 1.22
  car.vz += away.z * closing * 1.22
  car.yawRate += clamp((armZ * away.x - armX * away.z) * closing * 0.28, -2.4, 2.4)
  car.vx *= 0.985
  car.vz *= 0.985
  return closing
}
function hurt(simulation: Play, car: Car, hard: number, x: number, z: number) {
  if (hard < 1.6) return
  const loud = clamp(hard / 12)
  playSound(simulation, hard > 6 ? 'crash' : 'bump', {
    position3D: at(x, 0.6, z),
    volume: 0.3 + loud * 0.7,
    reach: { near: 8, far: 60 },
  })
  for (let spark = 0; spark < Math.min(9, hard); spark += 1) leave(simulation, 'spark', x, car.y + 0.5, z, 1)
  if (hard > 3.2) car.health = Math.max(0, car.health - (hard - 2.6) * 0.017)
  if (car.driver === 'hero') {
    shake(simulation, loud * 0.8)
    rumble(simulation, loud, 160)
  }
}
export function hitTown(simulation: Play, car: Car, blocks: readonly Block[]) {
  for (let turn = 0; turn < 2; turn += 1)
    for (const middle of circles(car)) {
      if (Math.abs(middle.x) > 70) continue
      for (const block of blocks) {
        if (Math.abs(middle.x - block.x) > block.wide + 1 || Math.abs(middle.z - block.z) > block.deep + 1) continue
        const push = pushOut(middle.x, middle.z, carRadius, block)
        if (!push) continue
        car.x += push.x * push.depth
        car.z += push.z * push.depth
        const place = { x: middle.x - push.x * carRadius, z: middle.z - push.z * carRadius }
        hurt(simulation, car, knock(car, place, push, car.vx, car.vz), place.x, place.z)
      }
    }
}
export function hitCars(simulation: Play, cars: readonly Car[]) {
  for (const [index, one] of cars.entries())
    for (const two of cars.slice(index + 1)) {
      if ((one.x - two.x) ** 2 + (one.z - two.z) ** 2 > 25) continue
      for (const mine of circles(one))
        for (const theirs of circles(two)) {
          const gapX = mine.x - theirs.x,
            gapZ = mine.z - theirs.z
          const far = Math.sqrt(gapX * gapX + gapZ * gapZ) || 0.01
          if (far >= carRadius * 2) continue
          const away = { x: gapX / far, z: gapZ / far },
            depth = (carRadius * 2 - far) / 2
          one.x += away.x * depth
          one.z += away.z * depth
          two.x -= away.x * depth
          two.z -= away.z * depth
          const place = { x: (mine.x + theirs.x) / 2, z: (mine.z + theirs.z) / 2 }
          // Each car takes half of the difference between them.
          const vx = (one.vx - two.vx) / 2,
            vz = (one.vz - two.vz) / 2
          const hard = knock(one, place, away, vx, vz)
          knock(two, place, { x: -away.x, z: -away.z }, -vx, -vz)
          hurt(simulation, one, hard * 1.6, place.x, place.z)
          hurt(simulation, two, hard * 1.6, place.x, place.z)
        }
    }
}
/** The way out of a car for someone standing in or against it, or nothing. */
export function pushFromCar(car: Car, x: number, z: number, radius: number) {
  const ahead = { x: sine(car.yaw), z: cosine(car.yaw) }
  const along = (x - car.x) * ahead.x + (z - car.z) * ahead.z,
    across = (x - car.x) * ahead.z - (z - car.z) * ahead.x
  const push = pushOut(across, along, radius, { x: 0, z: 0, wide: 0.86, deep: 2.15, tall: 1.4, wall: false })
  return push && { x: ahead.z * push.x + ahead.x * push.z, z: -ahead.x * push.x + ahead.z * push.z, depth: push.depth }
}
