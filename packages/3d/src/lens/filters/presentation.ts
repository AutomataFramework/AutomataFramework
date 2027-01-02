import { activeLens } from './aberration.ts'
import { edgeNode } from './edges.ts'
import { debandNode } from './deband.ts'
import type { FilterEntry, RenderOwner } from '@automataframework/core/render'
import type { RenderNode } from '../../render-graph/types.ts'
import type { PassSettings } from '../../appearance/types.ts'

export function enabledFilters(entries: readonly FilterEntry[], lessMotion: boolean) {
  return entries.filter(({ on, name, settings }) => {
    return on && name !== 'grade' && activeLens(name, settings, lessMotion)
  })
}

export function lensNodes(targets: RenderOwner['targets'], passes: PassSettings, grade?: { strongDeband?: boolean }) {
  let output = 'screen'
  const presentation: RenderNode[] = []
  function append(node: RenderNode) {
    presentation.push(node)
    output = node.name
    const { width, height } = targets.get('screen').description
    targets.add(output, { format: 'rgba8unorm', size: { width, height } })
  }
  if (grade?.strongDeband) append(debandNode())
  if (passes.antiAliasing === 'edges') append(edgeNode(output))
  return presentation
}
