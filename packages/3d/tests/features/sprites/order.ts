import { createSimulationHost } from '@automataframework/core'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { drawScene3D, drawSprite3D } from '../../../src/index.ts'
import { compose3D, resolveScene3D, scene3D } from '../../../src/scene.ts'
import { vintageBox3D, vintageDefaults3D } from '../../../src/vintage.ts'
import { vintageNodes } from '../../../src/vintage/look/nodes.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { createRenderGraph3D } from '../../../src/render-graph/graph.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { frame } from '../render-graph/frame.ts'
import { paint } from './pixels.ts'

export function glassPane(api: Api) {
  return withOwner(api, async (owner) => {
    using host = createSimulationHost()
    const renderer = fixtureRenderer(host)
    const drawing = drawing3D(renderer, batchStore3D())
    await paint(drawing)
    const size = 96
    owner.targets.resize(size, size)
    owner.renderer.setSize(size, size, false)
    const pane = vintageBox3D('glass', { x: 0, y: 0, z: 0.5 }, { x: 1, y: 1, z: 0.01 }, 7)
    const nodes = vintageNodes(owner, { ...vintageDefaults3D, bloom: false }, { meshes: [pane] })
    const graph = createRenderGraph3D(owner, nodes)
    const view = frame(size, size)
    const projection = compose3D({ x: 0, y: 0, z: 0.5 }, undefined, { x: 1, y: 1, z: -0.1 })
    const hall = resolveScene3D(
      scene3D({ kind: 'scene3D', format: 2, id: 'hall', sortingLayers: ['rear', 'front'], objects: [] }),
    )
    // Both cards are physically behind the pane. Only the sort key brings the green card forward.
    async function pixel(rear: string, sortingLayer: string, order: number) {
      drawing.begin()
      drawScene3D(renderer, hall)
      const card = { position3D: { x: 0, y: 0, z: 0.2 }, pixelsPerUnit: 1, cutout: 0 }
      drawSprite3D(renderer, 'atlas', { ...card, frame: 1, sortingLayer, order, alpha: 0.5 })
      drawSprite3D(renderer, rear, { ...card, frame: 0, sortingLayer: 'rear', order: -1 })
      owner.targets.forget()
      graph.run({ ...view, draws: drawing.list(projection, () => {}) })
      const colour = await owner.read(owner.targets.get('colour'))
      const centre = 4 * ((size * size + size) / 2)
      return Array.from(colour.slice(centre, centre + 3))
    }
    // The separate paint image contains exactly the red texel from atlas frame zero.
    const reference = await pixel('paint', 'rear', 1)
    const behind = await pixel('paint', 'rear', 0)
    const byOrder = await pixel('atlas', 'rear', 1)
    const byLayer = await pixel('atlas', 'front', -1)
    graph.destroy()
    return { reference, behind, byOrder, byLayer }
  })
}
