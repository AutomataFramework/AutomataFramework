import { clamp } from '@automataframework/core'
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
  const extras = model.source.extras
  return !!extras && typeof extras === 'object' && 'automataRegions' in extras && extras.automataRegions === 1
}

function spacing(region: number, density: BakeOptions3D['density']) {
  if (region === 4 || (region >= 8 && region <= 10)) return 0.002 * Math.sqrt(4 / density.face)
  if (region >= 16) return 0.0029
  if (region === 2 || region === 3) return 0.0032 * Math.sqrt(3 / density.hands)
  return region === 1 || region === 5 ? 0.0032 : 0.0042
}

type Triangle = { triangle: number; part: number; corners: number[]; normal: number[]; factor: number; end: number }
export function triangles(model: Model3D, skin: Skin3D | undefined, options: BakeOptions3D) {
  const regions = skin ? factors(skin, options) : []
  const result: Triangle[] = []
  let total = 0
  const order = model.source.meshes.flatMap((mesh) => mesh.primitives.map((primitive) => primitive.attributes))
  const parts = model.meshes
    .map((mesh, part) => ({ part, slot: order.indexOf(mesh.attributes) }))
    .toSorted((a, b) => a.slot - b.slot)
  const extras = model.source.extras
  const covered = new Set(
    extras && typeof extras === 'object' && 'automataCovered' in extras && Array.isArray(extras.automataCovered)
      ? extras.automataCovered
      : [],
  )
  let triangle = 0
  for (const { part } of parts) {
    const { positions, indices } = model.meshes[part]!
    const tags = authoredRegions(model) && model.meshes[part]!.regions
    const weights = skin?.primitives[part]
    function density(index: number) {
      if (tags) return 1 / (0.82 * spacing(tags[index]!, options.density) ** 2)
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
      const factor = corners.reduce((sum, index) => sum + density(index), 0) / 3
      total += (length / 2) * factor
      result.push({
        triangle,
        part,
        corners,
        normal: [x / length, y / length, z / length],
        factor,
        end: total,
      })
    }
  }
  if (!total) throw new ModelError('has no triangles with area')
  return { result, total }
}
const key = (x: number, y: number, z: number) => (x * 4096 + y) * 4096 + z
// Pick the least crowded of several uniform samples. Neighbouring triangles
// share a grid so narrow faces and UV seams do not create rows of gaps.
function spread(random: () => number, cell: number) {
  const grid = new Map<number, number[]>()
  return (positions: number[], corners: number[], radius: number) => {
    let best = -1,
      selected = 0
    let shares: number[] = [],
      point: number[] = []
    for (let trial = 0; trial < 8; trial++) {
      const root = Math.sqrt(random()),
        third = random()
      const candidate = [1 - root, root * (1 - third), root * third]
      const axis = (i: number) =>
        corners.reduce((sum, vertex, j) => sum + positions[vertex * 3 + i]! * candidate[j]!, 0)
      const x = axis(0),
        y = axis(1),
        z = axis(2)
      const column = Math.floor(x / cell),
        row = Math.floor(y / cell),
        depth = Math.floor(z / cell)
      let distance = clamp(radius, 0, cell) ** 2
      for (let a = column - 1; a <= column + 1; a++)
        for (let b = row - 1; b <= row + 1; b++)
          for (let c = depth - 1; c <= depth + 1; c++) {
            const near = grid.get(key(a, b, c))
            if (!near) continue
            for (let i = 0; i < near.length; i += 3)
              distance = clamp((x - near[i]!) ** 2 + (y - near[i + 1]!) ** 2 + (z - near[i + 2]!) ** 2, 0, distance)
          }
      if (distance <= best) continue
      best = distance
      shares = candidate
      point = [x, y, z]
      selected = key(column, row, depth)
      if (best >= radius ** 2) break
    }
    const bucket = grid.get(selected) ?? []
    bucket.push(...point)
    grid.set(selected, bucket)
    return shares
  }
}

export function* samples(model: Model3D, skin: Skin3D | undefined, options: BakeOptions3D) {
  const { result, total } = triangles(model, skin, options)
  const authored = authoredRegions(model)
  const random = generator(options.seed)
  const distribute = authored && options.interpolateBindings && spread(random, 0.003 * Math.sqrt(total / options.count))
  let slot = 0
  for (let index = 0; index < options.count; index++) {
    const place = ((index + random()) / options.count) * total
    while (slot < result.length - 1 && result[slot]!.end <= place) slot++
    const triangle = result[slot]!
    // Normalise the native sample count to the requested budget without changing regional ratios.
    let size = authored
      ? 0.94 * Math.sqrt(total / (options.count * triangle.factor * 0.82))
      : 1.274 * Math.sqrt(3) * Math.sqrt(total / (options.count * triangle.factor * Math.PI))
    if (distribute) {
      yield { ...triangle, size, shares: distribute(model.meshes[triangle.part]!.positions, triangle.corners, size) }
      continue
    }
    const root = Math.sqrt(random()),
      third = random()
    const shares = [1 - root, root * (1 - third), root * third]
    const primitive = skin?.primitives[triangle.part]
    if (primitive && '_CLOTH_PARTICLES' in model.meshes[triangle.part]!.attributes) {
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
    yield { ...triangle, size, shares }
  }
}
