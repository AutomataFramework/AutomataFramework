import { vec4 } from 'three/tsl'
import { fsr1 } from 'three/addons/tsl/display/FSR1Node.js'
import type { TextureNode } from 'three/webgpu'
import type { RenderOwner } from '@automataframework/core/render'
import type { RenderNode } from '../../render-graph/types.ts'
import { floatTargets } from '../../appearance/later/passes.ts'
import { reconstruct } from './temporal.ts'

export function upscaleNode(
  owner: RenderOwner,
  mode: 'spatial' | 'temporal',
  source: string,
  size: { width: number; height: number },
  velocity: boolean,
  frame?: () => number,
): RenderNode {
  const name = 'upscale-' + mode
  const history = mode === 'temporal'
  owner.targets.add(name, { format: 'rgba8unorm', size, history, ...(frame && { frame }), filter: 'linear' })
  const canvas = owner.renderer.domElement
  // FSR1 owns two half-float targets sized to the drawing buffer, even for a smaller monitor.
  if (history || !floatTargets(owner.gpu) || size.width !== canvas.width || size.height !== canvas.height)
    return reconstruct(name, source, history, velocity)
  let spatial: ReturnType<typeof fsr1> | undefined
  return {
    name,
    reads: [source],
    writes: [name],
    build({ read }) {
      spatial = fsr1(read(source) as TextureNode)
      return { [name]: vec4(spatial.rgb, 1) }
    },
    destroy: () => spatial?.dispose(),
  }
}
