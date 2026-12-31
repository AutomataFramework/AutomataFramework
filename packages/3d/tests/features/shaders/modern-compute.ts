import { lightLength, pointOffset, pointLimit } from '../../../src/shaders/physical/frame/layout.ts'
import { createRenderGraph3D } from '../../../src/render-graph/execution/graph.ts'
import { frame } from '../render-graph/frame.ts'
import { withOwner } from '../../../../core/tests/lib/shader-fixture.ts'
import { lightClusters } from '../../../src/shaders/physical/compute/clusters.ts'
import { countLight, resolveLight } from '../../../src/shaders/physical/compute/histogram.ts'
import { grey, shades } from './modern-screen.ts'

export const compute = () =>
  withOwner('webgpu', async (owner) => {
    const { renderer } = owner
    const records = new Float32Array(lightLength(pointLimit) * 4)
    records.set([0.25, -0.5, 0.75], 80)
    const grids = []
    for (const limit of [16, 64, 256]) {
      const count = Math.min(limit - 1, pointLimit)
      records[3] = count
      for (let i = 0; i < count; i++)
        records.set([(i % 17) - 8, (i % 13) - 6, (i % 11) - 5, 1.1 + (i % 4)], pointOffset(i))
      const lamps = owner.buffer('lamps', 'storage', records, 4)
      const grid = owner.buffer('grid', 'storage', new Uint32Array(4096 * Math.ceil(limit / 32)).fill(0xffffffff))
      const graph = createRenderGraph3D(owner, [
        {
          name: 'light-clusters',
          compute: 'optional',
          reads: [],
          writes: [],
          build(context) {
            context.compute(lightClusters(lamps.attribute, grid.attribute, limit))
            return {}
          },
        },
      ])
      graph.run(frame(4, 4))
      graph.destroy()
      // oxlint-disable-next-line no-await-in-loop -- read back before releasing this tier's storage
      const mask = await renderer.getArrayBufferAsync(grid.attribute)
      grids.push({ limit, words: [...new Uint32Array(mask)] })
      lamps.destroy()
      grid.destroy()
    }
    const bins = owner.buffer('bins', 'storage', new Uint32Array(65))
    const image = owner.texture('source', {
      width: 4,
      height: 4,
      format: 'rgba8unorm',
      use: ['read'],
      filter: 'linear',
    })
    image.write(Uint8Array.from(shades.flatMap(grey)))
    renderer.compute(countLight(image.texture, bins.attribute, 2, 2))
    renderer.compute(resolveLight(bins.attribute))
    const histogram = await renderer.getArrayBufferAsync(bins.attribute)
    return {
      gpu: owner.gpu.name,
      grids,
      bins: [...new Uint32Array(histogram, 0, 64)],
      exposure: new Float32Array(histogram)[64]!,
    }
  })
