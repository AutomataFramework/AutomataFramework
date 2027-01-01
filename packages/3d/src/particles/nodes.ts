import { heightPicture, sectorMeshes } from '../built-scene/height.ts'
import { depthFloor, ground, type Floor } from './compute/collide.ts'
import { trail } from './compute/trail.ts'
import type { Vector3D } from '@automataframework/core'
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

function gpuBoxes(
  owner: RenderOwner,
  batch: Batch,
  burst: Computed,
  floor?: Floor,
  parent?: ReturnType<typeof particleBuffers>,
) {
  const { count, file } = burst
  const ribbon = file.gpu?.trail
  const buffers = particleBuffers(owner, count, ribbon?.points)
  const strip = ribbon && trail(owner, buffers, ribbon)
  const running = !!(floor || file.gpu?.pulls?.length)
  let previous = -1,
    frame = -1
  const birth = spawn(buffers)
  const motion = move(buffers, file, floor, parent)
  const geometry = geometryFor(batch.geometry, false, false, new Float32Array(0)) as InstancedBufferGeometry
  geometry.instanceCount = count * (ribbon?.points ?? 1)
  for (const [name, { attribute }] of Object.entries(buffers.columns)) {
    Object.assign(attribute, { isInstancedBufferAttribute: true, meshPerAttribute: 1 })
    geometry.setAttribute(name, attribute)
  }
  return {
    buffers,
    finished: () => previous === file.life,
    update(
      draw: Batch,
      { file: source, age, origin, time, tint, ordinal }: Computed,
      physical: boolean,
      eye: Vector3D,
    ) {
      instanceGeometry.set(draw.instances!, geometry)
      if (age < previous) previous = frame = -1
      const spawnNow = !running || previous < 0
      if (spawnNow) {
        const linear = physical && draw.shading === 'unlit'
        const palette = source.colours.map((colour) =>
          pigment(tint, colour, draw.uniforms[figureOffset.owner]!, linear),
        )
        birth.reset(source, time.startTick, palette, ordinal)
      }
      const size = source.fade === 'shrink' ? source.size * (1 - age / source.life) : source.size
      motion.update(origin, age, source.gravity, size, previous)
      if (previous !== age) frame++
      strip?.update(frame, eye)
      previous = age
      return [...(spawnNow ? [birth.step] : []), motion.step, ...(strip ? [strip.step] : [])]
    },
    destroy() {
      strip?.destroy()
      geometry.dispose()
      birth.step.dispose()
      motion.step.dispose()
      buffers.destroy()
    },
  }
}

export function particleNodes(budget: number, physical = false, nodes?: object): RenderNode[] {
  if (!budget) return []
  const slots = new Map<string, ReturnType<typeof gpuBoxes>>()
  let picture: ReturnType<typeof heightPicture> | undefined,
    heights: ReturnType<typeof ground> | undefined,
    depth: ReturnType<typeof depthFloor> | undefined,
    previous: Float32Array | undefined
  const steps: ComputeNode[] = []
  let device: Parameters<typeof gpuBoxes>[0]
  const node: RenderNode = {
    name: 'particles',
    compute: 'optional',
    reads: [],
    writes: [],
    build({ owner }) {
      device = owner
      const meshes = nodes && sectorMeshes.get(nodes)
      if (meshes?.length) picture = heightPicture(meshes)
      computeGroups.set(node, steps)
      return {}
    },
    update({ draws, camera }) {
      steps.length = 0
      const unused = new Set(slots.keys())
      let plain = 0
      function submit(batch: Batch, burst: Computed, parent?: ReturnType<typeof particleBuffers>) {
        const { file, count, ordinal, time, origin } = burst
        const effects = file.gpu
        const stateful =
          parent || effects?.trail || effects?.pulls?.length || effects?.collide !== 'none' || effects.child
        const key = stateful
          ? JSON.stringify([file, ordinal, time.startTick, origin, count, burst.parent])
          : plain++ + ':' + count
        unused.delete(key)
        let slot = slots.get(key)
        if (!slot) {
          const mode = file.gpu?.collide
          if (mode === 'depth') depth ??= depthFloor(device.targets.get('depth').texture)
          if (mode === 'height' && picture) heights ??= ground(device, picture)
          const floor = mode === 'depth' ? depth : mode === 'height' ? heights : undefined
          slot = gpuBoxes(device, batch, burst, floor, parent)
          slots.set(key, slot)
        }
        if (burst.age === file.life && slot.finished()) return slot.buffers
        steps.push(...slot.update(batch, burst, physical, camera.position3D))
        return slot.buffers
      }
      for (const group of [draws.solid, ...draws.faded, ...(draws.late ?? []), { draws: draws.raw ?? [] }]) {
        for (const batch of group.draws) {
          const burst = batch.instances && computed.get(batch.instances)
          if (!burst) continue
          const parent = burst.parent
          const source = parent && submit(batch, { ...burst, ...parent, age: parent.file.life, parent: undefined })
          submit(batch, burst, source)
        }
      }
      depth?.update(previous)
      previous = draws.projection.slice()
      for (const key of unused) {
        slots.get(key)!.destroy()
        slots.delete(key)
      }
    },
    destroy() {
      for (const slot of slots.values()) slot.destroy()
      slots.clear()
      heights?.destroy()
      steps.length = 0
    },
  }
  return [node]
}
