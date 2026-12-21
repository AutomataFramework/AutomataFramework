import { add3D, cross3D, dot3D, normalize3D, subtract3D, type Result, type Vector3D } from '@automataframework/core'
import {
  boneNames3D,
  compose3D,
  multiply3D,
  readGlb3D,
  readRig3D,
  readSkin3D,
  transform3D,
  type Rig3D,
  type RigJoint3D,
} from '@automataframework/3d/scene'
import { controls, controlLimits3D, type Base3D } from '../appearance-schema/controls.ts'
import type { Appearance3D } from '../appearance-schema/schema.ts'

type Body = Appearance3D['body']
const zero = { x: 0, y: 0, z: 0 }
const scale = ({ x, y, z }: Vector3D, factor: number) => ({ x: x * factor, y: y * factor, z: z * factor })
const point = (values: Float32Array, offset: number) => ({
  x: values[offset]!,
  y: values[offset + 1]!,
  z: values[offset + 2]!,
})
const origin = (joint: RigJoint3D) => point(joint.bind, 12)

function unwrap<Value>(result: Result<Value>) {
  if (!result.ok) throw new Error(result.problems[0]!.message)
  return result.value
}

export function smoothNormals3D(positions: Float32Array, indices: number[]) {
  // UV splits share an area-weighted normal across the seam.
  const sums = new Map<string, Vector3D>()
  const vertices = Array.from({ length: positions.length / 3 }, (_, index) => {
    const position = point(positions, index * 3)
    const key = [position.x, position.y, position.z].join()
    const sum = sums.get(key) ?? { ...zero }
    sums.set(key, sum)
    return { position, sum }
  })
  for (let index = 0; index < indices.length; index += 3) {
    const first = vertices[indices[index]!]!,
      second = vertices[indices[index + 1]!]!,
      third = vertices[indices[index + 2]!]!
    const normal = cross3D(subtract3D(second.position, first.position), subtract3D(third.position, first.position))
    for (const { sum } of [first, second, third]) add3D(sum, normal, sum)
  }
  const normals = new Float32Array(positions.length)
  for (const [index, { sum }] of vertices.entries()) {
    const { x, y, z } = normalize3D(sum)
    normals.set([x, y, z], index * 3)
  }
  return normals
}

function pitch(degrees: number) {
  // Fixed polynomial for the half angle in [-pi/12, pi/12].
  const angle = (degrees * Math.PI) / 360,
    square = angle * angle
  const x = angle * (1 - square * (1 / 6 - square * (1 / 120 - square * (1 / 5040 - square / 362880))))
  return { x, y: 0, z: 0, w: Math.sqrt(1 - x * x) }
}

function regions(rig: Rig3D, body: Body) {
  const amount = (key: keyof Body) => body[key] - 0.5
  const frame = amount('frame') * 0.22,
    muscle = amount('muscle') * 0.25
  const shoulders = frame + amount('shoulders') * 0.32,
    hips = frame + amount('hips') * 0.32
  const posture = amount('posture') * 0.22 + amount('age') * 0.06
  const turn = pitch(body.headTilt),
    rotation = compose3D(zero, turn)
  const headScale = 1 + amount('head') * 0.25 - amount('age') * 0.12
  const maps: ((position: Vector3D) => Vector3D)[] = []
  for (const [index, joint] of rig.joints.entries()) {
    const start = origin(joint)
    const moved = maps[joint.parent]?.(start) ?? start
    const name = joint.name.split('_')[0]!
    const end = rig.joints.find((child) => child.parent === index)
    const axis = end ? normalize3D(subtract3D(origin(end), start)) : zero
    function limb(length: number, girth: number) {
      return (offset: Vector3D) => add3D(scale(offset, 1 + girth), scale(axis, (length - girth) * dot3D(axis, offset)))
    }
    function trunk(width: number, depth: number, length: number) {
      return ({ x, y, z }: Vector3D) => ({ x: x * (1 + width), y: y * (1 + length), z: z * (1 + depth) + y * posture })
    }
    function deformation() {
      switch (name) {
        case 'pelvis':
          return trunk(hips, frame, 0)
        case 'spine': {
          const chest = joint.name >= 'spine_04'
          const width = chest ? shoulders : frame + amount('waist') * 0.3
          const depth = frame + (chest ? amount('chest') * 0.32 + muscle : amount('waist') * 0.3)
          return trunk(width, depth, amount('torso') * 0.25)
        }
        case 'clavicle':
          return trunk(shoulders, muscle, 0)
        case 'neck':
          return trunk(frame, frame, amount('neck') * 0.34)
        case 'head':
          return (offset: Vector3D) => scale(transform3D(rotation, offset, 0), headScale)
        case 'upperarm':
          return limb(amount('arms') * 0.3, frame + muscle)
        case 'lowerarm':
          return limb(amount('arms') * 0.3, frame + muscle + amount('forearms') * 0.28)
        case 'thigh':
          return limb(amount('legs') * 0.24, frame + muscle + amount('thighs') * 0.28)
        case 'calf':
          return limb(amount('legs') * 0.24, frame + muscle + amount('calves') * 0.28)
        case 'foot':
        case 'ball':
          return (offset: Vector3D) => scale(offset, 1 + amount('feet') * 0.3)
        default:
          return (offset: Vector3D) => scale(offset, 1 + amount('hands') * 0.3)
      }
    }
    const deform = deformation()
    const taper = name === 'lowerarm' ? amount('wrists') : name === 'calf' ? amount('ankles') : 0
    maps.push((position) => {
      const offset = subtract3D(position, start)
      const result = add3D(moved, deform(offset))
      if (!taper || !end) return result
      const distance = subtract3D(position, origin(end))
      const radial = subtract3D(distance, scale(axis, dot3D(axis, distance)))
      return add3D(result, scale(radial, (taper * 0.4) / (1 + 100 * dot3D(distance, distance))))
    })
  }
  return { maps, turn, headScale }
}

function moveRig(rig: Rig3D, places: Vector3D[], tilt: ReturnType<typeof pitch>): Rig3D {
  const joints = rig.joints.map((joint, index) => {
    const place = places[index]!,
      parent = rig.joints[joint.parent]
    const local = parent ? transform3D(parent.inverseBind, subtract3D(place, places[joint.parent]!), 0) : place
    const position3D = { x: local.x, y: local.y, z: local.z }
    const turn = joint.name === 'head' ? tilt : pitch(0)
    const from = origin(joint)
    const change = multiply3D(compose3D(place, turn), compose3D(scale(from, -1)))
    const undo = multiply3D(compose3D(from, { ...turn, x: -turn.x }), compose3D(scale(place, -1)))
    const bind = multiply3D(change, joint.bind),
      inverseBind = multiply3D(joint.inverseBind, undo)
    if (!turn.x || !parent) return { ...joint, position3D, bind, inverseBind }
    // Express the world pitch in the neck's frame before composing the local rest rotation.
    const axis = transform3D(parent.inverseBind, turn, 0),
      prior = joint.rotation3D
    const vector = add3D(add3D(scale(prior, turn.w), scale(axis, prior.w)), cross3D(axis, prior))
    const rotation3D = { ...vector, w: turn.w * prior.w - dot3D(axis, prior) }
    return { ...joint, position3D, rotation3D, bind, inverseBind }
  })
  return { joints }
}

export function sculptBody3D(base: Base3D, input: Body, file: string, bytes: Uint8Array) {
  const body = controls.body.parse(input)
  const model = unwrap(readGlb3D(file, bytes))
  const rig = unwrap(readRig3D(model, file, boneNames3D('own')))
  const skin = unwrap(readSkin3D(model, file))
  if (rig.joints.length !== 63 || rig.joints.some(({ name }, index) => name !== skin.joints[index]!.name))
    throw new Error('Expected the 63 base joints in skin order.')
  const { indices, coordinates, material, positions: source } = model.meshes[0]!
  const { weights, joints } = skin.primitives[0]!
  const reference = new Float32Array(source),
    positions = reference.slice()
  const mesh = { base, indices, coordinates, material, weights, joints, positions }
  const limits = controlLimits3D(base).body
  const { maps, turn, headScale } = regions(rig, body)
  if ((Object.keys(body) as (keyof Body)[]).every((key) => body[key] === limits[key].neutral))
    return {
      ...mesh,
      rig,
      normals: new Float32Array(model.meshes[0]!.normals),
      faceFrame: { reference, turn, headScale },
    }
  let low = Infinity,
    high = -Infinity
  for (let index = 0; index < positions.length; index += 3) {
    const vertex = point(reference, index),
      sum = { ...zero }
    for (let slot = 0; slot < 4; slot++) {
      const offset = (index / 3) * 4 + slot,
        weight = weights[offset]!
      if (weight) add3D(sum, scale(maps[joints[offset]!]!(vertex), weight), sum)
    }
    positions.set([sum.x, sum.y, sum.z], index)
    low = Math.min(low, positions[index + 1]!)
    high = Math.max(high, positions[index + 1]!)
  }
  const factor = body.height / 100 / (high - low)
  const fit = (position: Vector3D) => scale({ ...position, y: position.y - low }, factor)
  for (let index = 0; index < positions.length; index += 3) {
    const { x, y, z } = fit(point(positions, index))
    positions.set([x, y, z], index)
  }
  const places = rig.joints.map((joint, index) => fit(maps[index]!(origin(joint))))
  const faceFrame = { reference, turn, headScale: headScale * factor }
  return { ...mesh, rig: moveRig(rig, places, turn), normals: smoothNormals3D(positions, indices), faceFrame }
}
