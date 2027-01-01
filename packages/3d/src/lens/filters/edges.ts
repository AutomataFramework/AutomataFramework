import { smaa } from 'three/addons/tsl/display/SMAANode.js'
import type { RenderNode } from '../../render-graph/types.ts'

export function edgeNode(source: string): RenderNode {
  let edges: ReturnType<typeof smaa> | undefined
  return {
    name: 'edge-aa',
    reads: [source],
    writes: ['edge-aa'],
    build({ read, owner }) {
      edges = smaa(read(source))
      const { width, height } = owner.targets.get(source).description
      const resize = edges.setSize.bind(edges)
      edges.setSize = () => resize(width, height)
      return { 'edge-aa': edges }
    },
    destroy: () => edges?.dispose(),
  }
}
