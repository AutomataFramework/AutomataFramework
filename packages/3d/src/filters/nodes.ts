import { lensNodes } from '../lens/filters/presentation.ts'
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
  grade?: { strongDeband?: boolean },
) {
  const { targets } = owner
  const steps = filterSteps(filters, entries)
  if (stock)
    for (const step of steps)
      if (step.filter.name === stock.name && (step.settings as { palette: string }).palette === 'automata56')
        step.filter = stock
  if (photo) steps.splice(steps.findLastIndex(({ filter }) => filter.space === 'scene') + 1, 0, photo.step)
  let enlarged = false
  const nodes = lensNodes(targets, passes, grade)
  let output = nodes.at(-1)?.name ?? 'screen'
  let original: string | undefined
  let photoFrame = false
  const current = (name: string, takingPhoto: boolean) =>
    name === 'photo' && original && (!takingPhoto || !photo?.active()) ? original : name
  for (const item of steps) {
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
        if (appended) {
          const frame = { width, height, tick: 0, tickProgress: 0, milliseconds: 0 }
          step.update(targets.get(source), undefined, frame, access)
        }
        if (step.features.includes('TABLE') && step.bindTable) {
          table ??= paletteTable(owner, item)
          step.bindTable(table)
        }
        return { [name]: step.colour }
      },
      destroy() {
        table?.destroy()
        step.colour.dispose()
      },
      update(frame) {
        const sourceFrame = targets.get(current(source, frame.photo))
        const history = step.history ? targets.previous(name) : undefined
        const permissions = { ...filterAccess(player), paletteTable: passes.paletteTable }
        step.update(sourceFrame, history, { ...frame, width, height }, permissions)
      },
    }
    if (appended)
      node.when = (frame) => {
        photoFrame = frame.photo
        return photoFrame && photo.active()
      }
    nodes.push(node)
  }
  return { nodes, output: () => current(output, photoFrame), warm: nodes.find((node) => node.name === 'photo') }
}
