import type { RenderOwner } from '@automataframework/core/render'
import type { BatchStore3D } from '../../geometry/batches.ts'
import type { LoweredPass } from '../../look/adapter.ts'
import { noLateDraw } from '../../render-graph/late.ts'
import type { RenderNode } from '../../render-graph/types.ts'
import type { graphView } from '../frame/view.ts'
import type { selectLook3D } from '../pipeline-select/select.ts'

export function stageInspection(
  owner: RenderOwner,
  graph: ReturnType<typeof graphView>,
  backend: BatchStore3D,
  pipelines: ReturnType<typeof selectLook3D>,
) {
  const rendererName = () => owner.gpu.api
  const reductions: (() => readonly LoweredPass[])[] = []
  const lowered = () => [
    ...reductions.flatMap((read) => read()),
    ...pipelines.lowered().filter(({ pass }) => !graph.lowered().some((entry) => entry.pass === pass)),
    ...graph.lowered(),
    ...(pipelines.state()?.lampFrame?.lowered ?? []),
    ...graph
      .trace()
      .flatMap(({ node, reason }) =>
        reason && reason !== noLateDraw && !graph.head.some((pass) => pass.name === node)
          ? [{ pass: node, from: true, to: false, reason }]
          : [],
      ),
  ]
  return {
    lowered,
    rendererName,
    pipelines: owner.programs.seen,
    rendererName3D: rendererName,
    gpuBytes3D: () => graph.controls.bytes() + backend.bytes(),
    readTargets: graph.read,
    trace3D: graph.trace,
    readScreen3D: graph.readScreen,
    readTargets3D: graph.read,
    addFigureNode(node: RenderNode, read: () => readonly LoweredPass[]) {
      graph.head.push(node)
      reductions.push(read)
      return { owner, quality: pipelines.quality, wind: pipelines.wind }
    },
  }
}
