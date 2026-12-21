import { createContext, provide, release } from '@automataframework/core'
import {
  giveFigures3D,
  spawnFigure3D,
  stepFigures3D,
  readGlb3D,
  readRig3D,
  jointWorld3D,
  pose3D,
  type Figure3D,
} from '@automataframework/3d/scene'
import { motion3D, proceduralLayer3D, type GroundQuery3D } from '../src/index.ts'
export function walker(bytes: Uint8Array, ground: GroundQuery3D = () => 0) {
  const model = readGlb3D('base', bytes)
  if (!model.ok) throw Error()
  const rig = readRig3D(model.value, 'base')
  if (!rig.ok) throw Error()
  const figure: Figure3D = { id: 'base', model: 'base', surface: 'mesh', rig: rig.value, clips: new Map() }
  const own = createContext()
  giveFigures3D(new Map([['base', figure]]), own)
  const entity = provide(own, () => spawnFigure3D(own.world, 'base'))
  entity.add(motion3D)
  const { matrices } = entity.get(pose3D)!
  const joint = (name: string) =>
    Array.from(jointWorld3D(figure.rig, matrices, name, new Float32Array(16)).slice(12, 15))
  return {
    ...entity.get(motion3D)!,
    rig: figure.rig,
    world: own.world,
    context: own,
    joint,
    matrices,
    close: () => release(own),
    step: () => provide(own, () => stepFigures3D(own.world, (actor, body) => [proceduralLayer3D(actor, body, ground)])),
  }
}
export function numbers(bytes: Uint8Array) {
  const { intent, step, joint, close } = walker(bytes)
  const samples = []
  for (let tick = 0; tick < 240; tick++) {
    intent.speed = 1
    intent.phase = tick / 60
    intent.position3D.z = tick / 60
    intent.action = { kind: 'wave', progress: (tick % 120) / 120 }
    intent.lookAt3D = { x: 0.8, y: 1.2, z: 3 }
    step()
    samples.push([joint('footLeft')[2]!, joint('handRight')[1]!, joint('head')[0]!])
  }
  close()
  return samples
}
