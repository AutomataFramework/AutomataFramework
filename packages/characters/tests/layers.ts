import { files } from './files.ts'
import { readFileSync } from 'node:fs'
import { cross, dot, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import { readGlb, readSkin } from '@automataframework/3d/scene'
import { appearance, authorFigure } from '../src/author.ts'

export type Layer = {
  positions: ArrayLike<number>
  indices: ArrayLike<number>
  joints: number[]
  weights: number[]
  layer: number
  normals: ArrayLike<number>
  cloth?: { joints: ArrayLike<number>; weights: ArrayLike<number> } | undefined
}
/** Author the figure in a recipe file and read every layer back with its joint weights. */
export async function authored(path: URL) {
  const recipe = appearance(JSON.parse(readFileSync(path, 'utf8')))
  const result = await authorFigure(recipe.base, recipe, files)
  if (!result.ok) throw Error(result.problems[0]!.message)
  const { bytes } = result.value
  const model = readGlb(recipe.id, bytes)
  if (!model.ok) throw Error(model.problems[0]!.message)
  const binding = readSkin(model.value, recipe.id)
  if (!binding.ok) throw Error(binding.problems[0]!.message)
  const names = binding.value.joints.map(({ name }) => name)
  const layers = model.value.meshes.map(({ positions, normals, indices, extras }, i): Layer => {
    const { joints, weights } = binding.value.primitives[i]!
    return {
      cloth: binding.value.primitives[i]!.cloth,
      positions,
      normals: normals!,
      indices,
      joints: Array.from(joints),
      weights: Array.from(weights),
      layer: (extras as { automataLayer: number }).automataLayer,
    }
  })
  return { recipe, bytes, names, layers }
}

/** Distance along a ray to a triangle, or infinity. */
export function strike(from: Vector3D, ray: Vector3D, [a, b, c]: Vector3D[]) {
  const bx = b!.x - a!.x,
    by = b!.y - a!.y,
    bz = b!.z - a!.z
  const cx = c!.x - a!.x,
    cy = c!.y - a!.y,
    cz = c!.z - a!.z
  const px = ray.y * cz - ray.z * cy,
    py = ray.z * cx - ray.x * cz,
    pz = ray.x * cy - ray.y * cx
  const area = bx * px + by * py + bz * pz
  if (Math.abs(area) < 1e-14) return Infinity
  const x = from.x - a!.x,
    y = from.y - a!.y,
    z = from.z - a!.z
  const u = (x * px + y * py + z * pz) / area
  if (u < 0 || u > 1) return Infinity
  const qx = y * bz - z * by,
    qy = z * bx - x * bz,
    qz = x * by - y * bx
  const v = (ray.x * qx + ray.y * qy + ray.z * qz) / area,
    distance = (cx * qx + cy * qy + cz * qz) / area
  return v >= 0 && u + v <= 1 && distance > 0 ? distance : Infinity
}
export const points = ({ positions }: Layer) =>
  Array.from({ length: positions.length / 3 }, (_, i) => ({
    x: positions[3 * i]!,
    y: positions[3 * i + 1]!,
    z: positions[3 * i + 2]!,
  }))
export const corners = ({ indices }: Layer) =>
  Array.from({ length: indices.length / 3 }, (_, i) => [indices[3 * i]!, indices[3 * i + 1]!, indices[3 * i + 2]!])
/** Whether a triangle's box comes within `reach` metres of a point along every axis. */
export const beside = ({ x, y, z }: Vector3D, [a, b, c]: Vector3D[], reach: number) =>
  Math.min(a!.y, b!.y, c!.y) <= y + reach &&
  Math.max(a!.y, b!.y, c!.y) >= y - reach &&
  Math.min(a!.x, b!.x, c!.x) <= x + reach &&
  Math.max(a!.x, b!.x, c!.x) >= x - reach &&
  Math.min(a!.z, b!.z, c!.z) <= z + reach &&
  Math.max(a!.z, b!.z, c!.z) >= z - reach
/** Metres from a triangle's plane, positive on the side its winding faces. */
export function height(point: Vector3D, [a, b, c]: Vector3D[]) {
  return dot(normalize3D(cross(subtract3D(b!, a!), subtract3D(c!, a!))), subtract3D(point, a!))
}
/** Moves that open the most room between skin and cloth. */
export const actions = {
  wave: { action: { kind: 'wave', progress: 0.5 } },
  reach: { action: { kind: 'reach', progress: 0.5 } },
  crouch: { crouch: 0.9 },
  jump: { action: { kind: 'recover', progress: 0.36 }, speed: 3.4, phase: 0.45 },
} as const
