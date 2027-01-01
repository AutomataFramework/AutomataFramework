import {
  clamp,
  particlesAt3D,
  srgbToLinear,
  type Emitter,
  type EmitterTime,
  type Vector3D,
} from '@automataframework/core'
import { attachment } from '../geometry/attachment.ts'
import type { Batch } from '../geometry/batches.ts'
import { channels3D } from '../geometry/colour.ts'
import { figureOffset } from '../shaders/shared/layout.ts'

export type Burst = {
  parent?: import('./compute/child.ts').Parent | undefined
  file: Emitter
  origin: Vector3D
  time: EmitterTime
}
export type Computed = Burst & { count: number; age: number; tint: Float32Array; ordinal: number }

export const computed = attachment<Float32Array, Computed>()

export function pigment(tint: Float32Array, colour: string, owner: number, linear = false) {
  const rgb = channels3D(colour)
  for (let channel = 0; channel < 3; channel++) {
    const value = Math.fround(rgb[channel]!) * tint[channel]!
    rgb[channel] = linear ? srgbToLinear(value) : value
  }
  rgb[3] = clamp(owner, 1, 65535)
  return rgb
}

export function cpuBoxes({ file, origin, time }: Burst) {
  const particles = particlesAt3D(file, time)
  if (!particles.length) return
  return (batch: Batch) => {
    const rows = new Float32Array(particles.length * 16)
    const tint = batch.uniforms.subarray(figureOffset.tint, figureOffset.owner)
    const first = batch.uniforms[figureOffset.owner]!
    for (const [index, { position3D, size, colour }] of particles.entries()) {
      const offset = index * 16
      rows[offset] = rows[offset + 5] = rows[offset + 10] = size
      rows[offset + 3] = origin.x + position3D.x
      rows[offset + 7] = origin.y + position3D.y
      rows[offset + 11] = origin.z + position3D.z
      rows.set(pigment(tint, colour, first), offset + 12)
    }
    return rows
  }
}
