import * as visibility from '../bake-visibility/visibility.ts'
import { normalize3D } from '@automataframework/core'
import { boneNames3D } from '../bone-names/names.ts'
import type { Skin3D } from '../gltf-skins/read.ts'
import type { Model3D } from '../gltf-meshes/model.ts'
import { ModelError } from '../glb/read.ts'

export type RigNames3D = { names: 'humanoid' | 'own'; joints?: Record<string, string> }
export type BakeOptions3D = {
  interpolateBindings?: boolean | undefined
  seed: number
  count: number
  density: { face: number; hands: number }
  names: RigNames3D
}
function generator(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let value = Math.imul(seed ^ (seed >>> 15), seed | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}
function factors(skin: Skin3D, { names, density }: BakeOptions3D) {
  const resolve = boneNames3D(names.names, names.joints)
  return skin.joints.map((_, index) => {
    while (index >= 0) {
      const joint = skin.joints[index]!
      const name = resolve(joint.name)
      if (name === 'head') return density.face
      if (name === 'handLeft' || name === 'handRight') return density.hands
      index = joint.parent
    }
    return 1
  })
}
export function authoredRegions(model: Model3D) {
  const extras = model.source.extras as { automataRegions?: unknown } | undefined
  return model.meshes.length > 0 && model.meshes.every((mesh) => Boolean(mesh.regions)) && extras?.automataRegions === 1
}

type Triangle = {
  coverage: 'cuff' | 'both' | 'contact' | undefined
  border: visibility.Border
  triangle: number
  part: number
  corners: number[]
  normal: number[]
  factor: number
  end: number
}
export function triangles(model: Model3D, skin: Skin3D | undefined, options: BakeOptions3D) {
  const regions = skin ? factors(skin, options) : []
  const hidden = authoredRegions(model) ? visibility.garmentIndex(model, !!options.interpolateBindings) : undefined
  const result: Triangle[] = []
  let total = 0
  const order = model.source.meshes.flatMap((mesh) => mesh.primitives.map((primitive) => primitive.attributes))
  const parts = model.meshes
    .map((mesh, part) => ({ part, slot: order.indexOf(mesh.attributes) }))
    .toSorted((a, b) => a.slot - b.slot)
  const extras = model.source.extras as { automataCovered?: unknown } | undefined
  const covered = new Set(Array.isArray(extras?.automataCovered) ? extras.automataCovered : [])
  const dressed = options.interpolateBindings && model.meshes.some((mesh) => visibility.outfitSlot(mesh) === 'coat')
  let triangle = 0
  for (const { part } of parts) {
    const mesh = model.meshes[part]!
    const { positions, indices } = mesh
    const garment = visibility.outfitSlot(mesh)
    const detail = garment === 'shirt' || garment === 'strap' ? (dressed ? 1.9 : 1.8) : 1
    const tags = hidden && mesh.regions
    const edges = tags && visibility.boundaries(mesh)
    const weights = skin?.primitives[part]
    const joint = (i: number) => skin?.joints[weights!.joints[i * 4]!]!.name ?? ''
    const under = garment === 'shirt' || (options.interpolateBindings && garment === 'legs')
    function density(index: number) {
      const region = tags?.[index] ?? 0
      const head = region === 1 || region === 4 || (region >= 8 && region <= 10)
      const rate = !dressed ? detail : head ? 1.8 : region === 5 ? 0.46 : detail
      if (tags) return rate / (0.82 * visibility.spacing(region, options.density) ** 2)
      if (!weights) return 1
      let value = 0
      for (let slot = index * 4; slot < index * 4 + 4; slot++)
        value += weights.weights[slot]! * regions[weights.joints[slot]!]!
      return value
    }
    for (let start = 0; start < indices.length; start += 3, triangle++) {
      // Skin under clothes and spare garments stay out of the one baked surface.
      if (covered.has(triangle)) continue
      const corners = indices.slice(start, start + 3)
      const edge = (corner: number, axis: number) =>
        positions[3 * corners[corner]! + axis]! - positions[3 * corners[0]! + axis]!
      const cross = (a: number, b: number) => edge(1, a) * edge(2, b) - edge(1, b) * edge(2, a)
      const x = cross(1, 2),
        y = cross(2, 0),
        z = cross(0, 1)
      const length = Math.sqrt(x * x + y * y + z * z)
      if (!length) continue
      const region = tags?.[corners[0]!] ?? 0
      const border = edges && (region >= 16 || region === 5) ? edges(corners) : []
      const normal = [x / length, y / length, z / length]
      // Keep the coat continuous under straps and belts that can move away from the coat.
      const shell = tags && options.interpolateBindings && garment === 'coat'
      if (
        !shell &&
        hidden &&
        region >= 16 &&
        hidden(
          visibility.samplePoint(positions, corners, [1 / 3, 1 / 3, 1 / 3]),
          { x: normal[0]!, y: normal[1]!, z: normal[2]! },
          region,
          !!border.length,
        )
      )
        continue
      const factor = corners.reduce((sum, index) => sum + density(index), 0) / 3 / (border.length ? 0.6 ** 2 : 1)
      const cuff = dressed && tags && corners.every((i) => tags[i] === 0 && /arm_|hand/.test(joint(i)))
      const trunk = region === 0 && corners.every((i) => /^(pelvis|spine)/.test(joint(i)))
      const enclosed = options.interpolateBindings && (under || trunk)
      const contact = (region < 16 && region !== 5) || under
      const coverage = cuff ? 'cuff' : enclosed ? 'both' : contact ? 'contact' : undefined
      const extra = cuff ? 2.5 : dressed && garment === 'legs' ? 1.1 : 1
      const stretch = shell && skin ? visibility.coatDensity(skin, part, corners, normal[2]! < 0) : extra
      total += (length / 2) * factor * stretch
      result.push({ triangle, part, corners, normal, border, coverage, factor, end: total })
    }
  }
  if (!total) throw new ModelError('has no triangles with area')
  return { result, total, hidden }
}
export function* samples(
  model: Model3D,
  skin: Skin3D | undefined,
  options: BakeOptions3D,
  { result, total, hidden } = triangles(model, skin, options),
) {
  const authored = authoredRegions(model)
  const random = generator(options.seed)
  const distribute =
    authored && options.interpolateBindings && visibility.spread(random, 0.003 * Math.sqrt(total / options.count))
  let remaining = options.count
  for (let pass = 0; remaining; pass++) {
    if (pass >= 32) throw new ModelError('has no triangles with area visible')
    const batch = remaining
    let slot = 0
    for (let index = 0; index < batch; index++) {
      const place = ((index + random()) / batch) * total
      while (slot < result.length - 1 && result[slot]!.end <= place) slot++
      const triangle = result[slot]!
      // Normalise the native sample count to the requested budget without changing regional ratios.
      let size = authored
        ? 0.94 * Math.sqrt(total / (options.count * triangle.factor * 0.82))
        : 1.274 * Math.sqrt(3) * Math.sqrt(total / (options.count * triangle.factor * Math.PI))
      const mesh = model.meshes[triangle.part]!
      const root = distribute ? 0 : Math.sqrt(random()),
        third = distribute ? 0 : random()
      const shares = distribute
        ? distribute(mesh.positions, triangle.corners, size)
        : [1 - root, root * (1 - third), root * third]
      const primitive = skin?.primitives[triangle.part]
      if (!distribute && primitive && '_CLOTH_PARTICLES' in mesh.attributes) {
        // A splat has one rest centre and four particle slots. Keep compatible corners.
        const corner = triangle.corners[shares.reduce((best, share, i) => (share > shares[best]! ? i : best), 0)]!
        const particles = (vertex: number) =>
          primitive.cloth?.joints
            .slice(vertex * 4, vertex * 4 + 4)
            .filter((_, i) => primitive.cloth!.weights[vertex * 4 + i]) ?? []
        const used = new Set(particles(corner))
        let sum = 0
        triangle.corners.forEach((other, i) => {
          for (let influence = 0; influence < 4; influence++) {
            const a = 4 * corner + influence,
              b = 4 * other + influence
            if (primitive.joints[a] !== primitive.joints[b] || primitive.weights[a] !== primitive.weights[b])
              shares[i] = 0
          }
          const candidates = particles(other)
          if (Boolean(used.size) !== Boolean(candidates.length) || new Set([...used, ...candidates]).size > 4)
            shares[i] = 0
          if (shares[i]) for (const particle of candidates) used.add(particle)
          sum += shares[i]!
        })
        // Corner projection concentrates samples. Compensate for the lost area
        // in proportion to the discarded barycentric mass.
        if (!authored) size *= Math.sqrt(1 + (1 - sum) / 2)
        for (let i = 0; i < 3; i++) shares[i] = shares[i]! / sum
      }
      if (hidden && triangle.coverage) {
        const region = mesh.regions![triangle.corners[0]!]!
        const [x, y, z] = triangle.normal
        const normal = mesh.normals.length
          ? normalize3D(visibility.samplePoint(mesh.normals, triangle.corners, shares))
          : { x: x!, y: y!, z: z! }
        const centre = visibility.samplePoint(mesh.positions, triangle.corners, shares)
        if (hidden(centre, normal, region, true, triangle.coverage)) continue
      }
      remaining--
      yield { ...triangle, size, shares }
    }
  }
}
