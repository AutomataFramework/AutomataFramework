import { upscaleNode } from '../upscale/spatial.ts'
import { bypassInput } from '../../render-graph/building.ts'
import { focusScreen } from '../focus/node.ts'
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

export function lensNodes(
  owner: RenderOwner,
  passes: PassSettings,
  scene: readonly RenderNode[],
  grade?: { strongDeband?: boolean },
  display?: { width: number; height: number },
  frame?: () => number,
) {
  const { targets } = owner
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
  const focus = focusScreen(owner, passes, scene, output)
  if (focus) presentation.push(focus.node)
  const source = focus?.node.name ?? output
  if (passes.upscale !== 'off') {
    if (focus) bypassInput.set(focus.node, output)
    const velocity = scene.some((node) => node.writes.includes('velocity'))
    const node = upscaleNode(owner, passes.upscale, source, display ?? owner.renderer.domElement, velocity, frame)
    presentation.push(node)
    return { nodes: presentation, source: node.name, current: (name: string) => name }
  }
  return {
    nodes: presentation,
    source,
    current: (name: string) => (focus && name === focus.node.name && !focus.active() ? output : name),
  }
}
