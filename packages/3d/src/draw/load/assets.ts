import type { OpenStage, Renderer, Shading } from '@automataframework/core'
import type { BatchStore3D, Geometry, TextureSource } from '../../geometry/batches.ts'
import { loadFinishes, type Finish } from '../../surfaces/finishes.ts'
import { meshSurface3D } from '../../surfaces/mesh.ts'
import { loadModels3D, modelStore3D, type PreparedModel3D } from './load.ts'
import { shapes } from './shapes.ts'

export function drawAssets3D(renderer: Renderer, backend: BatchStore3D) {
  const surface = meshSurface3D(backend)
  const geometry = new Map<keyof typeof shapes, Geometry>()
  const models = modelStore3D(renderer, backend)
  const finishes = new Map<string, Finish>()
  const images = new Map<string, TextureSource>()
  return {
    surface,
    finishes,
    images,
    async load(
      drawing: { shading: Set<Shading> },
      options: Pick<Parameters<OpenStage>[0], 'read' | 'manifest'>,
      definitions?: Parameters<typeof loadFinishes>[2],
    ) {
      await loadFinishes(options, finishes, definitions, images)
      for (const finish of finishes.values()) if (finish.shading) drawing.shading.add(finish.shading)
      for (const [id, model] of await loadModels3D(backend, surface, options)) models.set(id, model)
    },
    primitive(shape: keyof typeof shapes) {
      let prepared = geometry.get(shape)
      if (!prepared) {
        prepared = surface.prepare(shapes[shape]())
        geometry.set(shape, prepared)
      }
      return prepared
    },
    parts(shape: { asset: string; surface?: PreparedModel3D['preferred'] | undefined }) {
      const model = models.get(shape.asset)
      if (!model) throw new Error('List ' + shape.asset + ' as a model3D asset in automata.json.')
      const requested = shape.surface ?? model.preferred
      const parts = model[requested]
      if (!parts)
        throw new Error(
          shape.asset +
            (requested === 'splat' ? ' has no splats in it.' : ' has no triangle mesh.') +
            ' Set the surface to "' +
            model.preferred +
            '".',
        )
      return parts
    },
  }
}
