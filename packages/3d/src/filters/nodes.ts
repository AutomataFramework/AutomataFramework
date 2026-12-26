import type { Renderer } from '@automataframework/core'
import {
  filterAccess,
  filterSteps,
  filterStep,
  type RenderOwner,
  type ScreenFilter,
  type FilterEntry,
} from '@automataframework/core/render'
import type { RenderNode3D } from '../render-graph/types.ts'

export function screenFilters(
  owner: RenderOwner,
  filters: readonly ScreenFilter[],
  entries: readonly FilterEntry[],
  player: Renderer | undefined,
  frameNumber: () => number,
) {
  const { targets } = owner
  let output = 'screen'
  const nodes = filterSteps(filters, entries).map((item): RenderNode3D => {
    const source = output
    const name = (output = 'filter:' + item.id)
    const step = filterStep(item, owner.globalUniforms.node)
    const size = item.filter.space === 'display' ? owner.renderer.domElement : targets
    const { width, height } = size
    targets.add(name, { size: { width, height }, format: 'rgba8unorm', history: step.history, frame: frameNumber })
    return {
      name,
      reads: [source],
      writes: [name],
      build: () => ({ [name]: step.colour }),
      update(frame) {
        step.update(
          targets.get(source),
          step.history ? targets.previous(name) : undefined,
          { ...frame, width, height },
          filterAccess(player),
        )
      },
    }
  })
  return { nodes, output }
}
