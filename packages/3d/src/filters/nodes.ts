import type { Renderer } from '@automataframework/core'
import {
  filterAccess,
  paletteTable,
  filterSteps,
  filterStep,
  type RenderOwner,
  type ScreenFilter,
  type FilterEntry,
} from '@automataframework/core/render'
import type { RenderNode } from '../render-graph/types.ts'

export function screenFilters(
  owner: RenderOwner,
  filters: readonly ScreenFilter[],
  entries: readonly FilterEntry[],
  player: Renderer | undefined,
  frameNumber: () => number,
  passes: import('../appearance/types.ts').PassSettings,
) {
  const { targets } = owner
  let output = 'screen'
  const nodes = filterSteps(filters, entries).map((item): RenderNode => {
    const source = output
    const name = (output = 'filter:' + item.id)
    const access = { ...filterAccess(player), paletteTable: passes.paletteTable }
    const step = filterStep(item, owner.globalUniforms.node, access)
    let table: ReturnType<typeof paletteTable> | undefined
    const size = item.filter.space === 'display' ? owner.renderer.domElement : targets
    const { width, height } = size
    targets.add(name, { size: { width, height }, format: 'rgba8unorm', history: step.history, frame: frameNumber })
    return {
      name,
      reads: [source],
      writes: [name],
      build() {
        if (step.features.includes('TABLE') && step.bindTable) {
          table ??= paletteTable(owner, item)
          step.bindTable(table)
        }
        return { [name]: step.colour }
      },
      destroy: () => table?.destroy(),
      update(frame) {
        step.update(
          targets.get(source),
          step.history ? targets.previous(name) : undefined,
          { ...frame, width, height },
          { ...filterAccess(player), paletteTable: passes.paletteTable },
        )
      },
    }
  })
  return { nodes, output }
}
