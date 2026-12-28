import { warmLooks } from './pipelines/warm.ts'
import { openRenderOwner, stopRenderOwner } from '@automataframework/core/render'
import type { RenderNode } from '../render-graph/types.ts'
import { graphView } from './frame/view.ts'
export async function openView(
  canvas: HTMLCanvasElement,
  nodes: readonly RenderNode[],
  now: () => number,
  filters: readonly import('@automataframework/core/render').ScreenFilter[],
  renderer: import('@automataframework/core').Renderer,
  photos: boolean,
) {
  const owner = await openRenderOwner(canvas).catch((cause: unknown) => {
    throw new Error('This game needs 3D graphics. Try another browser or turn on hardware acceleration.', { cause })
  })
  const graph = graphView(owner, nodes, now, filters, renderer, false, photos)
  return { owner, graph, warm: warmLooks, release: () => stopRenderOwner(owner) }
}
