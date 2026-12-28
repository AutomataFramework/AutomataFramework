import { compose } from '../geometry/matrix.ts'
import { readRig, type Rig } from '../rig/rig.ts'
import { poseFigure } from '../rig/pose.ts'
import { boneNames } from '../rig/names.ts'
import type { SkinModel } from '../models/skins.ts'

const origin = { x: 0, y: 0, z: 0 }
export function rigFor(model: SkinModel) {
  if (!model.source.skins.length) return
  const rig = readRig(model, 'mesh', boneNames('own'))
  if (!rig.ok) throw Error(rig.problems[0]!.message)
  return rig.value
}
export function transforms(rig: Rig | undefined, rotations: Float32Array) {
  if (!rig) return
  const matrices: number[] = []
  poseFigure(
    rig,
    [
      (local) => {
        local.rotations = Array.from(rotations)
      },
    ],
    compose(origin),
    matrices,
  )
  return matrices
}

export function binding(model: SkinModel, rig: Rig | undefined) {
  if (!rig || !model.source.skins.length) return
  const { source } = model
  const skin = source.nodes.find((node) => node.skin !== undefined)?.skin
  if (skin === undefined) return
  return source.skins[skin]!.joints.map((node) =>
    rig.joints.findIndex((joint) => joint.name === source.nodes[node]!.name),
  )
}

export function restPose(rig?: Rig) {
  const rotations = Float32Array.from(rig?.joints.flatMap(({ rotation3D: { x, y, z, w } }) => [x, y, z, w]) ?? [])
  return { rig, rotations, matrices: transforms(rig, rotations) }
}
type Rest = ReturnType<typeof restPose>
type Skin = { joints?: number[]; weights?: number[] }
type Shape = { positions: Float64Array; axes?: Float64Array; radius?: Float64Array }

// Each check rotates one joint. Index every ancestor of each weighted joint once per point.
function descendants(rig: Rig, order: number[], joints: number[], weights: number[]) {
  const lists = rig.joints.map(() => [] as number[])
  for (let i = 0; i < weights.length; i++) {
    if (!weights[i]) continue
    const point = i >> 2
    for (let joint = order[joints[i]!]!; joint >= 0; joint = rig.joints[joint]!.parent) {
      const list = lists[joint]!
      if (list[list.length - 1] === point) break
      list.push(point)
    }
  }
  return lists.map((list) => Uint32Array.from(list))
}

function transform(
  matrix: ArrayLike<number>,
  start: number,
  values: ArrayLike<number>,
  index: number,
  into: Float64Array,
  point: boolean,
) {
  const x = values[index]!,
    y = values[index + 1]!,
    z = values[index + 2]!
  into[index] = matrix[start]! * x + matrix[start + 4]! * y + matrix[start + 8]! * z + (point ? matrix[start + 12]! : 0)
  into[index + 1] =
    matrix[start + 1]! * x + matrix[start + 5]! * y + matrix[start + 9]! * z + (point ? matrix[start + 13]! : 0)
  into[index + 2] =
    matrix[start + 2]! * x + matrix[start + 6]! * y + matrix[start + 10]! * z + (point ? matrix[start + 14]! : 0)
}

function dot(axes: Float64Array, a: number, b: number) {
  return axes[a]! * axes[b]! + axes[a + 1]! * axes[b + 1]! + axes[a + 2]! * axes[b + 2]!
}

// The largest absolute row sum of the axes' Gram matrix bounds every
// projected variance. Include a margin for floating-point projection error.
function reach(axes: Float64Array, i: number) {
  const j = i + 3,
    k = i + 6
  const xy = Math.abs(dot(axes, i, j)),
    yz = Math.abs(dot(axes, j, k)),
    zx = Math.abs(dot(axes, i, k))
  return (
    Math.sqrt(Math.max(dot(axes, i, i) + xy + zx, dot(axes, j, j) + xy + yz, dot(axes, k, k) + yz + zx)) *
    (1 + 32 * Number.EPSILON)
  )
}

export function skinPose(
  rest: Rest,
  order: number[] | undefined,
  skin: Skin | undefined,
  source: Shape,
  target: Shape,
  extent = 0,
) {
  const { rig, matrices } = rest
  const { joints, weights } = skin ?? {}
  const lists = rig && order && joints && weights ? descendants(rig, order, joints, weights) : []
  const blend = new Float64Array(16)
  function apply(point: number, pose?: number[]) {
    const offset = point * 4
    if (pose && joints && weights && order) {
      let start = 16 * order[joints[offset]!]!
      let matrix: ArrayLike<number> = pose
      if (weights[offset] !== 1 || weights[offset + 1] || weights[offset + 2] || weights[offset + 3]) {
        blend.fill(0)
        for (let j = offset; j < offset + 4; j++) {
          const weight = weights[j]!
          if (!weight) continue
          const bone = 16 * order[joints[j]!]!
          // Only the three affine rows contribute to positions and axes.
          blend[0]! += pose[bone]! * weight
          blend[1]! += pose[bone + 1]! * weight
          blend[2]! += pose[bone + 2]! * weight
          blend[4]! += pose[bone + 4]! * weight
          blend[5]! += pose[bone + 5]! * weight
          blend[6]! += pose[bone + 6]! * weight
          blend[8]! += pose[bone + 8]! * weight
          blend[9]! += pose[bone + 9]! * weight
          blend[10]! += pose[bone + 10]! * weight
          blend[12]! += pose[bone + 12]! * weight
          blend[13]! += pose[bone + 13]! * weight
          blend[14]! += pose[bone + 14]! * weight
        }
        matrix = blend
        start = 0
      }
      transform(matrix, start, source.positions, point * 3, target.positions, true)
      if (source.axes && target.axes)
        for (let i = point * 9; i < point * 9 + 9; i += 3) transform(matrix, start, source.axes, i, target.axes, false)
    }
    if (target.axes && target.radius) {
      target.radius[point] = extent * reach(target.axes, point * 9)
    }
  }
  target.positions.set(source.positions)
  if (source.axes) target.axes!.set(source.axes)
  for (let i = 0; i < source.positions.length / 3; i++) apply(i, matrices)
  const positions = target.positions.slice(),
    axes = target.axes?.slice(),
    radius = target.radius?.slice()
  let previous: Uint32Array | undefined
  return (joint: number, pose?: number[]) => {
    const moved = lists[joint]
    if (previous && moved !== previous)
      for (let k = 0; k < previous.length; k++) {
        const point = previous[k]!
        for (let i = point * 3; i < point * 3 + 3; i++) target.positions[i] = positions[i]!
        if (axes) {
          for (let i = point * 9; i < point * 9 + 9; i++) target.axes![i] = axes[i]!
          target.radius![point] = radius![point]!
        }
      }
    previous = moved
    if (moved) for (let k = 0; k < moved.length; k++) apply(moved[k]!, pose)
    return !!moved?.length
  }
}
