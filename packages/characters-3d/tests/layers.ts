import { readFileSync } from 'node:fs'
import { cross3D, dot3D, normalize3D, subtract3D, type Vector3D } from '@automataframework/core'
import { readGlb3D, readSkin3D } from '@automataframework/3d/scene'
import { appearance3D, authorFigure3D } from '../src/author.ts'

export type Layer = {
  positions: ArrayLike<number>
  indices: ArrayLike<number>
  joints: number[]
  weights: number[]
  layer: number
  normals: ArrayLike<number>
}
/** Author the figure in a recipe file and read every layer back with its joint weights. */
export function authored(path: URL) {
  const recipe = appearance3D(JSON.parse(readFileSync(path, 'utf8')))
  const result = authorFigure3D(recipe.base, recipe)
  if (!result.ok) throw Error(result.problems[0]!.message)
  const { bytes } = result.value
  const model = readGlb3D(recipe.id, bytes)
  if (!model.ok) throw Error(model.problems[0]!.message)
  const binding = readSkin3D(model.value, recipe.id)
  if (!binding.ok) throw Error(binding.problems[0]!.message)
  const names = binding.value.joints.map(({ name }) => name)
  const layers = model.value.meshes.map(({ positions, normals, indices, extras }, i): Layer => {
    const { joints, weights } = binding.value.primitives[i]!
    return {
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
  const ab = subtract3D(b!, a!),
    ac = subtract3D(c!, a!),
    p = cross3D(ray, ac)
  const area = dot3D(ab, p)
  if (Math.abs(area) < 1e-14) return Infinity
  const offset = subtract3D(from, a!)
  const u = dot3D(offset, p) / area,
    q = cross3D(offset, ab)
  const v = dot3D(ray, q) / area,
    distance = dot3D(ac, q) / area
  return u >= 0 && v >= 0 && u + v <= 1 && distance > 0 ? distance : Infinity
}
export const points = ({ positions }: Layer) =>
  Array.from({ length: positions.length / 3 }, (_, i) => ({
    x: positions[3 * i]!,
    y: positions[3 * i + 1]!,
    z: positions[3 * i + 2]!,
  }))
export const corners = ({ indices }: Layer) =>
  Array.from({ length: indices.length / 3 }, (_, i) => [indices[3 * i]!, indices[3 * i + 1]!, indices[3 * i + 2]!])
/** Metres from a triangle's plane, positive on the side its winding faces. */
export function height(point: Vector3D, [a, b, c]: Vector3D[]) {
  return dot3D(normalize3D(cross3D(subtract3D(b!, a!), subtract3D(c!, a!))), subtract3D(point, a!))
}
/** Moves that open the most room between skin and cloth. */
export const actions = {
  wave: { action: { kind: 'wave', progress: 0.5 } },
  reach: { action: { kind: 'reach', progress: 0.5 } },
  crouch: { crouch: 0.9 },
  jump: { action: { kind: 'recover', progress: 0.36 }, speed: 3.4, phase: 0.45 },
} as const
