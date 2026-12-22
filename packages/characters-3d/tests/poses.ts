import { frame3D } from '../src/features/gait/frame.ts'
import { compose3D, poseFigure3D, type Rig3D } from '@automataframework/3d/scene'
type Mesh = { positions: ArrayLike<number>; joints: number[]; weights: number[] }
export const poses: [string, number, number][] = [
  ['pelvis', 0, 0],
  ['spine_01', 0, 12],
  ['spine_03', 1, -15],
  ['spine_04', 2, 10],
  ['spine_05', 0, -12],
  ['upperarm_l', 2, 20],
  ['upperarm_r', 2, -20],
  ['lowerarm_l', 0, 20],
  ['lowerarm_r', 0, -20],
  ['neck_01', 1, 18],
  ['thigh_l', 0, 15],
]
export function matrices(body: { rig: Rig3D }, [name, axis, degrees]: (typeof poses)[number]) {
  const result: number[] = []
  poseFigure3D(
    body.rig,
    [
      (pose, rig) => {
        const i = 4 * rig.joints.findIndex((joint) => joint.name === name)
        const angle = (degrees * Math.PI) / 360
        const rotation = pose.rotations.slice(i, i + 4)
        for (let j = 0; j < 3; j++) {
          const delta =
            j === axis ? rotation[3]! : j === (axis + 1) % 3 ? rotation[(axis + 2) % 3]! : -rotation[(axis + 1) % 3]!
          pose.rotations[i + j] = rotation[j]! * Math.cos(angle) + delta * Math.sin(angle)
        }
        pose.rotations[i + 3] = rotation[3]! * Math.cos(angle) - rotation[axis]! * Math.sin(angle)
      },
    ],
    compose3D({ x: 0, y: 0, z: 0 }),
    result,
  )
  return result
}
export function skin(mesh: Mesh, transforms: number[]) {
  return Array.from({ length: mesh.positions.length / 3 }, (_, vertex) => {
    const point = [0, 0, 0]
    for (let slot = 0; slot < 4; slot++) {
      const index = vertex * 4 + slot
      for (let row = 0; row < 3; row++) {
        const start = mesh.joints[index]! * 16 + row
        let value = transforms[start + 12]!
        for (let k = 0; k < 3; k++) value += transforms[start + k * 4]! * mesh.positions[vertex * 3 + k]!
        point[row] = point[row]! + mesh.weights[index]! * value
      }
    }
    return { x: point[0]!, y: point[1]!, z: point[2]! }
  })
}

export function fold(rig: Rig3D, name: string, degrees: number) {
  const origin = { x: 0, y: 0, z: 0 }
  const result: number[] = []
  poseFigure3D(
    rig,
    [(local) => frame3D(local, rig, origin, 0).rotate(name, 'x', (degrees * Math.PI) / 180)],
    compose3D(origin),
    result,
  )
  return result
}

export function displace(
  points: { x: number; y: number; z: number }[],
  binding: { joints: ArrayLike<number>; weights: ArrayLike<number> },
  offsets: Float32Array,
) {
  for (const [i, point] of points.entries()) {
    for (let slot = 4 * i; slot < 4 * i + 4; slot++) {
      const at = binding.joints[slot]! * 4
      point.x += binding.weights[slot]! * offsets[at]!
      point.y += binding.weights[slot]! * offsets[at + 1]!
      point.z += binding.weights[slot]! * offsets[at + 2]!
    }
  }
}

export function yaw(transforms: number[], degrees: number) {
  const angle = (degrees * Math.PI) / 180
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const result = transforms.slice()
  for (let i = 0; i < result.length; i += 4) {
    result[i] = c * transforms[i]! + s * transforms[i + 2]!
    result[i + 2] = c * transforms[i + 2]! - s * transforms[i]!
  }
  return result
}
