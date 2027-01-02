// Draws one frame of the street from the state. Nothing here changes the game.
import {
  type Renderer,
  clamp,
  cosine,
  gameTick,
  motionLevel,
  multiplyQuaternions,
  sine,
  yawQuaternion,
} from '@automataframework/core'
import { camera as drawCamera, clear3D, drawContactPool, drawFigure, drawSprite3D } from '@automataframework/3d'
import { motion } from '@automataframework/characters'
import { type CarShapes, drawCar } from './car-look.ts'
import { type Block, clearShare } from './ground.ts'
import { shotOf } from './hero.ts'
import { hidden, pose } from './figures.ts'
import { toSun } from './sun.ts'
import { drawSky } from './sky.ts'
import { lasts } from './traces.ts'
import type { Car, PlayView, Trace } from './things.ts'
import { rig } from '@automataframework/3d/scene'

const flat = { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }
/** How much of a car the low sun reaches: walls between them put it in shade. */
function sunOn(blocks: readonly Block[], car: Car) {
  let lit = 0
  for (const aside of [-1.2, 0, 1.2]) {
    const from = { x: car.x + aside * toSun.z, z: car.z - aside * toSun.x }
    const long = Math.hypot(toSun.x, toSun.z)
    const shade = blocks.some((block) => {
      if (!block.wall) return false
      const reach = Math.max(0.1, (block.tall - 0.8) / toSun.y) * long
      const to = { x: from.x + (toSun.x / long) * reach, z: from.z + (toSun.z / long) * reach }
      return clearShare([block], from, to, 0) < 1
    })
    if (!shade) lit += 1 / 3
  }
  return lit
}
const colours: Record<Trace['kind'], string> = { smoke: '#8d8280', dust: '#d8b48c', spark: '#ffcf7a', water: '#dff3ff' }
function drawTraces(simulation: PlayView, renderer: Renderer) {
  const now = gameTick(simulation)
  for (const [index, mark] of simulation.game.skids.entries())
    drawSprite3D(renderer, 'streak', {
      position3D: { x: mark.x, y: 0.02 + (index % 7) * 0.0006, z: mark.z },
      rotation3D: multiplyQuaternions(yawQuaternion(mark.yaw), flat),
      pixelsPerUnit: 128 / Math.max(0.6, mark.long * 1.9),
      colour: '#000000',
      alpha: mark.strength * 0.75 * clamp((index + 240 - simulation.game.skids.length) / 60),
      order: -2,
      cutout: 0,
      castsShadow: false,
    })
  for (const { kind, x, y, z, tick, size } of simulation.game.traces) {
    const age = (now - tick) / lasts[kind]
    const small = kind === 'spark' || kind === 'water'
    const wide = small ? 0.13 * size : (0.45 + age * 1.9) * size
    drawSprite3D(renderer, small ? 'drop' : 'soft', {
      position3D: { x, y: y + wide * 0.2, z },
      billboard: 'free',
      pixelsPerUnit: 128 / wide,
      colour: colours[kind],
      alpha: small ? 1 - age : 0.5 * (1 - age) ** 1.4,
      order: 2,
      cutout: 0,
      castsShadow: false,
    })
  }
}
export function drawTown(blocks: readonly Block[], shapes: CarShapes) {
  return (simulation: PlayView, renderer: Renderer) => {
    const { game } = simulation
    const shot = shotOf(game.eye)
    clear3D(renderer, '#e9b58a')
    drawCamera(renderer, shot)
    for (const [index, actor] of [...simulation.query(pose)].entries()) {
      if (hidden(simulation as never, actor)) continue
      drawFigure(renderer, actor.get(rig)!.figure, actor.get(pose)!, { owner: 60001 + index })
      const { position3D } = actor.get(motion)!.intent
      drawContactPool(renderer, { position3D: { ...position3D, y: position3D.y + 0.01 }, radius: 0.42, strength: 0.55 })
    }
    for (const car of game.cars) {
      // Under a car the sky is shut out. The stock pools are round and faint, so one long soft shade does it.
      for (const along of [-1.35, 0, 1.35])
        drawSprite3D(renderer, 'soft', {
          position3D: {
            x: car.x + sine(car.yaw) * along,
            y: car.y + 0.018 + along * 0.001,
            z: car.z + cosine(car.yaw) * along,
          },
          rotation3D: flat,
          pixelsPerUnit: 128 / 3.3,
          colour: '#000000',
          alpha: 0.42,
          order: -1,
          cutout: 0,
          castsShadow: false,
        })
      drawCar(
        renderer,
        shapes,
        {
          body: car.body,
          position3D: { x: car.x, y: car.y, z: car.z },
          yaw: car.yaw,
          pitch: car.pitch,
          roll: car.roll,
          steer: car.steer,
          spin: car.spin,
          hue: car.hue,
          sunlit: sunOn(blocks, car),
          lamps: car.driver ? (car.brake ? 2 : 1) : 0,
        },
        shot,
        [0, 0],
      )
    }
    drawTraces(simulation, renderer)
    drawSky(renderer, shot.position3D, motionLevel(renderer) ? 0 : gameTick(simulation) / 60)
  }
}
