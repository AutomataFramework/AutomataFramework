import { add3D, cross, dot, normalize3D, scale3D, subtract3D, type Vector3D } from '../../packages/core/src/index.ts'
import { compose, humanJoints, poseFigure, type Rig, type LocalPose } from '../../packages/3d/src/scene.ts'
import { rotation } from '../../packages/3d/src/geometry/two-bone.ts'
import { vector } from '../../packages/3d/src/pose/pose-intent.ts'
import { poseFrame } from '../../packages/3d/src/pose/solver.ts'
import { blend } from '../../packages/3d/src/rig/clips.ts'
import type { FittedClip } from '../../packages/world-builder/src/clip-import/fit.ts'
import type { posedMeshes } from './skin.ts'

function armChain(rig: Rig, side: 'left' | 'right') {
  const joint = (name: string) => rig.joints.findIndex((entry) => entry.name === name)
  const upper = joint(humanJoints[`${side}UpperArm`])
  const lower = joint(humanJoints[`${side}LowerArm`])
  const hand = joint(humanJoints[`${side}Hand`])
  const rest = normalize3D(subtract3D(vector(rig.joints[lower]!.bind), vector(rig.joints[upper]!.bind)))
  return { upper, lower, hand, rest }
}

function swingArm(
  { upper, lower, hand, rest }: ReturnType<typeof armChain>,
  frame: ReturnType<typeof poseFrame>,
  across: Vector3D,
  local: LocalPose,
  rig: Rig,
) {
  const point = (index: number) => vector(frame.world(index))
  const arm = normalize3D(subtract3D(point(lower), point(upper)))
  const forearm = normalize3D(subtract3D(point(hand), point(lower)))
  // Share the shoulder spread between capture and rest. Project the forearm
  // into the plane spanned by this arm and the forward swing direction.
  const out = add3D(arm, scale3D(across, ((rest.x - dot(arm, across)) * 2) / 3))
  // A straight arm follows the shoulders. As the elbow flexes, bias its
  // swing toward model forward so torso yaw cannot sweep a hand across the body.
  const flexion = 1 - dot(arm, forearm)
  const forward = add3D(cross(out, across), { x: 0, y: 0, z: flexion })
  const normal = normalize3D(cross(out, forward))
  const pump = subtract3D(forearm, scale3D(normal, dot(forearm, normal)))
  // The shoulder plane can point inward at full flexion. Keep its lift and
  // reach, but carry the rig's outward spread in model space on both sides.
  pump.x = rest.x
  frame.bones([upper, lower, hand], { upper: rotation(arm, out), lower: rotation(forearm, pump) }, 1)
  // The captured wrists have different resting bends. Keep a small share of each turn.
  const { x, y, z, w } = rig.joints[hand]!.rotation3D
  local.rotations.splice(hand * 4, 4, ...blend([x, y, z, w], local.rotations.slice(hand * 4, hand * 4 + 4), 0.08, 4))
}

// Keep this constraint on locomotion. A reach or a gesture can deliberately cross the torso.
export function fitStride({ rig, tracks }: FittedClip, meshes: ReturnType<typeof posedMeshes>) {
  const left = armChain(rig, 'left')
  const right = armChain(rig, 'right')
  const turns = tracks.filter((track) => track.path === 'rotation')
  const hips = tracks.find((track) => track.path === 'translation')!
  const matrices: number[] = []
  let lowest = Infinity
  for (let tick = 0; tick < hips.values.length / 3; tick++) {
    const start = tick * 4
    poseFigure(
      rig,
      [
        (local, skeleton, root) => {
          local.positions.splice(hips.node * 3, 3, ...hips.values.subarray(tick * 3, tick * 3 + 3))
          for (const { node, values } of turns)
            local.rotations.splice(node * 4, 4, ...values.subarray(start, start + 4))
          const frame = poseFrame(local, skeleton, root)
          const across = normalize3D(subtract3D(vector(frame.world(left.upper)), vector(frame.world(right.upper))))
          for (const chain of [left, right]) {
            const { upper, lower, hand } = chain
            swingArm(chain, frame, across, local, skeleton)
            for (const node of [upper, lower, hand]) {
              const values = turns.find((turn) => turn.node === node)!.values
              values.set(
                local.rotations.slice(node * 4, node * 4 + 4).map((value) => Math.round(value * 32767) / 32767),
                start,
              )
            }
          }
        },
      ],
      compose({ x: 0, y: 0, z: 0 }),
      matrices,
    )
    for (const mesh of meshes) {
      const points = mesh(matrices)
      for (let index = 1; index < points.length; index += 3) lowest = Math.min(lowest, points[index]!)
    }
  }
  // Interpolating bent legs can lower a sole by another 7 mm between gaits.
  // A constant lift preserves the captured rise, flight and landing.
  const lift = Math.max(0.008, 0.001 - lowest)
  for (let index = 1; index < hips.values.length; index += 3)
    hips.values[index] = Math.round((hips.values[index]! + lift) * 10000) / 10000
}
