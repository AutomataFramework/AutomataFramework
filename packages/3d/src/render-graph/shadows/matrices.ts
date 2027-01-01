import { cross, dot, normalize3D, type Vector3D } from '@automataframework/core'
import type { LookLamp as PointLight } from '../../light/lamps.ts'
export const resolution = 1024
// The same signed clip coordinates drive sampling on both devices.
export function sunMatrix3D(direction: Vector3D, focus: Vector3D, radius: number) {
  const back = normalize3D(direction)
  const up = Math.abs(back.y) > 0.99 ? { x: 0, y: 0, z: 1 } : { x: 0, y: 1, z: 0 }
  const right = normalize3D(cross(up, back))
  const matrix = new Float32Array(16)
  for (const [row, axis] of [right, cross(back, right), back].entries()) {
    const scale = (row === 2 ? -0.5 : 1) / radius
    matrix[row] = axis.x * scale
    matrix[row + 4] = axis.y * scale
    matrix[row + 8] = axis.z * scale
    const offset = -dot(axis, focus) * scale
    matrix[row + 12] = Math.round(offset * (resolution / 2)) / (resolution / 2)
  }
  matrix[15] = 1
  return matrix
}

export function depthView(matrix: Float32Array) {
  const view = matrix.slice()
  for (const index of [2, 6, 10, 14]) view[index] = (view[index]! + view[index + 1]!) * 0.5
  return view
}

export function cascade3D(eye: Vector3D, sun: Vector3D, radius: number, size: number) {
  const right = normalize3D(cross(Math.abs(sun.y) > 0.99 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 }, sun))
  const up = cross(sun, right)
  const step = (2 * radius) / size
  const centre = (axis: Vector3D) => Math.round(dot(axis, eye) / step) * step
  const depth = 4 * radius
  const matrix = new Float32Array(16)
  for (const [i, key] of (['x', 'y', 'z'] as const).entries())
    matrix.set([right[key] / radius, up[key] / radius, -sun[key] / depth], i * 4)
  matrix.set([-centre(right) / radius, -centre(up) / radius, 0.5 + centre(sun) / depth, 1], 12)
  return matrix
}
// Six 90 degree views. The two cyclic axes are the face coordinates in the receiver.
export function pointView3D(light: PointLight, face: number) {
  const axis = face >> 1,
    sign = face % 2 ? -1 : 1
  const matrix = new Float32Array(16)
  matrix[((axis + 1) % 3) * 4] = 1
  matrix[((axis + 2) % 3) * 4 + 1] = 1
  matrix[axis * 4 + 2] = matrix[axis * 4 + 3] = sign
  const { x, y, z } = light.position3D
  for (let i = 0; i < 4; i++) matrix[12 + i] = -x * matrix[i]! - y * matrix[i + 4]! - z * matrix[i + 8]!
  matrix[14] = matrix[14]! - 0.03
  return matrix
}
