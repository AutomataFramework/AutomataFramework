import { filterTarget } from '../render-graph/filter-target.ts'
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
  scene: readonly RenderNode[] = [],
  display?: { width: number; height: number },
) {
  const { targets } = owner
  const steps = filterSteps(filters, entries)
  if (stock)
    for (const step of steps)
      if (step.filter.name === stock.name && (step.settings as { palette: string }).palette === 'automata56')
        step.filter = stock
  if (photo) steps.splice(steps.findLastIndex(({ filter }) => filter.space === 'scene') + 1, 0, photo.step)
  let enlarged = passes.upscale !== 'off'
  const { nodes, source: first, current: lensOutput } = lensNodes(owner, passes, scene, grade, display, frameNumber)
  let output = first
  let original: string | undefined
  let photoFrame = false
  const current = (name: string, takingPhoto: boolean) =>
    lensOutput(name === 'photo' && original && (!takingPhoto || !photo?.active()) ? original : name)
  const access = () => ({ ...filterAccess(player), paletteTable: passes.paletteTable })
  for (const item of steps) {
    const source = output
    const appended = item === photo?.step
    if (appended) original = source
    const name = (output = appended ? 'photo' : 'filter:' + item.id)
    const initial = access()
    const step = filterStep(item, owner.globalUniforms.node, initial)
    let table: ReturnType<typeof paletteTable> | undefined
    enlarged ||= item.filter.space === 'upscale' || item.filter.name === 'pixel'
    const size = appended
      ? targets.get(source).description
      : enlarged || item.filter.space === 'display'
        ? (display ?? owner.renderer.domElement)
        : targets
    const update = filterTarget(owner, name, item.filter, step, size, frameNumber)
    const node: RenderNode = {
      name,
      reads: [source],
      writes: [name],
      build() {
        if (appended) {
          const { width, height } = size
          update(targets.get(source), { width, height, tick: 0, tickProgress: 0, milliseconds: 0 }, initial)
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
        update(targets.get(current(source, frame.photo)), frame, access())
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
