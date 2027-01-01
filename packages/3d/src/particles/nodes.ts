import type { ComputeNode, InstancedBufferGeometry } from 'three/webgpu'
import type { RenderNode } from '../render-graph/types.ts'
import { computeGroups } from '../render-graph/building.ts'
import type { RenderOwner } from '@automataframework/core/render'
import type { Batch } from '../geometry/batches.ts'
import { figureOffset } from '../shaders/shared/layout.ts'
import { geometryFor, instanceGeometry } from '../figure-draw/render/geometry.ts'
import { move, particleBuffers } from './compute/move.ts'
import { spawn } from './compute/spawn.ts'
import { computed, pigment, type Computed } from './instances.ts'

function gpuBoxes(owner: RenderOwner, batch: Batch, count: number) {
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

export function particleNodes(budget: number, physical = false): RenderNode[] {
  if (!budget) return []
  const slots: ReturnType<typeof gpuBoxes>[] = []
  const steps: ComputeNode[] = []
  let device: Parameters<typeof gpuBoxes>[0]
  const node: RenderNode = {
    name: 'particles',
    compute: 'optional',
    reads: [],
    writes: [],
    build({ owner }) {
      device = owner
      computeGroups.set(node, steps)
      return {}
    },
    update({ draws }) {
      steps.length = 0
      let used = 0
      for (const group of [draws.solid, ...draws.faded, ...(draws.late ?? []), { draws: draws.raw ?? [] }]) {
        for (const batch of group.draws) {
          const burst = batch.instances && computed.get(batch.instances)
          if (!burst) continue
          let slot = slots[used]
          if (slot?.count !== burst.count) {
            slot?.destroy()
            slots[used] = slot = gpuBoxes(device, batch, burst.count)
          }
          steps.push(...slot.update(batch, burst, physical))
          used++
        }
      }
      while (slots.length > used) slots.pop()!.destroy()
    },
    destroy() {
      for (const slot of slots.splice(0)) slot.destroy()
      steps.length = 0
    },
  }
  return [node]
}
