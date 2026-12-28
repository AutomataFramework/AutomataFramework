import { gradeData, type GradeSettings, type Renderer } from '@automataframework/core'
import {
  filterAccess,
  gradeFilter,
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
  grade?: { before: number; current(): GradeSettings },
) {
  const { targets } = owner
  const chain = [...entries]
  if (grade) chain.splice(grade.before, 0, { id: 'grade', name: 'grade', on: true, settings: {} })
  const steps = filterSteps(grade ? [...filters, gradeFilter] : filters, chain)
  const gradeIndex = steps.findIndex((item) => item.filter === gradeFilter)
  if (grade && gradeIndex >= 0) {
    steps[gradeIndex]!.filter = {
      ...gradeFilter,
      features: () => (grade.current().deband ? ['SHARPEN', 'DEBAND'] : ['SHARPEN']),
      uniforms(_, frame) {
        const controls = { ...grade.current(), exposure: 0, temperature: 0, tint: 0 }
        const access = filterAccess(player)
        return gradeData(controls, {
          toneMap: 'none',
          time: frame.milliseconds / 1000,
          lessMotion: access.lessMotion || access.lessFlashing,
        })
      },
    }
  }
  if (photo) steps.splice(steps.findLastIndex(({ filter }) => filter.space === 'scene') + 1, 0, photo.step)
  let output = 'screen'
  let original: string | undefined
  let photoFrame = false
  const current = (name: string, takingPhoto: boolean) =>
    name === 'photo' && original && (!takingPhoto || !photo?.active()) ? original : name
  const nodes = steps.map((item, index): RenderNode => {
    const source = output
    const appended = item === photo?.step
    if (appended) original = source
    const name = (output = appended ? 'photo' : 'filter:' + item.id)
    const access = { ...filterAccess(player), paletteTable: passes.paletteTable }
    const step = filterStep(item, owner.globalUniforms.node, access)
    let table: ReturnType<typeof paletteTable> | undefined
    // With no authored scene filters Vintage can finish at display resolution.
    const size =
      appended || index === gradeIndex
        ? targets.get(source).description
        : item.filter.space === 'display'
          ? owner.renderer.domElement
          : targets
    const { width, height } = size
    targets.add(name, {
      size: { width, height },
      format: index < gradeIndex ? 'rgba16float' : 'rgba8unorm',
      history: step.history,
      frame: frameNumber,
    })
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
  return { nodes, output: () => current(output, photoFrame), warm: nodes.find((node) => node.name === 'photo') }
}
