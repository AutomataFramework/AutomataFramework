import { createContext, secondsFromTicks, release } from '@automataframework/core'
import { readGlb3D, readRig3D, pose3D, poseFigure3D, jointWorld3D, type Figure3D } from '@automataframework/3d/scene'
import { motion3D } from '../motion-intent/intent.ts'
import { proceduralLayer3D } from '../motion-layer/layer.ts'

export function samplePose(id: string, bytes: Uint8Array) {
  const model = readGlb3D(id, bytes)
  if (!model.ok) throw Error()
  const result = readRig3D(model.value, id)
  if (!result.ok) throw Error()
  const rig = result.value
  const figure: Figure3D = { id, model: id, surface: 'mesh', rig, clips: new Map() }
  const own = createContext()
  try {
    const entity = own.world.spawn(motion3D, pose3D)
    const { intent } = entity.get(motion3D)!
    const { matrices } = entity.get(pose3D)!
    const layer = proceduralLayer3D(entity, figure, () => 0)
    const frames = []
    for (let tick = 0; tick <= 120; tick++) {
      intent.phase = secondsFromTicks(tick)
      intent.speed = 1
      intent.position3D.z = intent.phase
      intent.action = { kind: 'wave', progress: tick / 120 }
      poseFigure3D(rig, [layer], new Float32Array(16), matrices)
      if (tick % 30 === 0) {
        const joints = Object.fromEntries(
          rig.joints.map(({ name }) => {
            const joint = jointWorld3D(rig, matrices, name, new Float32Array(16))
            return [name, Array.from(joint.slice(12, 15))]
          }),
        )
        frames.push({ tick, joints })
      }
    }
    return JSON.stringify({ id, frames })
  } finally {
    release(own)
  }
}
