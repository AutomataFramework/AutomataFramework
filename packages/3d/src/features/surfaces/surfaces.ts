import { z } from 'zod'
import type { Vector3D } from '@automataframework/core'
import type { Quaternion3D, Matrix4 } from '../maths/matrix.ts'
import type { Geometry3D, Batch3D, Program3D } from '../backend/backend.ts'
export type Placement3D = {
  position3D: Vector3D
  rotation3D?: Quaternion3D
  scale3D?: Vector3D
  color?: string
  owner?: number
}
export type Light3D = { sunDirection3D: Vector3D; ambient: number }
export type Surface3D = {
  name: 'mesh' | 'splat'
  program: Program3D
  prepare(vertices: Float32Array<ArrayBuffer>): Geometry3D
  draw(batch: Batch3D, placement: Placement3D, projection: Matrix4, light: Light3D, order: number): void
}
const colour = z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a colour like #ffa040.')
export function channels3D(color: string) {
  const value = Number.parseInt(colour.parse(color).slice(1), 16)
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255, 1]
}
