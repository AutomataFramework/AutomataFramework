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
import { depthOfField } from '../lens/focus/node.ts'
import type { photoFilter } from './photo.ts'
import type { RenderNode } from '../render-graph/types.ts'

export function screenFilters(
  owner: RenderOwner,
  filters: readonly ScreenFilter[],
  entries: readonly FilterEntry[],
  player: Renderer | undefined,
  frameNumber: () => number,
  passes: import('../appearance/types.ts').PassSettings,
  photo?: ReturnType<typeof photoFilter>,
  stock?: ScreenFilter,
) {
  const { targets } = owner
  const steps = filterSteps(filters, entries)
  if (stock)
    for (const step of steps)
      if (step.filter.name === stock.name && (step.settings as { palette: string }).palette === 'automata56')
        step.filter = stock
  if (photo) steps.splice(steps.findLastIndex(({ filter }) => filter.space === 'scene') + 1, 0, photo.step)
  let enlarged = false
  const focus =
    passes.depthOfField && passes.depthOfField !== 'off' ? depthOfField(owner, passes.depthOfField) : undefined
  let output = focus?.node.name ?? 'screen'
  let original: string | undefined
  let photoFrame = false
  function current(name: string, takingPhoto: boolean) {
    if (name === 'photo' && original && (!takingPhoto || !photo?.active())) name = original
    return focus && name === focus.node.name && !focus.active() ? 'screen' : name
  }
  const nodes = steps.map((item): RenderNode => {
    const source = output
    const appended = item === photo?.step
    if (appended) original = source
    const name = (output = appended ? 'photo' : 'filter:' + item.id)
    const access = { ...filterAccess(player), paletteTable: passes.paletteTable }
    const step = filterStep(item, owner.globalUniforms.node, access)
    let table: ReturnType<typeof paletteTable> | undefined
    // Later scene filters must preserve the enlarged picture.
    if (item.filter.name === 'pixel') enlarged = true
    const size = appended
      ? targets.get(source).description
      : enlarged || item.filter.space === 'display'
        ? owner.renderer.domElement
        : targets
    const { width, height } = size
    targets.add(name, { size: { width, height }, format: 'rgba8unorm', history: step.history, frame: frameNumber })
    const node: RenderNode = {
      name,
      reads: [source],
      writes: [name],
      build() {
        if (appended)
          step.update(
            targets.get(source),
            undefined,
            { width, height, tick: 0, tickProgress: 0, milliseconds: 0 },
            access,
          )
        if (step.features.includes('TABLE') && step.bindTable) {
          table ??= paletteTable(owner, item)
          step.bindTable(table)
        }
        return { [name]: step.colour }
      },
      destroy: () => table?.destroy(),
      update(frame) {
        step.update(
          targets.get(current(source, frame.photo)),
          step.history ? targets.previous(name) : undefined,
          { ...frame, width, height },
          { ...filterAccess(player), paletteTable: passes.paletteTable },
        )
      },
    }
    if (appended) {
      node.when = (frame) => {
        photoFrame = frame.photo
        return photoFrame && photo.active()
      }
    }
    return node
  })
  if (focus) nodes.unshift(focus.node)
  return { nodes, output: () => current(output, photoFrame), warm: nodes.find((node) => node.name === 'photo') }
}
