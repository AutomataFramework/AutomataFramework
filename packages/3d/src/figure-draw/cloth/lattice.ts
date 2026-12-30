import { add3D, length3D, scale3D } from '@automataframework/core'
import { registry3D, type Owner, length } from '../parts/register.ts'
import { dispose, own } from '../../geometry/lifetime.ts'
import { attachment } from '../../geometry/attachment.ts'
import {
  bindCloth,
  clothParticleSchema,
  jointCollider,
  type ClothParticle,
  type JointCollider,
  type FigureCloth,
} from './binding.ts'

/** Particles and per-vertex binding for one part of a figure built at run time. */
export type FigureClothLattice = {
  particles: ClothParticle[]
  /** Four local particle indices followed by four weights per original vertex. */
  attributes: Float32Array
  /** Maps bone rows to rig joints. Defaults to the rig's own joint order. */
  order?: number[]
  /** Bind-pose collision shapes attached to rig joints. */
  colliders?: readonly JointCollider[]
}

export const liveColliders = attachment<object, readonly JointCollider[]>()
export function posedColliders(draw: object, bones: Float32Array) {
  return liveColliders.get(draw)?.map((surface) => poseCollider(bones, surface))
}
export function poseCollider(bones: Float32Array, surface: NonNullable<FigureCloth['hairColliders']>[number]) {
  const { joint, offset3D } = surface
  const at = joint * 12
  const column = (i: number) => ({ x: bones[at + i]!, y: bones[at + i + 4]!, z: bones[at + i + 8]! })
  const right = column(0),
    up = column(1),
    forward = column(2),
    origin = column(3)
  function point([x, y, z]: [number, number, number]) {
    return add3D(add3D(add3D(scale3D(right, x), scale3D(up, y)), scale3D(forward, z)), origin)
  }
  if (surface.shape === 'brim') return { shape: 'plane' as const, offset3D: point(offset3D), normal3D: scale3D(up, -1) }
  const { tail3D, radius } = surface
  return {
    shape: 'capsule' as const,
    offset3D: point(offset3D),
    tail3D: point(tail3D),
    radius: radius * Math.max(length3D(right), length3D(up), length3D(forward)),
  }
}
export const releaseCopies = attachment<object, () => void>()

/**
 * Replaces the cloth lattices of a registered figure and resets its secondary motion.
 * @param owner - Renderer or simulation host holding the figure.
 * @param id - Registered figure id.
 * @param lattices - One entry per part, undefined for parts without cloth. Omit to clear all parts.
 */
export function setFigureCloth(owner: Owner, id: string, lattices?: readonly (FigureClothLattice | undefined)[]): void {
  const live = registry3D(owner).figures.get(id)
  if (!live) throw RangeError('Unregistered figure ' + id)
  const { draw, parts, count, clothLifetime } = live
  if (lattices) length(id, 'cloth lattices', parts.length, lattices.length)
  const particles = own(clothLifetime, new Array<ClothParticle>())
  const colliders: JointCollider[] = []
  const bindings = parts.map((part, index) => {
    const lattice = lattices?.[index]
    if (!lattice) return
    const { attributes, order = draw.order } = lattice
    length(id, 'cloth attributes', (part.positions.length / 3) * 8, attributes.length)
    const start = particles.length
    if (start + lattice.particles.length > 128) throw RangeError('At most 128 secondary nodes per figure.')
    function row(bone: number) {
      const joint = order[bone]
      if (joint === undefined || !Number.isInteger(joint) || joint < 0 || joint >= count)
        throw RangeError('Invalid cloth joint.')
      return joint
    }
    for (const input of lattice.particles) {
      const node = clothParticleSchema.parse(input)
      if (node.kind === 'spring') {
        if (node.parent >= 0) {
          node.parent += start
          if (particles[node.parent]?.kind !== 'spring') throw RangeError('Invalid cloth parent.')
        }
        for (let i = 0; i < 4; i++) node.joints[i] = row(node.joints[i]!)
      } else node.joint = row(node.joint)
      particles.push(node)
    }
    for (const input of lattice.colliders ?? []) {
      const collider = jointCollider.parse(input)
      if (collider.joint >= count) throw RangeError('Invalid collider joint.')
      colliders.push(collider)
    }
    const rows = attributes.slice()
    for (let i = 0; i < rows.length; i += 8) {
      for (let slot = 0; slot < 4; slot++) {
        const particle = rows[i + slot]!
        if (!Number.isInteger(particle) || particle < 0 || particle >= lattice.particles.length)
          throw RangeError('Invalid cloth particle index.')
        rows[i + slot] = start + particle
      }
    }
    const indices = part.kind === 'mesh' && part.indices
    const expanded = indices ? new Float32Array(indices.length * 8) : rows
    if (indices) indices.forEach((vertex, i) => expanded.set(rows.subarray(vertex * 8, vertex * 8 + 8), i * 8))
    return { particles, colliders, attributes: own(clothLifetime, expanded), rig: draw.rig, order: draw.order }
  })
  dispose(clothLifetime)
  draw.parts.forEach((geometry, index) => bindCloth(geometry, bindings[index]))
  if (colliders.length) liveColliders.set(draw, colliders)
  else liveColliders.delete(draw)
  releaseCopies.get(draw)?.()
}
