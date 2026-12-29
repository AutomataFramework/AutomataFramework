import { scale3D, add3D, cross, dot, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import { compose, multiply, transform, type Rig, type RigJoint } from '@automataframework/3d/scene'
import type { readBody3D } from '../base-figure/model.ts'
import type { BaseFigureTemplate } from '../recipe/template.ts'
import { controls, controlLimits } from '../recipe/controls.ts'
import type { Appearance } from '../recipe/schema.ts'

type Body = Appearance['body']
const zero = { x: 0, y: 0, z: 0 }
const point = (values: Float32Array, offset: number) => ({
  x: values[offset]!,
  y: values[offset + 1]!,
  z: values[offset + 2]!,
})
const origin = (joint: RigJoint) => point(joint.bind, 12)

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
    const normal = cross(subtract3D(second.position, first.position), subtract3D(third.position, first.position))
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

function regions(rig: Rig, body: Body) {
  const amount = (key: keyof Body) => body[key] - 0.5
  const frame = amount('frame') * 0.22,
    muscle = amount('muscle') * 0.25
  const shoulders = frame + amount('shoulders') * 0.32,
    hips = frame + amount('hips') * 0.32
  const padding = amount('fat') * 0.26
  const bulk = amount('bulk') * 0.22
  const posture = amount('posture') * 0.22 + amount('age') * 0.06
  const turn = pitch(body.headTilt),
    rotation = compose(zero, turn)
  const headScale = 1 + amount('head') * 0.25 - amount('age') * 0.12
  const maps: ((position: Vector3D) => Vector3D)[] = []
  for (const [index, joint] of rig.joints.entries()) {
    const start = origin(joint)
    const moved = maps[joint.parent]?.(start) ?? start
    const name = joint.name.split('_')[0]!
    const end = rig.joints.find((child) => child.parent === index)
    const axis = end ? normalize3D(subtract3D(origin(end), start)) : zero
    function limb(length: number, girth: number) {
      girth += padding * 0.45 + bulk * (name === 'upperarm' || name === 'thigh' ? 1 : 0.4)
      return (offset: Vector3D) =>
        add3D(scale3D(offset, 1 + girth), scale3D(axis, (length - girth) * dot(axis, offset)))
    }
    function trunk(width: number, depth: number, length: number) {
      return ({ x, y, z }: Vector3D) => ({ x: x * (1 + width), y: y * (1 + length), z: z * (1 + depth) + y * posture })
    }
    function deformation() {
      switch (name) {
        case 'pelvis':
          return trunk(hips + padding, frame + padding, 0)
        case 'spine': {
          const chest = joint.name >= 'spine_04'
          const width = chest ? shoulders : frame + amount('waist') * 0.3
          const depth = frame + (chest ? amount('chest') * 0.32 + muscle : amount('waist') * 0.3)
          return trunk(width + padding + (chest ? bulk : 0), depth + padding, amount('torso') * 0.25)
        }
        case 'clavicle':
          return trunk(shoulders, muscle, 0)
        case 'neck':
          return trunk(frame, frame, amount('neck') * 0.34 + amount('neckLength') * 0.48)
        case 'head':
          return (offset: Vector3D) => scale3D(transform(rotation, offset, 0), headScale)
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
          return (offset: Vector3D) => scale3D(offset, 1 + amount('feet') * 0.3)
        default:
          return (offset: Vector3D) => scale3D(offset, 1 + amount('hands') * 0.3)
      }
    }
    const deform = deformation()
    const taper = name === 'lowerarm' ? amount('wrists') : name === 'calf' ? amount('ankles') : 0
    maps.push((position) => {
      const offset = subtract3D(position, start)
      const result = add3D(moved, deform(offset))
      // Blend each contour through the same skin weights as its neighbouring joints.
      if (name === 'spine' && joint.name >= 'spine_04') {
        result.z += offset.y * amount('hunch') * 0.36
        if (offset.z > 0) result.z += offset.z * amount('bust') * 0.45
      }
      if (name === 'pelvis' && offset.z < 0) result.z += offset.z * amount('seat') * 0.42
      if (name === 'neck') result.z += offset.y * amount('faceForward') * 0.5
      if (name === 'clavicle') result.y += offset.x * amount('bodyAsymmetry') * 0.24
      if (!taper || !end) return result
      const distance = subtract3D(position, origin(end))
      const radial = subtract3D(distance, scale3D(axis, dot(axis, distance)))
      return add3D(result, scale3D(radial, (taper * 0.4) / (1 + 100 * dot(distance, distance))))
    })
  }
  return { maps, turn, headScale }
}

function moveRig(rig: Rig, places: Vector3D[], tilt: ReturnType<typeof pitch>): Rig {
  const joints = rig.joints.map((joint, index) => {
    const place = places[index]!,
      parent = rig.joints[joint.parent]
    const local = parent ? transform(parent.inverseBind, subtract3D(place, places[joint.parent]!), 0) : place
    const position3D = { x: local.x, y: local.y, z: local.z }
    const turn = joint.name === 'head' ? tilt : pitch(0)
    const from = origin(joint)
    const change = multiply(compose(place, turn), compose(scale3D(from, -1)))
    const undo = multiply(compose(from, { ...turn, x: -turn.x }), compose(scale3D(place, -1)))
    const bind = multiply(change, joint.bind),
      inverseBind = multiply(joint.inverseBind, undo)
    if (!turn.x || !parent) return { ...joint, position3D, bind, inverseBind }
    // Express the world pitch in the neck's frame before composing the local rest rotation.
    const axis = transform(parent.inverseBind, turn, 0),
      prior = joint.rotation3D
    const vector = add3D(add3D(scale3D(prior, turn.w), scale3D(axis, prior.w)), cross(axis, prior))
    const rotation3D = { ...vector, w: turn.w * prior.w - dot(axis, prior) }
    return { ...joint, position3D, rotation3D, bind, inverseBind }
  })
  return { joints }
}

export function sculptBody3D(template: BaseFigureTemplate, input: Body, model: ReturnType<typeof readBody3D>) {
  const body = controls.body.parse(input)
  const { rig, mesh, normals } = model
  const { indices, weights, joints, positions } = mesh
  const reference = positions.slice()
  const limits = controlLimits(template).body
  const { maps, turn, headScale } = regions(rig, body)
  if ((Object.keys(body) as (keyof Body)[]).every((key) => body[key] === limits[key].neutral))
    return {
      ...mesh,
      rig,
      normals,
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
      if (weight) add3D(sum, scale3D(maps[joints[offset]!]!(vertex), weight), sum)
    }
    positions.set([sum.x, sum.y, sum.z], index)
    low = Math.min(low, positions[index + 1]!)
    high = Math.max(high, positions[index + 1]!)
  }
  const factor = body.height / 100 / (high - low)
  const fit = (position: Vector3D) => scale3D({ ...position, y: position.y - low }, factor)
  for (let index = 0; index < positions.length; index += 3) {
    const { x, y, z } = fit(point(positions, index))
    positions.set([x, y, z], index)
  }
  const places = rig.joints.map((joint, index) => fit(maps[index]!(origin(joint))))
  const faceFrame = { reference, turn, headScale: headScale * factor }
  return { ...mesh, rig: moveRig(rig, places, turn), normals: smoothNormals3D(positions, indices), faceFrame }
}
