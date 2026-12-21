import { jointLimit3D } from '../bone-rows/rows.ts'
import { trait, cross3D, dot3D, length3D, type Vector3D, type Result } from '@automataframework/core'
import { compose3D, multiply3D, type Matrix4, type Quaternion3D } from '../maths/matrix.ts'
import { readSkin3D, type SkinModel3D } from '../gltf-skins/read.ts'
import { boneNames3D, type BoneNames3D } from '../bone-names/names.ts'

export const rig3D = trait('rig3D', () => ({ figure: '', joints: [] as string[] }))
export type RigJoint3D = {
  name: string
  parent: number
  position3D: Vector3D
  rotation3D: Quaternion3D
  scale3D: Vector3D
  inverseBind: Matrix4
  bind: Matrix4
}
export type Rig3D = { joints: readonly RigJoint3D[] }

const vector = (values: ArrayLike<number>, start = 0) => ({
  x: values[start]!,
  y: values[start + 1]!,
  z: values[start + 2]!,
})
function inverse(matrix: Matrix4) {
  const first = vector(matrix),
    second = vector(matrix, 4),
    third = vector(matrix, 8),
    position = vector(matrix, 12)
  const rows = [cross3D(second, third), cross3D(third, first), cross3D(first, second)]
  const determinant = dot3D(first, rows[0]!)
  if (!determinant) return
  const result = new Float32Array(16)
  for (const [index, row] of rows.entries()) {
    result[index] = row.x / determinant
    result[index + 4] = row.y / determinant
    result[index + 8] = row.z / determinant
    result[index + 12] = -dot3D(row, position) / determinant
  }
  result[15] = 1
  return result
}
export function nodeMatrix3D(node: SkinModel3D['source']['nodes'][number]) {
  if (node.matrix) return new Float32Array(node.matrix)
  const turn = node.rotation
  return compose3D(
    vector(node.translation ?? [0, 0, 0]),
    turn && { ...vector(turn), w: turn[3] },
    node.scale && vector(node.scale),
  )
}
export function decompose3D(matrix: Matrix4) {
  const first = vector(matrix),
    second = vector(matrix, 4),
    third = vector(matrix, 8)
  const scales = [length3D(first), length3D(second), length3D(third)]
  const determinant = dot3D(first, cross3D(second, third))
  if (!determinant) return
  if (determinant < 0) scales[0] = -scales[0]!
  const at = (row: number, column: number) => matrix[4 * column + row]! / scales[column]!
  const trace = at(0, 0) + at(1, 1) + at(2, 2)
  const turn = [0, 0, 0, 0]
  if (trace > 0) {
    const twice = Math.sqrt(1 + trace)
    turn[3] = twice / 2
    for (let axis = 0; axis < 3; axis++) {
      const next = (axis + 1) % 3,
        last = (axis + 2) % 3
      turn[axis] = (at(last, next) - at(next, last)) / (2 * twice)
    }
  } else {
    let axis = at(1, 1) > at(0, 0) ? 1 : 0
    if (at(2, 2) > at(axis, axis)) axis = 2
    const next = (axis + 1) % 3,
      last = (axis + 2) % 3
    const twice = Math.sqrt(1 + 2 * at(axis, axis) - trace)
    turn[axis] = twice / 2
    turn[3] = (at(last, next) - at(next, last)) / (2 * twice)
    for (const other of [next, last]) turn[other] = (at(axis, other) + at(other, axis)) / (2 * twice)
  }
  return { position3D: vector(matrix, 12), rotation3D: { ...vector(turn), w: turn[3]! }, scale3D: vector(scales) }
}
function failure(file: string, reason: string, fix: string) {
  return { ok: false as const, problems: [{ file, line: 1, message: file + ' ' + reason + '.', fix }] }
}
function namedSkin(model: SkinModel3D, file: string, names: BoneNames3D) {
  const skin = readSkin3D(model, file)
  if (!skin.ok) return skin
  const joints = skin.value.joints
  if (joints.length > jointLimit3D)
    return failure(
      file,
      'has ' + joints.length + ' joints and a figure can have ' + jointLimit3D,
      'Remove the joints that move no point, such as twist and IK joints.',
    )
  const seen = new Map<string, string>()
  for (const joint of joints) {
    const name = names(joint.name)
    if (seen.has(name))
      return failure(
        file,
        'maps both ' + seen.get(name) + ' and ' + joint.name + ' to ' + name,
        'Give each joint a different rig name.',
      )
    seen.set(name, joint.name)
    joint.name = name
  }
  return { ok: true as const, value: joints }
}
export function readRig3D(model: SkinModel3D, file: string, names = boneNames3D()): Result<Rig3D> {
  const skin = namedSkin(model, file, names)
  if (!skin.ok) return skin
  const { nodes, animations } = model.source
  const animated = new Set(animations.flatMap((clip) => clip.channels.map((channel) => channel.target.node)))
  const joints: RigJoint3D[] = []
  const order = new Map<number, number>([[-1, -1]])
  while (joints.length < skin.value.length) {
    const index = skin.value.findIndex(({ parent }, slot) => !order.has(slot) && order.has(parent))
    if (index < 0) return failure(file, 'has a loop in its joints', 'Export a tree of joints.')
    const { name, node, parent, inverseBind, ancestors } = skin.value[index]!
    let matrix = nodeMatrix3D(nodes[node]!)
    for (const ancestor of ancestors) {
      const plain = nodes[ancestor]!
      if (animated.has(ancestor))
        return failure(file, 'animates ' + (plain.name || ancestor) + ' above ' + name, 'Move its keys to a joint.')
      matrix = multiply3D(nodeMatrix3D(plain), matrix)
    }
    const transform = decompose3D(matrix),
      bind = inverse(inverseBind)
    if (!transform || !bind) return failure(file, 'has a singular transform on ' + name, 'Export nonzero joint scales.')
    order.set(index, joints.length)
    joints.push({ name, parent: order.get(parent)!, ...transform, inverseBind, bind })
  }
  return { ok: true, value: { joints } }
}
export function remapJoints3D(rig: Rig3D, model: SkinModel3D, file: string, names = boneNames3D()): Result<number[]> {
  const skin = namedSkin(model, file, names)
  if (!skin.ok) return skin
  const mapping: number[] = []
  for (const { name } of skin.value) {
    const index = rig.joints.findIndex((joint) => joint.name === name)
    if (index < 0)
      return failure(file, 'uses ' + name + ', which the rig lacks', 'Export both surfaces with the same joint names.')
    mapping.push(index)
  }
  return { ok: true, value: mapping }
}
