// Turns the rules into bodies: who walks, who sits at the wheel, who falls over.
import { type Entity, clamp, cosine, gameTick, multiplyQuaternions, sine } from '@automataframework/core'
import { type Figure, type PoseLayer, pose, rig, spawnFigure, stepFigures } from '@automataframework/3d/scene'
import { advanceMotion, motion, proceduralLayer } from '@automataframework/characters'
import { groundAt } from './ground.ts'
import { type Car, type Person, type PersonId, type Play, at, carOf, flatDistance, whereabouts } from './things.ts'

const legs: Record<PersonId | 'remy', number> = {
  remy: 0.88,
  nettie: 0.8,
  brisk: 0.92,
  june: 0.8,
  abel: 0.88,
  wren: 0.81,
  otto: 0.86,
}
const names = Object.keys(legs) as (PersonId | 'remy')[]
const nameOf = (entity: Entity) => entity.get(rig)!.figure.replace('-figure', '') as PersonId | 'remy'

export function spawnCast(
  simulation: Pick<Play, 'entities'>,
  places: (id: string) => { x: number; y: number; z: number; yaw: number },
) {
  for (const [index, id] of names.entries()) {
    const { x, y, z, yaw } = places(id)
    const actor = spawnFigure(simulation.entities, id + '-figure', { position3D: { x, y, z } })
    actor.add(motion)
    const { intent } = actor.get(motion)!
    Object.assign(intent, { position3D: at(x, y, z), facing3D: at(sine(yaw), 0, cosine(yaw)) })
    intent.face.blinkSeed = index + 3
  }
  stepFigures(simulation.entities, (entity, figure) => [proceduralLayer(entity, figure, () => 0.15)])
}

/** Where a car's own point is in the world. */
const inCar = (car: Car, x: number, y: number, z: number) =>
  at(
    car.x + cosine(car.yaw) * x + sine(car.yaw) * z,
    car.y + y + car.pitch * z - car.roll * x * -1,
    car.z - sine(car.yaw) * x + cosine(car.yaw) * z,
  )

/** Folds the legs of someone in a seat. The walking layer plants feet, so it cannot do this. */
function seated(): PoseLayer {
  return (local, { joints }) => {
    const bend = (name: string, x: number, y: number, z: number) => {
      const joint = joints.findIndex((one) => one.name === name)
      const half = Math.sqrt(x * x + y * y + z * z) / 2 || 1e-6
      const share = sine(half) / (half * 2)
      const now = local.rotations
      const turned = multiplyQuaternions(
        {
          x: seats.rotations[joint * 4]!,
          y: seats.rotations[joint * 4 + 1]!,
          z: seats.rotations[joint * 4 + 2]!,
          w: seats.rotations[joint * 4 + 3]!,
        },
        { x: x * share, y: y * share, z: z * share, w: cosine(half) },
      )
      now.splice(joint * 4, 4, turned.x, turned.y, turned.z, turned.w)
    }
    const seats = { rotations: joints.flatMap(({ rotation3D: { x, y, z, w } }) => [x, y, z, w]) }
    for (const side of ['l', 'r']) {
      const apart = side === 'l' ? 0.1 : -0.1
      bend('thigh_' + side, 0, apart, 1.36)
      bend('calf_' + side, 0, 0, -0.98)
      bend('foot_' + side, 0, 0, -0.12)
    }
  }
}

function sit(simulation: Play, entity: Entity, car: Car) {
  const { intent } = entity.get(motion)!
  const seat = inCar(car, 0.36, -0.4, -0.42)
  intent.position3D = seat
  intent.facing3D = at(sine(car.yaw), 0, cosine(car.yaw))
  intent.speed = 0
  intent.lean = -0.16
  intent.crouch = 0
  intent.idle = 0.2
  delete intent.action
  const turn = car.steer * 2.6
  for (const [hand, angle] of [
    ['left', 0.5],
    ['right', Math.PI - 0.5],
  ] as const) {
    const x = cosine(angle - turn) * 0.17,
      up = sine(angle - turn) * 0.17
    intent[hand].target3D = inCar(car, 0.36 + x, 0.93 + up * 0.88, 0.27 - up * 0.4)
    intent[hand].strength = 1
    intent[hand].grip = 0.85
  }
  const look = clamp(car.steer * 1.4, -0.5, 0.5)
  intent.lookAt3D = inCar(car, 0.36 + sine(look) * 8, 1.1, 8)
}
function stand(simulation: Play, entity: Entity, id: PersonId | 'remy', person: Person | undefined) {
  const { game } = simulation
  const now = gameTick(simulation)
  const { intent } = entity.get(motion)!
  const body = person ?? game.hero
  for (const hand of [intent.left, intent.right]) {
    delete hand.target3D
    delete hand.strength
    hand.grip = 0.19
  }
  advanceMotion(intent, at(body.x, body.y, body.z), legs[id])
  intent.facing3D = at(sine(body.yaw), 0, cosine(body.yaw))
  intent.idle = 1
  intent.lean += ((intent.speed > 4.5 ? 0.16 : 0) - intent.lean) * 0.1
  delete intent.action
  delete intent.lookAt3D
  if (!person) return
  const player = whereabouts(game)
  const near = flatDistance(person, player)
  if (person.mood === 'down') {
    const left = person.until - now
    intent.action =
      left > 60 ? { kind: 'fall', progress: clamp((170 - left) / 26) } : { kind: 'recover', progress: 1 - left / 60 }
  } else if (person.mood === 'leap')
    intent.action = { kind: 'balance', progress: clamp(1 - (person.until - now) / 60, 0.2, 0.7) }
  else if (
    id === 'nettie' &&
    person.mood === 'stand' &&
    (now < 150 || game.stage === 'done' || (game.stage === 'deliver' && near < 16))
  )
    intent.action = { kind: 'wave', progress: (now % 110) / 110 }
  else if (id === 'brisk' && game.stage === 'escape' && person.mood === 'chase' && near > 6 && now % 200 < 70)
    intent.action = { kind: 'point', progress: (now % 200) / 70 }
  if (near < 10 && person.mood !== 'down')
    intent.lookAt3D = at(player.x, body.y + (game.hero.car ? 1.1 : 1.55), player.z)
  const cross = id === 'brisk' && game.stage !== 'steal'
  intent.face.brows = cross ? -0.8 : 0.15
  intent.face.mouth = cross ? -0.4 : near < 6 ? 0.45 : 0.1
}
export function moveCast(simulation: Play) {
  const { game } = simulation
  const { entities } = simulation
  for (const entity of entities.query(motion)) {
    const id = nameOf(entity)
    const person = game.people.find((one) => one.id === id)
    const car =
      id === 'remy'
        ? game.hero.car && carOf(game, game.hero.car)
        : person?.mood === 'drive'
          ? carOf(game, 'chaser')
          : null
    if (car) sit(simulation, entity, car)
    else stand(simulation, entity, id, person)
  }
  stepFigures(entities, (entity: Entity, figure: Figure) => {
    const id = nameOf(entity)
    const car = id === 'remy' && game.hero.car ? carOf(game, game.hero.car) : undefined
    const walk = proceduralLayer(entity, figure, ({ x, z }) => (car ? car.y - 0.5 : groundAt(x, z)))
    return car ? [walk, seated()] : [walk]
  })
}
/** Only an open car shows who drives it. */
export const hidden = (simulation: Pick<Play, 'game'>, entity: Entity) => {
  const id = nameOf(entity)
  const { game } = simulation
  return id === 'remy'
    ? game.hero.car !== null && game.hero.car !== 'coupe'
    : game.people.find((one) => one.id === id)?.mood === 'drive'
}
export { pose }
