import { bindGuides } from '../cloth-guides/guides.ts'
import type { surface } from '../garment-cut/garment-fit.ts'
import type { Rig } from '@automataframework/3d/scene'
import type { Panel3D } from '../recipe-outfit/outfit.ts'
import type { SecondaryNode } from './secondary.ts'
import { envelopes3D } from './flexion.ts'

type Surface = Pick<ReturnType<typeof surface>, 'positions' | 'pins' | 'joints' | 'weights'> & {
  rigid?: number[]
  solidVertices?: number
  strandIds?: Uint16Array
  strandArc?: Float32Array
  capVertices?: number
  supports?: import('../garment-support/support.ts').GarmentSupports
}
type Garment = Surface & {
  rig: Rig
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
  const particles: SecondaryNode[] = []
  const envelopes = envelopes3D(garment.rig, garment.positions)
  for (const { node } of envelopes) particles.push(node)
  let fabric = 0
  const locks = hair.pins.length / 3
  for (const panel of garment.panels) {
    fabric += 1 + Math.ceil((panel.nu * panel.nv) / 180)
    if (fabric + particles.length > 128)
      throw Error(`Lower nu or nv on panel ${panel.id} to stay within 128 secondary nodes.`)
  }
  if (!hair.strandIds && fabric + particles.length + locks > 128)
    throw Error('Lower hair locks to stay within 128 secondary nodes.')
  function bind(mesh: Surface, limit: number) {
    const { positions, pins, rigid, joints, weights } = mesh
    const start = particles.length
    const pinned = new Set(pins)
    const fixed = new Set(rigid)
    const free = new Set(mesh === garment ? garment.free : [])
    const distance = (a: number, b: number) =>
      (positions[a * 3]! - positions[b * 3]!) ** 2 +
      (positions[a * 3 + 1]! - positions[b * 3 + 1]!) ** 2 +
      (positions[a * 3 + 2]! - positions[b * 3 + 2]!) ** 2
    const nearest = new Float64Array(positions.length / 3).fill(Infinity)
    const indices = new Uint8Array(nearest.length * 4)
    const influences = new Float32Array(indices.length)
    function add(vertex: number) {
      const parent = particles.length === start ? -1 : indices[4 * vertex]!
      const index = particles.length
      const quad = (array: number[]) =>
        [array[4 * vertex]!, array[4 * vertex + 1]!, array[4 * vertex + 2]!, array[4 * vertex + 3]!] as [
          number,
          number,
          number,
          number,
        ]
      particles.push({
        kind: 'spring',
        region: mesh === hair ? 'hair' : free.has(vertex) && !pinned.has(vertex) ? 'hem' : 'soft',
        parent,
        pinned: pinned.has(vertex),
        position: [positions[3 * vertex]!, positions[3 * vertex + 1]!, positions[3 * vertex + 2]!],
        joints: quad(joints),
        weights: quad(weights),
      })
      for (let i = 0; i < nearest.length; i++) {
        const gap = distance(vertex, i)
        if (gap < nearest[i]!) {
          nearest[i] = gap
          indices.fill(index, i * 4, i * 4 + 4)
        }
      }
    }
    const stride = Math.max(1, Math.ceil(pins.length / (limit / 3)))
    for (let i = 0; i < pins.length; i += stride) add(pins[i]!)
    // Reserve a third for free edges before sampling the interior.
    const hems = [...free].filter((i) => !fixed.has(i) && !pinned.has(i))
    const spacing = Math.max(1, Math.ceil(hems.length / (limit / 3)))
    for (let i = 0; i < hems.length && particles.length - start < limit; i += spacing) add(hems[i]!)
    // Late wisps follow their nearest spring but cannot displace a solid hair particle.
    const candidates = mesh.solidVertices ?? nearest.length
    while (particles.length - start < limit) {
      let next = -1
      for (let i = 0; i < candidates; i++)
        if (!fixed.has(i) && !pinned.has(i) && (next < 0 || nearest[i]! > nearest[next]!)) next = i
      if (next < 0 || !nearest[next]) break
      add(next)
    }
    for (let i = 0; i < nearest.length; i++) {
      const at = i * 4
      if (fixed.has(i) || pinned.has(i)) indices.fill(start, at, at + 4)
      influences[at] = 1
      if (mesh === hair || fixed.has(i)) continue
      for (const [index, envelope] of envelopes.entries()) {
        const amount = envelope.weight(i)
        if (amount > influences[at + 1]!) {
          indices[at + 1] = index
          influences[at + 1] = amount
          influences[at] = 1 - amount
        }
      }
    }
    // A narrow band moves with the nearest surface of a lower layer.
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
