import type { RenderOwner } from '@automataframework/core/render'
import type { PassSettings } from '../../appearance/types.ts'
import { bloomChain } from '../../render-graph/cards/film.ts'
import { screenNode } from '../../render-graph/passes/screen.ts'
import type { RenderNode } from '../../render-graph/types.ts'
import { filmExposure } from '../../shaders/film/meter/bloom.ts'
import { focusFilm } from './node.ts'

export function focusAndBloom(
  owner: RenderOwner,
  nodes: RenderNode[],
  settings: PassSettings,
  add: Parameters<typeof bloomChain>[2],
  resolved: string,
  exposure: PassSettings['exposure'] | undefined,
) {
  const focused = focusFilm(owner, settings, nodes, resolved)
  const { targets } = owner
  const measured = exposure !== undefined
  if (measured) targets.add('meter', { format: 'rgba16float', size: { width: 1, height: 1 } })
  if (exposure === 'reduction')
    nodes.push(screenNode({ name: 'exposure', source: filmExposure, output: 'meter', inputs: { image: resolved } }))
  const start = nodes.length
  const glow = bloomChain(settings, focused, add)
  if (exposure === 'bloom-histogram') {
    const first = nodes[start]!
    if (focused !== resolved) nodes[start] = { ...first, reads: [...first.reads, resolved] }
  }
  return { focused, glow, measured, start }
}
