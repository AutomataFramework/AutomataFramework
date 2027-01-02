import type { RenderOwner } from '@automataframework/core/render'
import { attachment } from '../geometry/attachment.ts'

export const bypassInput = attachment<object, string>()
export const depthLayers = attachment<
  object,
  {
    render(camera: import('three/webgpu').Camera): number
    staticCasters: number
    destroy(): void
  }
>()
export const staticCasters = attachment<object, () => number>()
export const computeGroups = attachment<object, import('three/webgpu').ComputeNode[]>()
export const computeEnabled = attachment<object, () => boolean>()
export const skyRebuilt = attachment<object, () => boolean>()
export const buildingNode = attachment<RenderOwner, string>()

export function building<Result>(owner: RenderOwner, name: string, build: () => Result) {
  const previous = buildingNode.get(owner)
  buildingNode.set(owner, name)
  try {
    return build()
  } finally {
    if (previous === undefined) buildingNode.delete(owner)
    else buildingNode.set(owner, previous)
  }
}
