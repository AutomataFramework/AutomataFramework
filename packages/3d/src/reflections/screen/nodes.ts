import type { RenderOwner } from '@automataframework/core/render'
import type { PassSettings } from '../../appearance/types.ts'
import type { RenderNode } from '../../render-graph/types.ts'
import { screenNode, type Screen } from '../../render-graph/passes/screen.ts'
import { depthLevels, depthPyramid } from '../pyramid/depth.ts'
import { reflectionBlend, screenReflections } from './trace.ts'

export function reflectionNodes(
  owner: RenderOwner,
  nodes: RenderNode[],
  { film, retro, orthographic }: { film: Float32Array; retro?: boolean; orthographic?: boolean | undefined },
  { hdr, contactShadows, capsuleShadows }: Pick<PassSettings, 'hdr' | 'contactShadows' | 'capsuleShadows'>,
) {
  const compute = owner.gpu.api === 'webgpu'
  nodes.push(...depthPyramid(owner))
  const inputs: Screen['inputs'] = { image: 'colour', normals: 'normal', film, depth: 'depth' }
  // Compute steps write storage textures directly, outside the graph's render attachments.
  for (const name of depthLevels) inputs[name] = compute ? (context) => context.read(name) : name
  const features = contactShadows || capsuleShadows ? ['CONTACT'] : []
  const trace = screenNode({
    name: 'screen-reflections',
    source: screenReflections,
    inputs,
    output: 'reflection-hits',
    choice: { features: [...features, ...(retro ? ['RETRO'] : []), ...(orthographic ? ['ORTHOGRAPHIC'] : [])] },
  })
  owner.targets.add('reflection-hits', { format: 'rgba16float', scale: 0.5 })
  owner.targets.add('reflected', { format: hdr ? 'rgba16float' : 'rgba8unorm', filter: 'linear' })
  nodes.push(
    compute ? { ...trace, after: ['visibility'] } : trace,
    screenNode({
      name: 'reflection-blend',
      source: reflectionBlend,
      output: 'reflected',
      inputs: { image: 'colour', normals: 'normal', hits: 'reflection-hits' },
      choice: { features },
    }),
  )
  return 'reflected'
}
