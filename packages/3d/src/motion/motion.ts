import { feelTarget } from '@automataframework/core'
import {
  type Renderer,
  type Vector3D,
  type Quaternion3D,
  lerp,
  dot3D,
  cross3D,
  normalize3D,
  subtract3D,
  length3D,
  add3D,
  scale3D,
} from '@automataframework/core'
import type { Placement3D } from '../surfaces/surfaces.ts'
import type { Shot3D } from '../cameras/camera.ts'
import { compose3D, type Matrix4 } from '../geometry/matrix.ts'
import { decompose3D } from '../rig/rig.ts'

const unit = { x: 1, y: 1, z: 1 }
const origin = { x: 0, y: 0, z: 0 }
const identity = { ...origin, w: 1 }

function between(from: Vector3D, to: Vector3D, share: number) {
  return { x: lerp(from.x, to.x, share), y: lerp(from.y, to.y, share), z: lerp(from.z, to.z, share) }
}

function slerp(from: Quaternion3D, to: Quaternion3D, share: number) {
  const dot = dot3D(from, to) + from.w * to.w
  const angle = Math.acos(Math.min(1, Math.abs(dot)))
  const weight = (part: number) => (angle < 1e-6 ? part : Math.sin(part * angle) / Math.sin(angle))
  const left = weight(1 - share)
  const right = weight(share) * (dot < 0 ? -1 : 1)
  return { ...add3D(scale3D(from, left), scale3D(to, right)), w: from.w * left + to.w * right }
}

function blend(from: Placement3D, to: Placement3D, share: number) {
  return {
    position3D: between(from.position3D, to.position3D, share),
    rotation3D: slerp(from.rotation3D ?? identity, to.rotation3D ?? identity, share),
    scale3D: between(from.scale3D ?? unit, to.scale3D ?? unit, share),
  }
}

const copyPlacement = (source: Placement3D) => ({
  position3D: { ...source.position3D },
  rotation3D: { ...(source.rotation3D ?? identity) },
  scale3D: { ...(source.scale3D ?? unit) },
})

export function placementAt(renderer: Renderer, kind: string, source: Placement3D) {
  const key = source.owner === undefined ? source : kind + ':' + source.owner
  const follow = {
    kind,
    value: source.position3D,
    replace: (value: object) => ({ ...source, position3D: value as Vector3D }),
  }
  const from = renderer.previous(source, copyPlacement, key, 'frame', follow)
  const at =
    !from || renderer.tickProgress === 1 ? source : { ...source, ...blend(from, source, renderer.tickProgress) }
  const feel =
    feelTarget(renderer, source) ?? feelTarget(renderer, source.position3D) ?? feelTarget(renderer, source.owner)
  if (!feel) return at
  const { x, y, z } = at.scale3D ?? { x: 1, y: 1, z: 1 }
  return {
    ...at,
    scale3D: { x: x * (1 + feel.squash), y: y * (1 - feel.squash), z: z * (1 + feel.squash) },
    ...(feel.flash && { color: '#ffffff' }),
  }
}

export function matrixAt(from: Matrix4, to: Matrix4, share: number) {
  if (share === 1 || from.every((value, index) => value === to[index])) return to
  if (share === 0) return from
  const before = decompose3D(from)
  const after = decompose3D(to)
  if (!before || !after) return to
  const { position3D, rotation3D, scale3D: size } = blend(before, after, share)
  return compose3D(position3D, rotation3D, size)
}

const copyWorld = (world: Matrix4) => world.slice()
const readWorld = (read: () => Matrix4 | undefined) => read()?.slice()
export function worldAt(renderer: Renderer, path: string, world: Matrix4, current?: () => Matrix4 | undefined) {
  const from = current
    ? renderer.previous(current, readWorld, path)
    : renderer.previous(world, copyWorld, path, 'frame')
  return from ? matrixAt(from, world, renderer.tickProgress) : world
}

const vertical = { x: 0, y: 1, z: 0 }
const copyVector = (point: Vector3D) => ({ ...point })

function directionAt(from: Vector3D, to: Vector3D, share: number) {
  const start = normalize3D(from)
  const end = normalize3D(to)
  const cosine = dot3D(start, end)
  const normal = cross3D(start, end)
  const sine = length3D(normal)
  if (sine === 0 && cosine >= 0) return to
  // Opposite directions have no unique plane of rotation.
  const axis = sine ? normal : cross3D(start, Math.abs(start.y) < 0.9 ? vertical : { x: 1, y: 0, z: 0 })
  const tangent = normalize3D(cross3D(axis, start))
  const angle = Math.atan2(sine, cosine) * share
  return add3D(scale3D(start, Math.cos(angle)), scale3D(tangent, Math.sin(angle)))
}

export function sunlightAt(renderer: Renderer, direction: Vector3D) {
  const from = renderer.previous(direction, copyVector, 'sun', 'frame')
  return !from || renderer.tickProgress === 1 ? direction : directionAt(from, direction, renderer.tickProgress)
}

export function contactAt(renderer: Renderer, point: Vector3D) {
  const from = renderer.previous(point, copyVector)
  return !from || renderer.tickProgress === 1 ? point : between(from, point, renderer.tickProgress)
}

type LampSource = { id?: string; position3D: Vector3D; cone?: { direction3D: Vector3D } }
const copyLamp = (lamp: LampSource) => ({
  position3D: copyVector(lamp.position3D),
  direction: lamp.cone && copyVector(lamp.cone.direction3D),
})
export function lampAt<Lamp extends LampSource>(renderer: Renderer, lamp: Lamp) {
  const from = renderer.previous(lamp, copyLamp, lamp.id ?? lamp, lamp.id === undefined ? 'live' : 'frame')
  const share = renderer.tickProgress
  if (!from || share === 1) return lamp
  const placed = { ...lamp, position3D: between(from.position3D, lamp.position3D, share) }
  if (from.direction && lamp.cone)
    placed.cone = { ...lamp.cone, direction3D: directionAt(from.direction, lamp.cone.direction3D, share) }
  return placed
}

function orientation(shot: Shot3D) {
  const back = normalize3D(subtract3D(shot.position3D, shot.target3D))
  const right = normalize3D(cross3D(shot.up3D ?? vertical, back))
  const up = cross3D(back, right)
  return decompose3D(
    new Float32Array([right.x, right.y, right.z, 0, up.x, up.y, up.z, 0, back.x, back.y, back.z, 0, 0, 0, 0, 1]),
  )?.rotation3D
}
const copyCamera = (shot: Shot3D) => ({
  position3D: { ...shot.position3D },
  target3D: { ...shot.target3D },
  up3D: { ...(shot.up3D ?? vertical) },
})
const distance = (shot: Shot3D) => length3D(subtract3D(shot.target3D, shot.position3D))
export function cameraAt(renderer: Renderer, shot: Shot3D) {
  const from = renderer.previous(shot, copyCamera, 'camera', 'frame')
  const share = renderer.tickProgress
  if (!from || share === 1) return shot
  const before = orientation(from)
  const after = orientation(shot)
  if (!before || !after) return shot
  const basis = compose3D(origin, slerp(before, after, share))
  const position3D = between(from.position3D, shot.position3D, share)
  const back = { x: basis[8]!, y: basis[9]!, z: basis[10]! }
  const target3D = subtract3D(position3D, scale3D(back, lerp(distance(from), distance(shot), share)))
  return { ...shot, position3D, target3D, up3D: { x: basis[4]!, y: basis[5]!, z: basis[6]! } }
}
