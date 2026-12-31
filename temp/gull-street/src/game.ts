import { type GameDefinition, defineGame } from '@automataframework/core'
import type { ShaderSource } from '@automataframework/core/render'
import { module3D } from '@automataframework/3d'
import { modernLook } from '@automataframework/3d/modern'
import { motion } from '@automataframework/characters'
import type { CarShapes } from './car-look.ts'
import { drive, hitCars, hitTown, newCar } from './driving.ts'
import { moveCast, spawnCast } from './figures.ts'
import { type Block, blocksOf } from './ground.ts'
import { followWithEye, moveHero, newEye, useCar } from './hero.ts'
import { guide, runJob } from './job.ts'
import { sunset } from './light.ts'
import { listenToTown } from './sound.ts'
import { driveStranger, moveBrisk, movePeople, newPeople, spray } from './street.ts'
import { type Play, type Town as Street, heroStart } from './things.ts'
import type { Town } from './town.ts'
import { fadeTraces } from './traces.ts'
import { drawTown } from './view.ts'

const newCars = () => [
  newCar('coupe', 'coupe', [0.5, 0.035, 0.03], -10.5, -19.7, -Math.PI / 2),
  newCar('chaser', 'sedan', [0.012, 0.014, 0.02], -2.4, -19.7, -Math.PI / 2),
  newCar('stroller', 'sedan', [0.55, 0.42, 0.2], 22.2, 4, 0),
  newCar('parked', 'sedan', [0.04, 0.2, 0.22], 12.4, 14.4, Math.PI / 2),
]
const collide = (blocks: readonly Block[]) => (simulation: Play) => {
  const { cars } = simulation.game
  hitCars(simulation, cars)
  for (const car of cars) hitTown(simulation, car, blocks)
}

export function gullStreet(town: Town, shapes: CarShapes, shaders: readonly ShaderSource[]): GameDefinition<Street> {
  const blocks = blocksOf(town.solids)
  return defineGame<[], Street>({
    traits: [motion],
    kinds: [],
    versions: [],
    modules: [
      module3D({ looks: [modernLook(sunset(town))], shaders, globalUniforms: { skyTime: 'f32', carEye: 'vec3' } }),
    ],
    start(_, simulation) {
      const people = newPeople()
      const { x, z, yaw } = heroStart
      spawnCast(simulation as never, (id) => people.find((person) => person.id === id) ?? { x, y: 0.15, z, yaw })
      const cars = newCars()
      cars.find(({ id }) => id === 'stroller')!.driver = 'stranger'
      return {
        stage: 'steal',
        task: 'taskSteal',
        hero: { x, y: 0.15, z, vx: 0, vz: 0, yaw, car: null, stride: 0, since: 0 },
        cars,
        people,
        eye: newEye(yaw, x, 0.15, z),
        tail: 0,
        near: 0,
        seen: false,
        boxed: 0,
        chasing: 0,
        why: 'whyWrecked',
        endedAt: -1,
        seconds: 0,
        pay: 0,
        hearts: 4,
        traces: [],
        skids: [],
        hydrantAt: -1,
      }
    },
    systems: {
      onTick: [
        useCar(blocks),
        moveHero(blocks),
        driveStranger,
        moveBrisk(blocks),
        driveParked,
        collide(blocks),
        movePeople(blocks),
        spray,
        fadeTraces,
        runJob(blocks),
        moveCast,
        followWithEye(blocks),
        listenToTown,
        guide,
      ],
      onPrepare: [drawTown(blocks, shapes)],
    },
  })
}
/** Cars with nobody in them still roll to a stop. */
function driveParked(simulation: Play) {
  for (const car of simulation.game.cars)
    if (!car.driver && car.id !== 'chaser') drive(simulation, car, { gas: 0, steer: 0, handbrake: true })
}
