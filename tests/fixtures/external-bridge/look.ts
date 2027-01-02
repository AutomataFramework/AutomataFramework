import type { LookDefinition, RenderNode } from '@automataframework/3d'
import { createLook, extendLook, vintage, type LookOptions } from '@automataframework/3d/look'
import { screenUV, vec4 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'

export function sampleLook(options: LookOptions = {}): LookDefinition {
  const base = createLook(vintage, options)
  return extendLook(base, {
    name: 'sample',
    start: { ...base.start, id: 'sample', gridLines: 0, filters: [] },
    fit(gpu, _, result) {
      if (gpu.api !== 'webgl2') return result
      const from = result.passes.lineScale
      const to = from / 2
      return {
        passes: { ...result.passes, lineScale: to },
        lowered: [...result.lowered, { pass: 'lineScale', from, to, reason: 'sample.edge' }],
      }
    },
    nodes(nodes) {
      const edge: RenderNode = {
        name: 'sample.edge',
        reads: ['colour', 'owner'],
        writes: ['screen'],
        after: nodes.filter((node) => node.writes.includes('screen')).map((node) => node.name),
        build({ read }) {
          const image = (read('colour') as TextureNode).sample(screenUV)
          const labels = (read('owner') as TextureNode).sample(screenUV)
          const rim = screenUV.x.sub(0.5).abs().greaterThan(0.38)
          const background = labels.r.equal(0).and(labels.g.equal(0))
          return { screen: rim.and(background).select(vec4(1, 0, 1, 1), image) }
        },
      }
      return [...nodes, edge]
    },
  })
}
