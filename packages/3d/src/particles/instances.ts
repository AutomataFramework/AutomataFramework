import {
  clamp,
  particlesAt3D,
  srgbToLinear,
  type Emitter,
  type EmitterTime,
  type Vector3D,
} from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import type { InstancedBufferGeometry } from 'three/webgpu'
import type { Batch } from '../geometry/batches.ts'
import { channels3D } from '../geometry/colour.ts'
import { figureOffset } from '../shaders/shared/layout.ts'
import { geometryFor, instanceGeometry } from '../figure-draw/render/geometry.ts'
import { move, particleBuffers } from './compute/move.ts'
import { spawn } from './compute/spawn.ts'

export type Burst = { file: Emitter; origin: Vector3D; time: EmitterTime }
export type Computed = Burst & { count: number; age: number; tint: Float32Array; ordinal: number }

function pigment(tint: Float32Array, colour: string, owner: number, linear = false) {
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

export function gpuBoxes(owner: RenderOwner, batch: Batch, count: number) {
  const buffers = particleBuffers(owner, count)
  const birth = spawn(buffers)
  const motion = move(buffers)
  const geometry = geometryFor(batch.geometry, false, false, new Float32Array(0)) as InstancedBufferGeometry
  geometry.instanceCount = count
  for (const [name, { attribute }] of Object.entries(buffers.columns)) {
    Object.assign(attribute, { isInstancedBufferAttribute: true, meshPerAttribute: 1 })
    geometry.setAttribute(name, attribute)
  }
  return {
    count,
    update(draw: Batch, { file, age, origin, time, tint, ordinal }: Computed, physical: boolean) {
      instanceGeometry.set(draw.instances!, geometry)
      const linear = physical && draw.shading === 'unlit'
      const palette = file.colours.map((colour) => pigment(tint, colour, draw.uniforms[figureOffset.owner]!, linear))
      birth.reset(file, time.startTick, palette, ordinal)
      motion.update(origin, age, file.gravity, file.fade === 'shrink' ? file.size * (1 - age / file.life) : file.size)
      return [birth.step, motion.step]
    },
    destroy() {
      geometry.dispose()
      birth.step.dispose()
      motion.step.dispose()
      buffers.destroy()
    },
  }
}
