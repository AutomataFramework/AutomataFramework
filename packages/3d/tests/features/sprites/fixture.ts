import { createSimulationHost } from '@automataframework/core'
import { unpackOwner } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { drawBox3D } from '../../../src/index.ts'
import { compose3D } from '../../../src/scene.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { spriteBatch } from '../../../src/sprites/batch.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { scene } from '../shading/fixture.ts'
import { manifest } from '../../lib/blockout/game.ts'
import brick from '../../../presets/materials/brick.json' with { type: 'json' }

export async function walls(api: Api) {
  return withOwner(api, async (owner) => {
    using host = createSimulationHost()
    const renderer = fixtureRenderer(host)
    const drawing = drawing3D(renderer, batchStore3D())
    await drawing.load({
      manifest: { ...manifest, content: [{ kind: 'material3D', id: 'brick', path: 'brick.json' }] },
      read: async () => new Blob([JSON.stringify(brick)]),
    })
    async function compare(look: 'vintage' | 'low') {
      const { graph, view, width } = scene(owner, look)
      const projection = compose3D({ x: 0, y: 0, z: 0.5 }, undefined, { x: 1, y: 1, z: -0.1 })
      async function render(sprite: boolean) {
        drawing.begin()
        drawBox3D(renderer, {
          material: 'brick',
          position3D: { x: 0, y: 0, z: -0.05 },
          scale3D: { x: 1, y: 1, z: 0.1 },
          owner: 7,
        })
        const draws = drawing.list(projection, () => {})
        if (sprite) {
          const wall = { ...draws.solid.draws[0]! }
          draws.solid.draws[0] = wall
          wall.picture = { width: 1, height: 1, bytes: new Uint8Array([255, 255, 255, 255]) }
          spriteBatch.set(wall, [
            { position3D: { x: 0, y: 0, z: 0 }, width: 1, height: 1, owner: 15, tint: wall.uniforms.subarray(32, 35) },
          ])
        }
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
