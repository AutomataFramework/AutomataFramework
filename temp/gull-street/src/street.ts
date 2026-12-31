// Everyone else: people on their way, a car on its rounds, and Sal's man.
import { angleOf, chance, clamp, cosine, gameTick, playSound, sine, ticksFromSeconds } from '@automataframework/core'
import { type Pedals, drive, pushFromCar } from './driving.ts'
import { type Block, clearShare, groundAt } from './ground.ts'
import { stayOut, walk } from './hero.ts'
import {
  type Car,
  type Person,
  type PersonId,
  type Play,
  at,
  carOf,
  flatDistance,
  personOf,
  turnBetween,
  whereabouts,
} from './things.ts'
import { leave } from './traces.ts'

type Spot = readonly [number, number]
const walks: Partial<Record<PersonId, readonly Spot[]>> = {
  june: [
    [-16.5, 13 - 0.6],
    [-7.4, 11.4],
    [1.9, 12.4],
    [12, 11.4],
    [18.2, 11.6],
    [12, 11.4],
    [1.9, 12.4],
    [-7.4, 11.4],
  ],
  abel: [
    [-24, 24.6],
    [-6, 25.2],
    [8, 24.4],
    [26, 25],
    [8, 24.4],
    [-6, 25.2],
  ],
  wren: [
    [-30.2, 9],
    [-30, -6],
    [-29.6, -20],
    [-30, -6],
  ],
  otto: [
    [-24, -22.8],
    [-14, -22.6],
    [0, -23],
    [14, -22.7],
    [0, -23],
    [-14, -22.6],
  ],
}
export const newPeople = (): Person[] =>
  (
    [
      ['nettie', -8.3, 12.5, -0.2],
      ['brisk', -5.4, -21.9, -2.4],
      ['june', 1.9, 12.4, 1.5],
      ['abel', -6, 25.2, 1.5],
      ['wren', -30, -6, 3],
      ['otto', 0, -23, -1.5],
    ] as const
  ).map(([id, x, z, yaw], index) => ({
    id,
    x,
    y: 0.15,
    z,
    yaw,
    vx: 0,
    vz: 0,
    mood: walks[id] ? 'stroll' : 'stand',
    until: 0,
    leg: index % 3,
  }))

const face = (person: Person, wanted: number, ease = 0.12) =>
  (person.yaw += clamp(turnBetween(person.yaw, wanted) * ease, -0.2, 0.2))

/** The car that will reach this person first, if any is close. */
function danger(person: Person, cars: readonly Car[]) {
  for (const car of cars) {
    const pace = Math.sqrt(car.vx ** 2 + car.vz ** 2)
    if (pace < 3) continue
    const gapX = person.x - car.x,
      gapZ = person.z - car.z
    const along = (gapX * car.vx + gapZ * car.vz) / pace
    if (along < -1 || along > 2.6 + pace * 0.62) continue
    const across = (gapX * car.vz - gapZ * car.vx) / pace
    if (Math.abs(across) < 1.9) return { car, side: Math.sign(across) || 1, pace }
  }
}
export function movePeople(blocks: readonly Block[]) {
  return (simulation: Play) => {
    const { game } = simulation
    const now = gameTick(simulation)
    for (const person of game.people) {
      if (person.id === 'brisk' && person.mood !== 'down') continue
      const threat = person.mood === 'down' ? undefined : danger(person, game.cars)
      if (threat && person.mood !== 'leap') {
        person.mood = 'leap'
        person.until = now + 34
        const { car, side, pace } = threat
        person.vx = (car.vz / pace) * side * 5.6
        person.vz = (-car.vx / pace) * side * 5.6
        playSound(simulation, 'yelp', { position3D: at(person.x, 1.5, person.z), volume: 0.6, pitch: 0.25 })
      }
      if (person.mood === 'leap') {
        walk(person, person.vx, person.vz, 0)
        face(person, angleOf(person.vx, person.vz), 0.3)
        if (now >= person.until) person.mood = 'stand'
        person.until = Math.max(person.until, now >= person.until ? now + 70 : 0)
      } else if (person.mood === 'down') {
        walk(person, 0, 0, 0.07)
        if (now >= person.until) person.mood = person.id === 'brisk' ? 'chase' : 'stand'
        person.until = person.mood === 'down' ? person.until : now + 40
      } else stroll(simulation, person, now)
      if (person.mood !== 'drive') {
        stayOut(person, blocks, game.cars)
        person.y += (groundAt(person.x, person.z) - person.y) * 0.3
      }
    }
    // A slow leap is not always enough.
    for (const person of game.people) {
      if (person.mood === 'down' || person.mood === 'drive') continue
      for (const car of game.cars) {
        const pace = Math.sqrt(car.vx ** 2 + car.vz ** 2)
        if (pace < 3.2 || car.id === 'stroller' || !pushFromCar(car, person.x, person.z, 0.42)) continue
        person.mood = 'down'
        person.until = now + 170
        person.vx = car.vx * 0.55
        person.vz = car.vz * 0.55
        playSound(simulation, 'bump', { position3D: at(person.x, 0.8, person.z), volume: 0.6 })
      }
    }
  }
}
function stroll(simulation: Play, person: Person, now: number) {
  const { game } = simulation
  const route = walks[person.id]
  const player = whereabouts(game)
  if (!route || now < person.until) {
    walk(person, 0, 0, 0.14)
    if (flatDistance(person, player) < 9) face(person, angleOf(player.x - person.x, player.z - person.z), 0.05)
    if (route && now >= person.until) person.mood = 'stroll'
    return
  }
  person.mood = 'stroll'
  const [x, z] = route[person.leg % route.length]!
  const gapX = x - person.x,
    gapZ = z - person.z
  const far = Math.sqrt(gapX * gapX + gapZ * gapZ)
  if (far < 0.6) {
    person.leg = (person.leg + 1) % route.length
    if (chance(simulation, 0.35)) {
      person.mood = 'stand'
      person.until = now + ticksFromSeconds(3.5)
    }
    return
  }
  const pace = person.id === 'abel' ? 1.45 : 1.2
  walk(person, (gapX / far) * pace, (gapZ / far) * pace, 0.1)
  face(person, angleOf(person.vx, person.vz), 0.09)
}

// The road round the block, as one loop that Sal's car and the passing car both know.
const loop: readonly Spot[] = [
  [-24, 17],
  [24, 17],
  [24, -17],
  [-24, -17],
]
const lengths = loop.map(([x, z], index) => {
  const [nextX, nextZ] = loop[(index + 1) % 4]!
  return Math.sqrt((nextX - x) ** 2 + (nextZ - z) ** 2)
})
const round = lengths.reduce((sum, long) => sum + long, 0)
function onLoop(far: number, aside = 0) {
  let left = ((far % round) + round) % round
  for (const [index, long] of lengths.entries()) {
    if (left > long) {
      left -= long
      continue
    }
    const [x, z] = loop[index]!,
      [nextX, nextZ] = loop[(index + 1) % 4]!
    const wayX = (nextX - x) / long,
      wayZ = (nextZ - z) / long
    return { x: x + wayX * left + wayZ * aside, z: z + wayZ * left - wayX * aside }
  }
  return { x: loop[0]![0], z: loop[0]![1] }
}
function nearestOnLoop(place: { x: number; z: number }) {
  let best = 0,
    least = Infinity
  for (let far = 0; far < round; far += 2) {
    const gap = flatDistance(onLoop(far), place)
    if (gap < least) {
      least = gap
      best = far
    }
  }
  return best
}
function steerTo(car: Car, target: { x: number; z: number }): Pedals {
  const turn = turnBetween(car.yaw, angleOf(target.x - car.x, target.z - car.z))
  return { gas: 1, steer: clamp(turn * 1.9, -1, 1), handbrake: false }
}
/** Something standing in the way of a careful driver. */
function blocked({ game }: Play, car: Car) {
  const ahead = { x: sine(car.yaw), z: cosine(car.yaw) }
  const things = [
    ...game.people.filter(({ mood }) => mood !== 'drive'),
    ...(game.hero.car ? [] : [game.hero]),
    ...game.cars.filter((other) => other !== car),
  ]
  return things.some((thing) => {
    const along = (thing.x - car.x) * ahead.x + (thing.z - car.z) * ahead.z,
      across = (thing.x - car.x) * ahead.z - (thing.z - car.z) * ahead.x
    return along > 0 && along < 4.5 + car.speed * 0.8 && Math.abs(across) < ('body' in thing ? 1.9 : 1.4)
  })
}
export function driveStranger(simulation: Play) {
  const car = carOf(simulation.game, 'stroller')
  if (blocked(simulation, car))
    return drive(simulation, car, { gas: car.speed > 0.4 ? -0.7 : 0, steer: car.steer, handbrake: car.speed < 0.5 })
  const here = nearestOnLoop(car)
  const pedals = steerTo(car, onLoop(here + 7, 1.8))
  drive(simulation, car, { ...pedals, gas: car.speed > 7.5 ? 0 : 0.6 - Math.abs(pedals.steer) * 0.35 })
}

const sight = 34
/** Can Sal's man see the player from where he is? */
export function sees({ game }: Play, blocks: readonly Block[]) {
  const brisk = personOf(game, 'brisk')
  const from = brisk.mood === 'drive' ? carOf(game, 'chaser') : brisk
  const player = whereabouts(game)
  return flatDistance(from, player) < sight && clearShare(blocks, from, player, 0.1) === 1
}
/** Sal's man guards the coupe, runs to his own car, drives after you, and gets out when you do. */
export function moveBrisk(blocks: readonly Block[]) {
  return (simulation: Play) => {
    const { game } = simulation
    const brisk = personOf(game, 'brisk'),
      car = carOf(game, 'chaser')
    const player = whereabouts(game)
    // Whichever side he is on, that is his door.
    const near = Math.sign((brisk.x - car.x) * cosine(car.yaw) - (brisk.z - car.z) * sine(car.yaw)) || 1
    const door = { x: car.x + cosine(car.yaw) * 1.3 * near, z: car.z - sine(car.yaw) * 1.3 * near }
    const over = game.stage === 'done' || game.stage === 'lost'
    if (brisk.mood === 'drive') {
      chase(simulation, car, player, blocks)
      Object.assign(brisk, { x: car.x, y: car.y, z: car.z, vx: car.vx, vz: car.vz, yaw: car.yaw })
      if (!game.hero.car && game.stage === 'escape' && flatDistance(car, player) < 9 && Math.abs(car.speed) < 3) {
        Object.assign(brisk, { ...door, vx: 0, vz: 0, mood: 'chase' })
        car.driver = null
        playSound(simulation, 'door', { position3D: at(car.x, 0.8, car.z) })
      }
      return
    }
    if (!car.driver) drive(simulation, car, { gas: 0, steer: 0, handbrake: true })
    if (brisk.mood === 'down') return
    if (game.stage === 'steal' || over) {
      walk(brisk, 0, 0, 0.2)
      const close = flatDistance(brisk, player) < 7
      face(brisk, close || over ? angleOf(player.x - brisk.x, player.z - brisk.z) : -2.4, 0.06)
    } else {
      brisk.mood = 'chase'
      const goal = game.hero.car ? door : player
      const gapX = goal.x - brisk.x,
        gapZ = goal.z - brisk.z
      const far = Math.sqrt(gapX * gapX + gapZ * gapZ) || 1
      if (game.hero.car && far < 0.75) {
        brisk.mood = 'drive'
        car.driver = 'brisk'
        playSound(simulation, 'door', { position3D: at(car.x, 0.8, car.z) })
        return
      }
      const pace = game.hero.car ? 4.6 : 5.3
      walk(brisk, (gapX / far) * pace, (gapZ / far) * pace, 0.1)
      face(brisk, angleOf(brisk.vx, brisk.vz), 0.2)
    }
    stayOut(brisk, blocks, game.cars)
    brisk.y += (groundAt(brisk.x, brisk.z) - brisk.y) * 0.3
  }
}
function chase(
  simulation: Play,
  car: Car,
  player: { x: number; z: number; vx: number; vz: number },
  blocks: readonly Block[],
) {
  const { game } = simulation
  if (car.backing > 0) {
    car.backing -= 1
    const turn = turnBetween(car.yaw, angleOf(player.x - car.x, player.z - car.z))
    return drive(simulation, car, { gas: -1, steer: -Math.sign(turn), handbrake: false })
  }
  const far = flatDistance(car, player)
  if (game.stage !== 'escape') {
    // He has lost you, so he goes round the block and looks.
    const pedals = steerTo(car, onLoop(nearestOnLoop(car) + 8))
    return drive(simulation, car, { ...pedals, gas: car.speed > 6 ? 0 : 0.6 })
  }
  let target
  if (clearShare(blocks, car, player, 0.9, false) === 1) {
    const lead = Math.min(0.7, far / 24)
    target = { x: player.x + player.vx * lead, z: player.z + player.vz * lead }
  } else {
    const here = nearestOnLoop(car),
      there = nearestOnLoop(player)
    const ahead = (((there - here) % round) + round) % round
    target = onLoop(here + (ahead < round / 2 ? 9 : -9))
  }
  const pedals = steerTo(car, target)
  const turn = Math.abs(turnBetween(car.yaw, angleOf(target.x - car.x, target.z - car.z)))
  const slow = turn > 0.6 && car.speed > 8
  const stopping = !game.hero.car && far < 8
  drive(
    simulation,
    car,
    {
      ...pedals,
      gas: stopping ? (car.speed > 0.5 ? -1 : 0) : slow ? -0.4 : 1,
      handbrake: turn > 1.1 && car.speed > 6,
    },
    15.8 * (1 - clamp((game.chasing / 60 - 18) / 45) * 0.32),
  )
  car.stuck = Math.abs(car.speed) < 0.8 && !stopping && far > 5 ? car.stuck + 1 : 0
  if (car.stuck > 40) {
    car.stuck = 0
    car.backing = 55
  }
}
/** Water from the hydrant on the corner, once a car has run into it. */
export function spray(simulation: Play) {
  const { game } = simulation
  const hydrant = { x: -6.4, z: 12.5 }
  const now = gameTick(simulation)
  if (game.hydrantAt < 0) {
    if (
      game.cars.some(
        (car) => Math.abs(car.speed) + Math.abs(car.slide) > 2.5 && pushFromCar(car, hydrant.x, hydrant.z, 0.34),
      )
    )
      game.hydrantAt = now
    return
  }
  if (now - game.hydrantAt < ticksFromSeconds(25))
    for (let drop = 0; drop < 2; drop += 1) leave(simulation, 'water', hydrant.x, 0.7, hydrant.z, 1)
}
