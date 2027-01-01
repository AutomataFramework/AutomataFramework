import { Fn, ivec2, screenCoordinate, storageTexture, texture, textureLoad, vec2, vec4 } from 'three/tsl'
import type { StorageTexture, TextureNode } from 'three/webgpu'
import type { GpuTexture, RenderOwner, ShaderSource } from '@automataframework/core/render'
import type { RenderNode } from '../../render-graph/types.ts'
import { screenNode } from '../../render-graph/passes/screen.ts'
import { dispatch } from '../../shaders/sky/dispatch.ts'
import { imageAt, sizeOf } from '../../shaders/shared/screen.ts'
import type { Pair } from '../../shaders/shared/records.ts'

export const depthLevels = ['depth-half', 'depth-quarter', 'depth-eighth'] as const

// Store 1 - depth to retain precision near the far plane in half floats.
// Expand both bounds outwards by one rounding unit, including subnormals.
function bounds(source: TextureNode, pixel: Pair, first: boolean) {
  const last = sizeOf(source).sub(1)
  const start = pixel.floor().mul(2)
  function read(x: number, y: number) {
    const sample = textureLoad(source, ivec2(start.add(vec2(x, y)).min(last)))
    return first ? vec2(sample.x.oneMinus()) : sample.xy
  }
  const a = read(0, 0),
    b = read(1, 0),
    c = read(0, 1),
    d = read(1, 1)
  const far = a.x.min(b.x).min(c.x).min(d.x)
  const near = a.y.max(b.y).max(c.y).max(d.y)
  return vec4(far.mul(0.999).sub(0.00000006).max(0), near.mul(1.001).add(0.00000006), 0, 1)
}

export function depthReduction(first: boolean): ShaderSource {
  return {
    name: first ? 'depth bounds' : 'reduce depth bounds',
    features: [],
    parameters: [],
    get inputs() {
      return [{ name: 'source', type: first ? ('depth' as const) : ('texture' as const) }]
    },
    build: ({ input }) => ({ colour: Fn(() => bounds(imageAt(input, 'source'), screenCoordinate.xy, first))() }),
  }
}

export function visibilityStep(depth: GpuTexture, output: GpuTexture, first: boolean) {
  const source = texture(depth.texture)
  const target = output.texture as StorageTexture
  return dispatch(storageTexture(target), (uv) => bounds(source, uv.mul(vec2(target.width, target.height)), first))
}

// The view owns these targets like colour and depth. Each view rebuild
// releases them together, including on a change of internal resolution.
export function depthPyramid(owner: RenderOwner): RenderNode[] {
  const { targets } = owner
  const compute = owner.gpu.api === 'webgpu'
  let width = targets.width,
    height = targets.height
  const levels = depthLevels.map((name, index) => {
    width = Math.ceil(width / 2)
    height = Math.ceil(height / 2)
    targets.add(name, { format: 'rgba16float', size: { width, height }, storage: compute })
    return { name, source: depthLevels[index - 1] ?? 'depth', first: index === 0 }
  })
  if (!compute)
    return levels.map(({ name, source, first }) =>
      screenNode({ name, output: name, inputs: { source }, source: depthReduction(first) }),
    )
  const steps: ReturnType<typeof visibilityStep>[] = []
  return [
    {
      name: 'visibility',
      reads: ['depth'],
      writes: [],
      compute: 'optional',
      build(context) {
        for (const { name, source, first } of levels) {
          const step = visibilityStep(targets.get(source), targets.get(name), first)
          steps.push(step)
          context.compute(step)
        }
        return {}
      },
      destroy() {
        for (const step of steps) step.dispose()
      },
    },
  ]
}
