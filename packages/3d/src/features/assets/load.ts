import type { OpenStage } from '@automataframework/core'
import { splatSurface3D } from '../splat-surface/splat.ts'
import type { GraphicsBackend3D, Geometry3D } from '../backend/backend.ts'
import type { meshSurface3D } from '../mesh-surface/mesh.ts'
import { readModel3D } from '../gltf-splats/read.ts'

export async function loadModels3D(
  backend: GraphicsBackend3D,
  surface: ReturnType<typeof meshSurface3D>,
  { manifest, read }: Pick<Parameters<OpenStage>[0], 'read' | 'manifest'>,
) {
  const models = new Map<string, Geometry3D[]>()
  let splats: ReturnType<typeof splatSurface3D> | undefined
  for (const asset of manifest.assets) {
    if (asset.kind !== 'model3D') continue
    // Finish each upload before a later failure can release the backend.
    // oxlint-disable-next-line no-await-in-loop
    const bytes = await read(asset.path)
      .then((blob) => blob.arrayBuffer())
      .catch(() => {
        throw new Error(asset.path + ' is missing. Add the file or correct its path in automata.json.')
      })
    const model = readModel3D(asset, new Uint8Array(bytes))
    if (!model.ok) {
      const { message, fix } = model.problems[0]!
      throw new Error(message + ' ' + fix)
    }
    if ('splats' in model.value) {
      splats ??= splatSurface3D(backend)
      models.set(asset.id, model.value.splats.map(splats.prepareModel))
      continue
    }
    // oxlint-disable-next-line no-await-in-loop
    models.set(asset.id, await surface.prepareModel(model.value, asset.path))
  }
  return models
}
