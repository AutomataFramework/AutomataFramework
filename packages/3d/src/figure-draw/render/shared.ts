import { cross, dot, type Vector3D } from '@automataframework/core'
import type { Batch } from '../../geometry/batches.ts'

// Recover each model column from clip coordinates, including off-centre lenses.
export function modelColumn(projection: Float32Array, uniforms: Float32Array, column: number) {
  const row = (i: number) => ({ x: projection[i]!, y: projection[i + 4]!, z: projection[i + 8]! })
  const depth = projection[3] || projection[7] || projection[11] ? 3 : 2
  const a = row(0),
    b = row(1),
    c = row(depth)
  const x = cross(b, c),
    y = cross(c, a),
    z = cross(a, b)
  const delta = (i: number) => uniforms[column + i]! - (column === 12 ? projection[12 + i]! : 0)
  const component = (key: keyof Vector3D) =>
    (x[key] * delta(0) + y[key] * delta(1) + z[key] * delta(depth)) / (dot(a, x) || 1)
  return { x: component('x'), y: component('y'), z: component('z') }
}
export function origin3D(projection: Float32Array, { uniforms, joints }: Batch) {
  return joints ? { x: joints[3]!, y: joints[7]!, z: joints[11]! } : modelColumn(projection, uniforms, 12)
}

/** Binds each expanded vertex or splat to weighted cloth particles. */
export type ClothBinding = {
  /** Four particle indices and four weights per expanded vertex or splat. */
  attributes: Float32Array
  /** One row of RGBA displacements, refreshed each draw. */
  offsets: Float32Array<ArrayBuffer>
}

/** Selects full and distant splat detail by the largest projected dimension of each region in pixels. */
export type SplatLod3D = { nearPixels: number; farPixels: number }
export const defaultSplatLod: SplatLod3D = { nearPixels: 120, farPixels: 28 }
export function splatLod3D(pixels: number, { nearPixels, farPixels } = defaultSplatLod, current?: number) {
  const above = (border: number, level: number) =>
    current === undefined ? pixels > border : current <= level ? pixels >= border * 0.9 : pixels > border * 1.1
  if (above(nearPixels, 0)) return 0
  if (current === undefined && pixels === farPixels) return 1
  return above(farPixels, 1) ? 1 : 2
}
