import { compose, poseFigure, type Rig } from '@automataframework/3d/scene'
import { length3D, scale3D, subtract3D } from '@automataframework/core'
import { gripPose, type ConvexSupport } from '../../src/index.ts'
import { frame3D } from '../../src/gait/frame.ts'
import { socket } from '../../src/motion/grip.ts'

export const props: Record<string, ConvexSupport> = {
  ball: { joints: ['base', 'top'], reach: () => 0.021 },
  rod: {
    joints: ['base', 'top'],
    reach: ({ x, y, z }) => Math.min(0.1 / Math.abs(x), 0.016 / Math.sqrt(y * y + z * z)),
  },
  box: {
    joints: ['base', 'top'],
    reach: ({ x, y, z }) => Math.min(0.027 / Math.abs(x), 0.019 / Math.abs(y), 0.017 / Math.abs(z)),
  },
}
export function grasp(rig: Rig, hand: 'left' | 'right', prop: ConvexSupport) {
  const zero = { x: 0, y: 0, z: 0 }
  const gaps: number[] = [],
    rotations: number[] = []
  poseFigure(
    rig,
    [
      gripPose(hand, prop),
      (local) => {
        rotations.push(...local.rotations)
        const frame = frame3D(local, rig, zero, 0)
        const { center, direction, suffix } = socket(frame, hand)
        for (const name of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
          const joint = rig.joints.find((item) => item.name === name + '_03' + suffix)!
          const pad = frame.place(joint.name, scale3D(joint.position3D, 0.7))
          const ray = subtract3D(pad, center)
          gaps.push(length3D(ray) - prop.reach(direction(ray), 0.5))
        }
      },
    ],
    compose(zero),
    [],
  )
  return { rotations, gaps }
}
