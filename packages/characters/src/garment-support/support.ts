import { bakeDigest, checkPoses, digestValues } from '@automataframework/3d/bake'
import { boneNames, humanJoints, type BoneMap, type HumanBone, compose, poseFigure } from '@automataframework/3d/scene'
import { add3D, dot, subtract3D, type Vector3D } from '@automataframework/core'
import type { shapeFace } from '../body/face.ts'
import type { ConvexSupport } from '../gait/motion-intent.ts'
import { convexHull } from './hull.ts'

export type { ConvexSupport } from '../gait/motion-intent.ts'
export type Segment = ConvexSupport & ReturnType<typeof convexHull>
export type GarmentSupports = {
  collars: Segment[]
  hat: { brimY: number; inside: (origin: Vector3D, ray: Vector3D) => number } | undefined
}
type Poses = ReturnType<typeof checkPoses>
type BodyMesh = ReturnType<typeof shapeFace>
type Binding = Pick<BodyMesh, 'joints' | 'weights'>
const zero = { x: 0, y: 0, z: 0 }
const read = (array: ArrayLike<number>, at: number) => ({ x: array[at]!, y: array[at + 1]!, z: array[at + 2]! })

export function poseMatrices(body: BodyMesh, poses: Poses) {
  return poses.map(({ rotations }) => {
    const matrices: number[] = []
    poseFigure(
      body.rig,
      [
        (pose) => {
          pose.rotations = Array.from(rotations)
        },
      ],
      compose(zero),
      matrices,
    )
    return matrices
  })
}
export function posed(
  point: Vector3D,
  mesh: Binding,
  vertex: number,
  matrices: number[],
  into: Vector3D = { x: 0, y: 0, z: 0 },
) {
  let x = 0,
    y = 0,
    z = 0
  for (let slot = vertex * 4; slot < vertex * 4 + 4; slot++) {
    const weight = mesh.weights[slot]!
    if (!weight) continue
    const offset = mesh.joints[slot]! * 16
    x +=
      weight *
      (matrices[offset]! * point.x +
        matrices[offset + 4]! * point.y +
        matrices[offset + 8]! * point.z +
        matrices[offset + 12]!)
    y +=
      weight *
      (matrices[offset + 1]! * point.x +
        matrices[offset + 5]! * point.y +
        matrices[offset + 9]! * point.z +
        matrices[offset + 13]!)
    z +=
      weight *
      (matrices[offset + 2]! * point.x +
        matrices[offset + 6]! * point.y +
        matrices[offset + 10]! * point.z +
        matrices[offset + 14]!)
  }
  into.x = x
  into.y = y
  into.z = z
  return into
}
/** Express a skinned vertex in the rest frame of the joint carrying its support. */
export function relativeTo(owner: number, point: Vector3D, mesh: Binding, vertex: number, transform: number[]) {
  const base = owner * 16
  const local = subtract3D(posed(point, mesh, vertex, transform), read(transform, base + 12))
  return {
    x: dot(local, read(transform, base)),
    y: dot(local, read(transform, base + 4)),
    z: dot(local, read(transform, base + 8)),
  }
}

function segments(body: BodyMesh, poses: Poses, map?: BoneMap) {
  const { joints } = body.rig
  const resolve = boneNames()
  const aliases = new Map<string, string>()
  const explicit = new Map<string, string>()
  for (const part of Object.keys(humanJoints) as HumanBone[]) {
    const name = humanJoints[part]
    const named = map?.[part]
    if (named !== undefined) explicit.set(named, name)
    else {
      aliases.set(resolve(name), name)
      aliases.set(part, name)
    }
  }
  const replaced = new Set(explicit.values())
  const names = joints.map(
    ({ name }) =>
      explicit.get(name) ?? aliases.get(name) ?? aliases.get(resolve(name)) ?? (replaced.has(name) ? undefined : name),
  )
  const chains = [
    ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'spine_04', 'spine_05', 'neck_01', 'neck_02', 'head'],
    ...['_l', '_r'].flatMap((side) =>
      [
        ['clavicle', 'upperarm', 'lowerarm', 'hand', 'middle_01'],
        ['thigh', 'calf', 'foot', 'ball'],
      ].map((chain) => chain.map((name) => name + side)),
    ),
  ]
  const ends = new Map<number, number>()
  for (const chain of chains.map((path) => path.filter((name) => names.includes(name))))
    for (const [index, name] of chain.entries()) {
      const from = names.indexOf(name),
        to = names.indexOf(chain[index + 1] ?? name)
      if (from >= 0 && to >= 0) ends.set(from, to)
    }
  const clouds = new Map<number, Vector3D[]>()
  const matrices = poseMatrices(body, poses)
  for (let vertex = 0; vertex < body.positions.length / 3; vertex++) {
    let best = vertex * 4
    for (let slot = best + 1; slot < vertex * 4 + 4; slot++) if (body.weights[slot]! > body.weights[best]!) best = slot
    let owner = body.joints[best]!
    while (owner >= 0 && !ends.has(owner)) owner = joints[owner]!.parent
    if (owner < 0) continue
    const points = clouds.get(owner) ?? []
    clouds.set(owner, points)
    const original = read(body.positions, vertex * 3)
    points.push(original)
    for (const transform of matrices) {
      const point = relativeTo(owner, original, body, vertex, transform)
      const offset = subtract3D(point, original)
      if (dot(offset, offset) > 1e-10) points.push(point)
    }
  }
  const origin = (index: number) => read(joints[index]!.bind, 12)
  return [...clouds].flatMap(([index, points]) => {
    const next = ends.get(index)!
    if (points.length < 4) return []
    const start = origin(index)
    const parent = joints[index]!.parent
    const end =
      index !== next
        ? origin(next)
        : parent >= 0
          ? add3D(start, subtract3D(start, origin(parent)))
          : { ...start, y: start.y + 1 }
    return [convexHull([names[index]!, names[next]!], start, end, points)]
  })
}

const cache = new Map<string, Segment[]>()
const warm = new WeakMap<BodyMesh, { poses?: Poses | undefined; map?: BoneMap | undefined; result: Segment[] }>()

export function supportKey(body: BodyMesh, checks: Poses, map?: BoneMap) {
  const positions = digestValues(body.positions)
  const joints = digestValues(Uint32Array.from(body.joints))
  const weights = digestValues(Float64Array.from(body.weights))
  const rotations = digestValues(Float32Array.from(checks.flatMap((pose) => Array.from(pose.rotations))))
  return bakeDigest(JSON.stringify([positions, body.rig.joints, map, joints, weights, rotations]))
}
export function bodySupports(body: BodyMesh, poses?: Poses, map?: BoneMap): readonly Segment[] {
  const prior = warm.get(body)
  if (prior && prior.poses === poses && prior.map === map) return prior.result
  const checks = poses ?? checkPoses(body.rig, map)
  const key = supportKey(body, checks, map)
  let result = cache.get(key)
  if (!result) {
    result = segments(body, checks, map)
    if (cache.size >= 4) cache.delete(cache.keys().next().value!)
    cache.set(key, result)
  }
  warm.set(body, { poses, map, result })
  return result
}
export function clearPoint(point: Vector3D, supports: readonly Segment[], ease: number) {
  for (let pass = 0; pass < 8; pass++) {
    let moved = false
    for (const support of supports) {
      const delta = support.contact(point, ease)
      if (!delta) continue
      point = add3D(point, delta)
      moved = true
    }
    if (!moved) break
  }
  return point
}

export function tailor(points: Float32Array, supports: readonly Segment[], ease: number) {
  const result = points.slice()
  for (let i = 0; i < result.length; i += 3) {
    const point = clearPoint(read(result, i), supports, ease)
    result.set([point.x, point.y, point.z], i)
  }
  return result
}
