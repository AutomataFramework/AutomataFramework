import { bindGuides, type GuideSupports } from '../cloth-guides/guides.ts'
import type { surface } from '../garment-cut/garment-fit.ts'
import type { Rig } from '@automataframework/3d/scene'
import type { Panel3D } from '../recipe-outfit/outfit.ts'
import type { ClothParticle } from '@automataframework/3d'
import { envelopes3D } from './flexion.ts'

type Surface = Pick<ReturnType<typeof surface>, 'positions' | 'pins' | 'joints' | 'weights'> & {
  rigid?: number[]
  solidVertices?: number
  strandIds?: Uint16Array
  strandArc?: Float32Array
  capVertices?: number
  supports?: GuideSupports
}
type Garment = Surface & {
  rig: Rig
  skirts?: Set<number>
  free: number[]
  panels: Panel3D[]
  groups: { surface: number[]; bands: number[] }[]
}
/**
 * Builds cloth bindings for garments and hair.
 * @param garment - Garment surface data.
 * @param hair - Hair surface data.
 */
export function bindCloth(garment: Garment, hair: Surface) {
  const particles: ClothParticle[] = []
  const envelopes = envelopes3D(garment.rig, garment.positions)
  for (const { node } of envelopes) particles.push(node)
  let fabric = 0
  const locks = hair.pins.length / 3
  for (const panel of garment.panels) {
    fabric += 1 + Math.ceil((panel.nu * panel.nv) / 180)
    if (fabric + particles.length > 128)
      throw Error(`Lower nu or nv on panel ${panel.id} to stay within 128 secondary nodes.`)
  }
  if ((!hair.strandIds || !hair.strandArc) && fabric + particles.length + locks > 128)
    throw Error('Lower hair locks to stay within 128 secondary nodes.')
  function bind(mesh: Surface, limit: number) {
    const { positions, pins, rigid, joints, weights } = mesh
    const start = particles.length
    const pinned = new Set(pins)
    const fixed = new Set(rigid)
    const free = new Set(mesh === garment ? garment.free : [])
    const distance = (a: number, b: number) => {
      const x = positions[a * 3]! - positions[b * 3]!
      const y = positions[a * 3 + 1]! - positions[b * 3 + 1]!
      const z = positions[a * 3 + 2]! - positions[b * 3 + 2]!
      return x * x + y * y + z * z
    }
    const nearest = new Float64Array(positions.length / 3).fill(Infinity)
    const indices = new Uint8Array(nearest.length * 4)
    const influences = new Float32Array(indices.length)
    const samples: number[] = []
    function add(vertex: number) {
      samples.push(vertex)
      for (let i = 0; i < nearest.length; i++) nearest[i] = Math.min(nearest[i]!, distance(vertex, i))
    }
    const stride = Math.max(1, Math.ceil(pins.length / (limit / 3)))
    for (let i = 0; i < pins.length; i += stride) add(pins[i]!)
    // Reserve a third for free edges before sampling the interior.
    const hems = [...free].filter((i) => !fixed.has(i) && !pinned.has(i))
    const spacing = Math.max(1, Math.ceil(hems.length / (limit / 3)))
    for (let i = 0; i < hems.length && samples.length < limit; i += spacing) add(hems[i]!)
    // Late wisps follow their nearest spring but cannot displace a solid hair particle.
    const candidates = mesh.solidVertices ?? nearest.length
    while (samples.length < limit) {
      let next = -1
      for (let i = 0; i < candidates; i++)
        if (!fixed.has(i) && !pinned.has(i) && (next < 0 || nearest[i]! > nearest[next]!)) next = i
      if (next < 0 || !nearest[next]) break
      add(next)
    }
    if (!samples.length && nearest.length) {
      if (start >= 128) throw Error('Lower hair locks to stay within 128 secondary nodes.')
      add(0)
    }
    const anchors = samples.filter((vertex) => pinned.has(vertex))
    if (!anchors.length && samples.length) anchors.push(samples[0]!)
    const ordered = samples
      .map((vertex) => ({ vertex, gap: Math.sqrt(Math.min(...anchors.map((pin) => distance(vertex, pin)))) }))
      .toSorted((a, b) => a.gap - b.gap)
    const maximum = ordered.at(-1)?.gap || 1
    for (const [index, { vertex, gap }] of ordered.entries()) {
      let parent = -1,
        best = Infinity
      for (let i = 0; i < index; i++) {
        const other = ordered[i]!
        if (other.gap >= gap) break
        const squared = distance(vertex, other.vertex)
        if (squared < best) {
          best = squared
          parent = start + i
        }
      }
      const quad = (array: number[]) => array.slice(vertex * 4, vertex * 4 + 4) as [number, number, number, number]
      particles.push({
        kind: 'spring',
        parent,
        depth: gap / maximum,
        pinned: gap === 0,
        ...(mesh === garment && garment.skirts?.has(vertex) && { cap: 0.004 }),
        region: mesh === hair ? 'hair' : free.has(vertex) && gap > 0 ? 'hem' : 'soft',
        position: [positions[vertex * 3]!, positions[vertex * 3 + 1]!, positions[vertex * 3 + 2]!],
        joints: quad(joints),
        weights: quad(weights),
      })
    }
    for (let i = 0; i < nearest.length; i++) {
      const at = i * 4
      const closest = ordered
        .map(({ vertex }, index) => ({ index, distance: distance(i, vertex) }))
        .toSorted((a, b) => a.distance - b.distance)
        .slice(0, 3)
      const first = closest[0]!
      const anchor = first.distance === 0 && ordered[first.index]!.gap === 0
      indices.fill(start + (anchor ? first.index : 0), at, at + 4)
      if (fixed.has(i) || anchor) {
        influences[at] = 1
        continue
      }
      let share = 0
      if (mesh === garment)
        for (const [index, envelope] of envelopes.entries()) {
          const amount = envelope.weight(i)
          if (amount > share) {
            indices[at + 3] = index
            share = amount
          }
        }
      influences[at + 3] = share
      const inverse = closest.map((entry) => 1 / (entry.distance + 0.001 * 0.001))
      const total = inverse.reduce((a, b) => a + b, 0)
      for (const [slot, entry] of closest.entries()) {
        indices[at + slot] = start + entry.index
        influences[at + slot] = ((1 - share) * inverse[slot]!) / total
      }
    }
    if (mesh === garment) {
      const beneath: number[] = []
      for (const { bands, surface } of garment.groups) {
        if (beneath.length)
          for (const vertex of bands) {
            const near = beneath.reduce((best, i) => (distance(vertex, i) < distance(vertex, best) ? i : best))
            indices.copyWithin(vertex * 4, near * 4, near * 4 + 4)
            influences.copyWithin(vertex * 4, near * 4, near * 4 + 4)
          }
        beneath.push(...surface)
      }
    }
    return { _CLOTH_PARTICLES: indices, _CLOTH_WEIGHTS: influences }
  }
  const fabricBinding = bind(garment, fabric)
  const hairBinding =
    hair.strandIds && hair.strandArc ? bindGuides(hair, hair.strandIds, hair.strandArc, particles) : bind(hair, locks)
  return { particles, garment: fabricBinding, hair: hairBinding }
}
