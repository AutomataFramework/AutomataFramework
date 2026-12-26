import { createSimulationHost } from '@automataframework/core'
import { unpackOwner, type RenderOwner } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { drawBox3D, drawSprite3D, drawFigure3D } from '../../../src/index.ts'
import { compose3D, cameraMatrices3D, registerFigure3D } from '../../../src/scene.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { draws } from '../../../src/figure-draw/submit.ts'
import { liveFigures3D } from '../../../src/figure-draw/prepare.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { scene } from '../shading/fixture.ts'
import { cloud, rig } from '../figure-live/parts.ts'
import { paint } from './pixels.ts'

async function sizes(owner: RenderOwner, look: 'vintage' | 'low' | 'high') {
  using host = createSimulationHost()
  const renderer = fixtureRenderer(host)
  const backend = batchStore3D()
  const drawing = drawing3D(renderer, backend)
  const live = liveFigures3D(host, backend, draws(host))
  await paint(drawing)
  registerFigure3D(
    host,
    'cloud',
    {
      ...cloud,
      positions: new Float32Array(3),
      colors: new Uint8Array([173, 46, 91, 255]),
      opacity: new Float32Array([1]),
      scales: new Float32Array([0.09, 0.09, 0.01]),
    },
    rig,
  )
  const { graph, view, width } = scene(owner, look, true)
  const { toPicture } = cameraMatrices3D(view.camera, { left: 0, top: 0, right: width, bottom: width })
  async function render(z: number) {
    drawing.begin()
    const at = (x: number) => ({ x, y: 0, z })
    drawBox3D(renderer, { owner: 1, position3D: at(-0.8), scale3D: { x: 0.3, y: 0.3, z: 0.1 }, color: '#ad2e5b' })
    drawFigure3D(renderer, 'cloud', { matrices: [...compose3D(at(-0.4))] }, { shading: 'lit', owner: 2 })
    for (const [index, billboard] of (['free', 'y', 'camera'] as const).entries())
      drawSprite3D(renderer, 'paint', {
        position3D: at(index * 0.4),
        pixelsPerUnit: 4,
        billboard,
        owner: 3 + index,
        shading: 'lit',
        cutout: 0.5,
      })
    owner.targets.forget()
    graph.run({ ...view, draws: drawing.list(toPicture, () => {}) })
    const ids = unpackOwner(await owner.read(owner.targets.get('owner')))
    return [1, 2, 3, 4, 5].map((id) => {
      const xs = new Set<number>(),
        ys = new Set<number>()
      for (const [index, value] of ids.entries())
        if (value === id) {
          xs.add(index % width)
          ys.add(Math.floor(index / width))
        }
      return [xs.size, ys.size]
    })
  }
  try {
    return { look, near: await render(0.5), far: await render(-12) }
  } finally {
    graph.destroy()
    live.close()
  }
}
export async function parallel(api: Api) {
  return withOwner(api, async (owner) => [
    await sizes(owner, 'vintage'),
    await sizes(owner, 'low'),
    ...(api === 'webgpu' ? [await sizes(owner, 'high')] : []),
  ])
}
