import { sine, cosine, multiplyQuaternions3D } from '@automataframework/core'
import { compose3D, type Matrix4 } from '../geometry/matrix.ts'
import { readRig3D, type Rig3D } from '../rig/rig.ts'
import { poseFigure3D } from '../rig/pose.ts'
import { boneNames3D } from '../rig/names.ts'
import type { SkinModel3D } from '../models/skins.ts'
import type { Splats3D } from '../models/splats.ts'

// The clearance suite's rest pose and ten joint bends, in local degrees.
const bends: Record<string, readonly ['x' | 'y' | 'z', number]> = {
  spine_01: ['x', 12],
  spine_03: ['y', -15],
  spine_04: ['z', 10],
  spine_05: ['x', -12],
  upperarm_l: ['z', 20],
  upperarm_r: ['z', -20],
  lowerarm_l: ['x', 20],
  lowerarm_r: ['x', -20],
  neck_01: ['y', 18],
  thigh_l: ['x', 15],
}
const origin = { x: 0, y: 0, z: 0 }
export function rigFor(model: SkinModel3D) {
  if (!model.source.skins.length) return
  const rig = readRig3D(model, 'mesh', boneNames3D('own'))
  if (!rig.ok) throw Error(rig.problems[0]!.message)
  return rig.value
}
export function posesFor(rig?: Rig3D) {
  return rig ? ['rest', ...Object.keys(bends)] : ['rest']
}
export function transforms(rig: Rig3D | undefined, pose: string) {
  if (!rig) return
  const bend = bends[pose]
  if (!bend && pose !== 'rest') throw new RangeError('Unknown check pose ' + pose)
  const matrices: number[] = []
  poseFigure3D(
    rig,
    [
      ({ rotations }) => {
        const index = rig.joints.findIndex((joint) => joint.name === pose)
        if (!bend || index < 0) return
        const angle = (bend[1] * Math.PI) / 360
        const delta = { ...origin, w: cosine(angle), [bend[0]]: sine(angle) }
        const turn = multiplyQuaternions3D(rig.joints[index]!.rotation3D, delta)
        rotations.splice(index * 4, 4, turn.x, turn.y, turn.z, turn.w)
      },
    ],
    compose3D(origin),
    matrices,
  )
  return matrices
}

export function binding(model: SkinModel3D, rig: Rig3D | undefined) {
  if (!rig || !model.source.skins.length) return
  const { source } = model
  const skin = source.nodes.find((node) => node.skin !== undefined)?.skin
  if (skin === undefined) return
  return source.skins[skin]!.joints.map((node) =>
    rig.joints.findIndex((joint) => joint.name === source.nodes[node]!.name),
  )
}
type Weights = { joints: number[]; weights: number[] }
export function deform(
  values: number[],
  skin: Weights | undefined,
  order: number[] | undefined,
  matrices: number[] | undefined,
  axes?: Float64Array,
) {
  if (!skin || !order || !matrices) return Float64Array.from(values)
  const result = new Float64Array(values.length)
  const local = new Float64Array(16)
  for (let i = 0; i < values.length; i += 3) {
    local.fill(0)
    for (let j = (4 * i) / 3; j < (4 * i) / 3 + 4; j++) {
      const weight = skin.weights[j]!
      if (!weight) continue
      const start = 16 * order[skin.joints[j]!]!
      for (let k = 0; k < 16; k++) local[k]! += matrices[start + k]! * weight
    }
    transform(local, values, i, result)
    if (axes) {
      local.fill(0, 12)
      for (let k = i * 3; k < i * 3 + 9; k += 3) transform(local, axes, k, axes)
    }
  }
  return result
}
function transform(matrix: Float64Array, values: ArrayLike<number>, index: number, into: Float64Array) {
  const x = values[index]!,
    y = values[index + 1]!,
    z = values[index + 2]!
  for (let row = 0; row < 3; row++)
    into[index + row] = matrix[row]! * x + matrix[row + 4]! * y + matrix[row + 8]! * z + matrix[row + 12]!
}
export function ellipsoids({ positions, rotations, scales, matrix, count }: Splats3D) {
  const axes = new Float64Array(count * 9)
  const centres = Float64Array.from(positions)
  const local: Matrix4 = new Float32Array(16)
  for (let i = 0; i < count; i++) {
    const j = i * 4,
      k = i * 3
    const rotation = { x: rotations[j]!, y: rotations[j + 1]!, z: rotations[j + 2]!, w: rotations[j + 3]! }
    const size = { x: scales[k]!, y: scales[k + 1]!, z: scales[k + 2]! }
    compose3D(origin, rotation, size, local)
    for (let axis = 0; axis < 3; axis++)
      for (let row = 0; row < 3; row++) {
        const value =
          matrix[row]! * local[4 * axis]! +
          matrix[row + 4]! * local[4 * axis + 1]! +
          matrix[row + 8]! * local[4 * axis + 2]!
        axes[i * 9 + axis * 3 + row] = value
        if (!axis)
          centres[k + row] =
            matrix[row]! * positions[k]! +
            matrix[row + 4]! * positions[k + 1]! +
            matrix[row + 8]! * positions[k + 2]! +
            matrix[row + 12]!
      }
  }
  return { axes, centres: Array.from(centres) }
}
