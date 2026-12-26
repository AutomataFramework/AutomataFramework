import { createSimulationHost } from '@automataframework/core'
import {
  giveFigures,
  spawnFigure,
  stepFigures,
  readGlb,
  readRig,
  jointWorld,
  pose,
  type Figure,
} from '@automataframework/3d/scene'
import { advanceMotion, motion, proceduralLayer, type GroundQuery } from '../src/index.ts'
export function walker(bytes: Uint8Array, ground: GroundQuery = () => 0) {
  const model = readGlb('base', bytes)
  if (!model.ok) throw Error()
  const rig = readRig(model.value, 'base')
  if (!rig.ok) throw Error()
  const figure: Figure = { id: 'base', model: 'base', surface: 'mesh', rig: rig.value, clips: new Map() }
  const own = createSimulationHost()
  giveFigures(new Map([['base', figure]]), own)
  const entity = spawnFigure(own.world, 'base')
  entity.add(motion)
  const { matrices } = entity.get(pose)!
  const joint = (name: string) => Array.from(jointWorld(figure.rig, matrices, name, new Float32Array(16)).slice(12, 15))
  return {
    ...entity.get(motion)!,
    rig: figure.rig,
    world: own.world,
    context: own,
    joint,
    matrices,
    close: () => own.destroy(),
    step: () => stepFigures(own.world, (actor, body) => [proceduralLayer(actor, body, ground)]),
  }
}
export function numbers(bytes: Uint8Array) {
  const { intent, step, joint, close } = walker(bytes)
  const samples = []
  for (let tick = 0; tick < 240; tick++) {
    advanceMotion(intent, { x: 0, y: 0, z: tick / 60 })
    intent.action = { kind: 'wave', progress: (tick % 120) / 120 }
    intent.lookAt3D = { x: 0.8, y: 1.2, z: 3 }
    step()
    samples.push([joint('footLeft')[2]!, joint('handRight')[1]!, joint('head')[0]!])
  }
  close()
  return samples
}
