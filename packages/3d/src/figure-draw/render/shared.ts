import { clamp, cross3D, dot3D, type Vector3D } from '@automataframework/core'
import type { Batch3D } from '../../gpu/batch.ts'

// Recover each model column from clip coordinates, including off-centre lenses.
export function modelColumn(projection: Float32Array, uniforms: Float32Array, column: number) {
  const row = (i: number) => ({ x: projection[i]!, y: projection[i + 4]!, z: projection[i + 8]! })
  const depth = projection[3] || projection[7] || projection[11] ? 3 : 2
  const a = row(0),
    b = row(1),
    c = row(depth)
  const x = cross3D(b, c),
    y = cross3D(c, a),
    z = cross3D(a, b)
  const delta = (i: number) => uniforms[column + i]! - (column === 12 ? projection[12 + i]! : 0)
  const component = (key: keyof Vector3D) =>
    (x[key] * delta(0) + y[key] * delta(1) + z[key] * delta(depth)) / (dot3D(a, x) || 1)
  return { x: component('x'), y: component('y'), z: component('z') }
}
export function origin3D(projection: Float32Array, { uniforms, joints }: Batch3D) {
  return joints ? { x: joints[3]!, y: joints[7]!, z: joints[11]! } : modelColumn(projection, uniforms, 12)
}

export type ClothBinding3D = {
  /** Four particle indices and four weights per expanded vertex or splat. */
  attributes: Float32Array
  /** One row of RGBA displacements, refreshed each draw. */
  offsets: Float32Array<ArrayBuffer>
}

export type SplatLod3D = { nearPixels: number; farPixels: number; farStride: number; nearScale: number }
export function splatLod3D(pixels: number, count: number, lod: SplatLod3D, regional = false) {
  const distance = clamp((lod.nearPixels - pixels) / Math.max(1, lod.nearPixels - lod.farPixels))
  const keepRatio = 1 / Math.max(1, 1 + distance * (lod.farStride - 1))
  const density = regional ? 1 : clamp(Math.sqrt(20000 / count), 0.8, 1)
  const scale = (regional ? 1 : lod.nearScale) * Math.sqrt(1 / keepRatio) * (1 + 0.14 * distance) * density
  return { keepRatio, scale }
}

export const lightingGLSL = (body: string) => `vec3 lighting(){
 vec3 n=axis/max(length(axis),0.000001);${body}
}`
export const lightingWGSL = (body: string) => `fn lighting(world:vec3f,axis:vec3f)->vec3f{
 let n=axis/max(length(axis),0.000001);${body}
}`
