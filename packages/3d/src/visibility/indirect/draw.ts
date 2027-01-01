import { IndirectStorageBufferAttribute, type Scene } from 'three/webgpu'
import type { RenderOwner } from '@automataframework/core/render'
import { canCull } from '../../appearance/later/passes.ts'
import { cullSolids } from '../../render-graph/passes/scene.ts'
import type { FrameView3D, RenderNode } from '../../render-graph/types.ts'
import { depthLevels, depthPyramid } from '../../reflections/pyramid/depth.ts'
import { visibilityBounds, type Submission } from '../cull/bounds.ts'
import { header, stride, visibilityKernel, words } from '../cull/kernel.ts'

export function drawBuffers(owner: RenderOwner, count: number) {
  const records = owner.buffer('visibility bounds', 'storage', new Float32Array(header + stride * count), 4)
  const commands = new IndirectStorageBufferAttribute(new Uint32Array(words * count), 1)
  const levels = depthLevels.map((name) => owner.targets.get(name).texture)
  const kernel = visibilityKernel(records.attribute, commands, levels)
  return {
    count,
    commands,
    run(data: Float32Array<ArrayBuffer>) {
      records.write(data)
      owner.renderer.compute(kernel)
    },
    destroy() {
      kernel.dispose()
      commands.dispose()
      records.destroy()
    },
  }
}

export function bindCommands(commands: IndirectStorageBufferAttribute, submissions: Submission[]) {
  const restore = submissions.map(({ mesh, first, count }) => {
    const { geometry, onBeforeRender, onAfterRender } = mesh
    const offsets = Array.from({ length: count }, (_, index) => (first + index) * words * Uint32Array.BYTES_PER_ELEMENT)
    // Meshes can share geometry with each other and with shadow casters.
    mesh.onBeforeRender = (...args) => {
      onBeforeRender.apply(mesh, args)
      geometry.setIndirect(commands, offsets)
    }
    mesh.onAfterRender = (...args) => {
      geometry.setIndirect(null)
      onAfterRender.apply(mesh, args)
    }
    return () => {
      geometry.setIndirect(null)
      mesh.onBeforeRender = onBeforeRender
      mesh.onAfterRender = onAfterRender
    }
  })
  return () => {
    for (const reset of restore) reset()
  }
}

export function visibilityNodes(owner: RenderOwner, nodes: RenderNode[]) {
  if (!canCull(owner.gpu)) return nodes
  let visibility = nodes.find((node) => node.name === 'visibility')
  if (!visibility) {
    visibility = depthPyramid(owner)[0]!
    nodes.splice(nodes.findIndex((node) => node.name === 'forward') + 1, 0, visibility)
  }
  let buffers: ReturnType<typeof drawBuffers> | undefined
  const bounds = visibilityBounds()
  function prepare(scene: Scene, frame: FrameView3D) {
    const { data, submissions, count } = bounds(scene, frame)
    if (frame.width !== owner.targets.width || frame.height !== owner.targets.height) data[18] = 0
    if (!count) return undefined
    if (!buffers || buffers.count < count) {
      buffers?.destroy()
      buffers = drawBuffers(owner, count)
    }
    buffers.run(data)
    return bindCommands(buffers.commands, submissions)
  }
  cullSolids.set(visibility, prepare)
  const { destroy } = visibility
  visibility.destroy = () => {
    buffers?.destroy()
    destroy?.()
  }
  return nodes
}
