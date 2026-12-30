import type { RenderOwner } from '@automataframework/core/render'
import { attachment } from '../geometry/attachment.ts'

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
