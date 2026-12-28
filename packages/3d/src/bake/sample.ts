import { garmentStretch } from './stretch/stretch.ts'
import * as sampling from './surface/sampling.ts'
import * as visibility from './visibility.ts'
import { seededRandom, normalize3D } from '@automataframework/core'
import { boneNames } from '../rig/names.ts'
import type { Skin } from '../models/skins.ts'
import type { Model } from '../models/model.ts'
import { ModelError } from '../glb/read.ts'

/** Selects humanoid or custom naming and optional joint aliases. */
export type RigNames = { names: 'humanoid' | 'own'; joints?: Record<string, string> }
/** Controls seeded sampling, regional density and skin bindings for a bake. */
export type BakeOptions = {
  interpolateBindings?: boolean | undefined
  seed: number
  count: number
  density: { face: number; hands: number }
  names: RigNames
}
function factors(skin: Skin, { names, density }: BakeOptions) {
  const resolve = boneNames(names.names, names.joints)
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
export function authoredRegions(model: Model) {
  const extras = model.source.extras as { automataRegions?: unknown } | undefined
  return model.meshes.length > 0 && model.meshes.every((mesh) => Boolean(mesh.regions)) && extras?.automataRegions === 1
}

type Triangle = {
  lining: boolean
  hem: number | undefined
  sleeve: 'upper' | 'lower' | undefined
  coverage: visibility.Coverage
  border: sampling.Border
  triangle: number
  part: number
  corners: number[]
  normal: number[]
  factor: number
  end: number
}
export function triangles(model: Model, skin: Skin | undefined, options: BakeOptions) {
  const regions = skin ? factors(skin, options) : []
  const hidden = authoredRegions(model) ? visibility.garmentIndex(model) : undefined
  const result: Triangle[] = []
  let total = 0
  const order = model.source.meshes.flatMap((mesh) => mesh.primitives.map((primitive) => primitive.attributes))
  const parts = model.meshes
    .map((mesh, part) => ({ part, slot: order.indexOf(mesh.attributes) }))
    .toSorted((a, b) => a.slot - b.slot)
  const extras = model.source.extras as { automataCovered?: unknown } | undefined
  const covered = new Set(Array.isArray(extras?.automataCovered) ? extras.automataCovered : [])
  const growth = hidden && skin ? garmentStretch(model, skin, options.names.joints) : undefined
  let triangle = 0
  for (const { part } of parts) {
    const mesh = model.meshes[part]!
    const { positions, indices } = mesh
    const lining =
      !!hidden?.wear.size && (mesh.extras as { automataSlot?: string } | undefined)?.automataSlot === 'covered'
    const stretch = growth?.get(part)
    const tags = hidden && mesh.regions
    const panel = hidden?.panels.get(mesh)
    const edges = tags && sampling.boundaries(mesh)
    const weights = skin?.primitives[part]
    const joint = (i: number) => skin?.joints[weights!.joints[i * 4]!]!.name ?? ''
    const shell = !!(options.interpolateBindings && panel && !panel.narrow && panel.rank === hidden?.outerRank)
    const hem = shell
      ? positions.reduce((min, value, i) => (i % 3 === 1 && value < min ? value : min), Infinity)
      : undefined
    function density(index: number) {
      const region = tags?.[index] ?? 0
      const head = region === 1 || region === 4 || (region >= 8 && region <= 10)
      const row = Math.floor(100 * positions[index * 3 + 1]!)
      const band = panel && (panel.girth.get(row) ?? 0) < (hidden!.body.get(row) ?? 0) / 6
      const rate = !options.interpolateBindings
        ? 1
        : head
          ? Math.sqrt(options.density.face / 2)
          : region === 5
            ? 0.46
            : band || panel?.narrow
              ? 2
              : 1
      if (tags) return rate / (0.82 * sampling.spacing(region, options.density) ** 2)
      if (!weights) return 1
      let value = 0
      for (let slot = index * 4; slot < index * 4 + 4; slot++)
        value += weights.weights[slot]! * regions[weights.joints[slot]!]!
      return value
    }
    for (let start = 0; start < indices.length; start += 3, triangle++) {
      // Skin under clothes and spare garments stay out of the one baked surface.
      if (!lining && covered.has(triangle)) continue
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
      const cuff =
        options.interpolateBindings &&
        hidden?.panels.size &&
        region === 0 &&
        corners.every((i) => /arm_|hand/.test(joint(i)))
      const trunk =
        options.interpolateBindings && tags && region === 0 && corners.every((i) => /^(pelvis|spine)/.test(joint(i)))
      let coverage: visibility.Coverage = 'rigid'
      if (options.interpolateBindings) coverage = cuff ? 'cuff' : trunk || region >= 16 ? 'enclosed' : 'contact'
      let sleeve: Triangle['sleeve']
      if (shell) {
        if (corners.some((i) => /lowerarm_/.test(joint(i)))) sleeve = 'lower'
        else if (corners.some((i) => /upperarm_/.test(joint(i)))) sleeve = 'upper'
      }
      const factor =
        ((cuff ? 2.5 : (stretch?.[start / 3] ?? 1)) * corners.reduce((sum, index) => sum + density(index), 0)) /
        3 /
        (border.length ? 0.6 ** 2 : 1)
      total += (length / 2) * factor
      result.push({ lining, triangle, part, corners, normal, border, coverage, hem, sleeve, factor, end: total })
    }
  }
  if (!total) throw new ModelError('has no triangles with area')
  return { result, total, hidden }
}
export function* samples(
  model: Model,
  skin: Skin | undefined,
  options: BakeOptions,
  { result, total, hidden } = triangles(model, skin, options),
) {
  const authored = authoredRegions(model)
  // The original bake rounded the first sum before truncating even near MAX_SAFE_INTEGER.
  const increment = 0x6d2b79f5
  const random = seededRandom(((options.seed + increment) | 0) - increment)
  const distribute =
    authored && options.interpolateBindings && sampling.spread(random, 0.003 * Math.sqrt(total / options.count))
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
      let covered = 0
      if (hidden && mesh.regions![triangle.corners[0]!] !== 5) {
        const region = mesh.regions![triangle.corners[0]!]!
        const [x, y, z] = triangle.normal
        const normal = mesh.normals.length
          ? normalize3D(sampling.samplePoint(mesh.normals, triangle.corners, shares))
          : { x: x!, y: y!, z: z! }
        const centre = sampling.samplePoint(mesh.positions, triangle.corners, shares)
        // The writer assigns the dominant corner's region. A mixed wrist triangle
        // can produce a hand sample, which needs contact coverage even at a cuff.
        const dominant = shares.reduce((best, share, i) => (share > shares[best]! ? i : best), 0)
        const sampled = mesh.regions![triangle.corners[dominant]!]!
        const coverage = triangle.coverage === 'cuff' && sampled !== 0 ? 'contact' : triangle.coverage
        const blocker = hidden.covering(centre, normal, region, coverage)
        if (blocker) {
          covered = hidden.wear.get(blocker) ?? 0
          if (!covered) continue
        } else if (triangle.lining) continue
      }
      if (!covered) remaining--
      yield { ...triangle, size, shares, covered }
    }
  }
}
