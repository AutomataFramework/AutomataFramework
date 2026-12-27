import { createSimulationHost, secondsFromTicks } from '@automataframework/core'
import { readGlb, readRig, pose, poseFigure, jointWorld, type Figure } from '@automataframework/3d/scene'
import { advanceMotion, motion } from '../gait/motion-intent.ts'
import { proceduralLayer } from '../motion/layer.ts'

export function samplePose(id: string, bytes: Uint8Array) {
  const model = readGlb(id, bytes)
  if (!model.ok) throw Error()
  const result = readRig(model.value, id)
  if (!result.ok) throw Error()
  const rig = result.value
  const figure: Figure = { id, model: id, surface: 'mesh', rig, clips: new Map() }
  const own = createSimulationHost()
  try {
    const entity = own.world.spawn(motion, pose)
    const { intent } = entity.get(motion)!
    const { matrices } = entity.get(pose)!
    const layer = proceduralLayer(entity, figure, () => 0)
    const frames = []
    for (let tick = 0; tick <= 120; tick++) {
      advanceMotion(intent, { x: 0, y: 0, z: secondsFromTicks(tick) })
      intent.action = { kind: 'wave', progress: tick / 120 }
      poseFigure(rig, [layer], new Float32Array(16), matrices)
      if (tick % 30 === 0) {
        const joints = Object.fromEntries(
          rig.joints.map(({ name }) => {
            const joint = jointWorld(rig, matrices, name, new Float32Array(16))
            return [name, Array.from(joint.slice(12, 15))]
          }),
        )
        frames.push({ tick, joints })
      }
    }
    return JSON.stringify({ id, frames })
  } finally {
    own.destroy()
  }
}
