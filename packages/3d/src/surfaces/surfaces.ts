import { figureOffset } from '../shaders/shared/layout.ts'
import { compose, multiply } from '../geometry/matrix.ts'
import { clamp, normalize3D } from '@automataframework/core'
import { z as schema } from 'zod'
import type { Shading, Vector3D } from '@automataframework/core'
import type { Quaternion, Matrix4 } from '../geometry/matrix.ts'
import type { Geometry, Batch, Program3D } from '../geometry/batches.ts'
/** Specifies the transform and appearance of a draw. */
export type Placement = {
  position3D: Vector3D
  rotation3D?: Quaternion
  scale3D?: Vector3D
  shading?: Shading
  material?: string
  instanceUniforms?: import('../geometry/batches.ts').InstanceUniforms
  color?: string
  fade?: number | undefined
  owner?: number
  /** Scene sorting layer for a material with afterFinish. */
  sortingLayer?: string | undefined
  /** Lower values blend first within one late owner. */
  order?: number | undefined
  bark?: boolean
}
export type SceneLight3D = { sunDirection3D: Vector3D; ambient: number }
/** Describes lighting supplied to a draw. */
export type DrawLight = SceneLight3D & { sun?: number; glow?: number; tint?: readonly [number, number, number] }
export type LightSlot3D = (
  position3D: Vector3D,
  figure: boolean,
  material: string | undefined,
  frame: SceneLight3D,
) => DrawLight
/** Prepares mesh or splat geometry with its shader program. */
export type Surface = {
  name: 'mesh' | 'splat'
  program: Program3D
  prepare(vertices: Float32Array<ArrayBuffer>): Geometry
  draw(batch: Batch, placement: Placement, projection: Matrix4, light: DrawLight, order: number): void
}
const colour = schema.string().regex(/^#[0-9a-f]{6}$/i, 'Use a colour like #ffa040.')
export function channels3D(color: string) {
  const value = Number.parseInt(colour.parse(color).slice(1), 16)
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255, 1]
}

export const place3D: Surface['draw'] = function (
  { uniforms },
  { position3D, rotation3D, scale3D, color = '#ffffff', owner },
  projection,
  light,
  order,
) {
  const model = compose(position3D, rotation3D, scale3D, uniforms.subarray(figureOffset.normals, figureOffset.tint))
  multiply(projection, model, uniforms)
  // Inverse transpose for rotation times independent axis scales.
  if (scale3D) {
    for (const [column, scale] of [scale3D.x, scale3D.y, scale3D.z].entries()) {
      for (let row = 0; row < 3; row++) {
        const index = column * 4 + row
        model[index] = model[index]! / (scale * scale || 1)
      }
    }
  }
  // The normal matrix transforms vectors (w=0), leaving its translation column free.
  uniforms[figureOffset.sunWeight] = light.sun ?? 1
  uniforms[figureOffset.glow] = light.glow ?? 0
  const channels = channels3D(color)
  if (light.tint) for (const [index, value] of light.tint.entries()) channels[index] = channels[index]! * value
  uniforms.set(channels, figureOffset.tint)
  uniforms[figureOffset.owner] = clamp(owner ?? order, 1, 65535)
  const { x, y, z } = normalize3D(light.sunDirection3D)
  uniforms.set([x, y, z, light.ambient], figureOffset.sunDirection)
}
