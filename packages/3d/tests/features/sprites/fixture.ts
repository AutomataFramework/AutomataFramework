import { createSimulationHost } from '@automataframework/core'
import { unpackOwner } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { drawBox, drawSprite3D } from '../../../src/index.ts'
import { compose } from '../../../src/scene.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { scene } from '../shading/fixture.ts'
import { manifest } from '../../lib/blockout/game.ts'
import brick from '../../../presets/materials/brick.json' with { type: 'json' }

export async function walls(api: Api) {
  return withOwner(api, async (owner) => {
    using host = createSimulationHost()
    const renderer = fixtureRenderer(host)
    const drawing = drawing3D(renderer, batchStore3D())
    const canvas = new OffscreenCanvas(1, 1)
    const brush = canvas.getContext('2d')!
    brush.fillStyle = '#ffffff'
    brush.fillRect(0, 0, 1, 1)
    await drawing.load({
      manifest: {
        ...manifest,
        assets: [
          { id: 'paint', kind: 'image', path: 'paint.png' },
          { id: 'pin', kind: 'image', path: 'pin.svg' },
        ],
        content: [{ kind: 'material3D', id: 'brick', path: 'brick.json' }],
      },
      read: async (path) => {
        if (path === 'pin.svg') return new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"/>'])
        return path.endsWith('.png') ? canvas.convertToBlob() : new Blob([JSON.stringify({ ...brick, maps: {} })])
      },
    })
    async function compare(look: 'vintage' | 'low') {
      const { graph, view, width } = scene(owner, look)
      const projection = compose({ x: 0, y: 0, z: 0.5 }, undefined, { x: 1, y: 1, z: -0.1 })
      async function render(sprite: boolean) {
        drawing.begin()
        if (sprite)
          drawSprite3D(renderer, 'paint', {
            material: 'brick',
            position3D: { x: 0, y: 0, z: 0 },
            pixelsPerUnit: 1,
            owner: 15,
          })
        else
          drawBox(renderer, {
            material: 'brick',
            position3D: { x: 0, y: 0, z: -0.05 },
            scale3D: { x: 1, y: 1, z: 0.1 },
            owner: 7,
          })
        const draws = drawing.list(projection, () => {})
        owner.targets.forget()
        graph.run({ ...view, draws })
        const pixels = await owner.read(owner.targets.get('screen'))
        const ids = unpackOwner(await owner.read(owner.targets.get('owner')))
        const samples = [36, 48, 60].flatMap((y) =>
          [36, 48, 60].flatMap((x) => Array.from(pixels.slice((y * 96 + x) * 4, (y * 96 + x) * 4 + 3))),
        )
        return { samples, id: ids[(width / 2) * width + width / 2] }
      }
      const wall = await render(false)
      const sprite = await render(true)
      graph.destroy()
      return { look, wall, sprite }
    }
    return { api: owner.gpu.api, rows: [await compare('vintage'), await compare('low')] }
  })
}
export { pixels } from './pixels.ts'
export { corners } from './corners.ts'
export { glassPane } from './order.ts'
