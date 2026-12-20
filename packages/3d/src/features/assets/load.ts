import type { OpenStage } from '@automataframework/core'
import type { Geometry3D } from '../backend/backend.ts'
import type { meshSurface3D } from '../mesh-surface/mesh.ts'
import { readModel3D } from '../gltf-meshes/model.ts'

export async function loadModels3D(
  surface: ReturnType<typeof meshSurface3D>,
  { manifest, read }: Parameters<OpenStage>[0],
) {
  const models = new Map<string, Geometry3D[]>()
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
    // oxlint-disable-next-line no-await-in-loop
    models.set(asset.id, await surface.prepareModel(model.value, asset.path))
  }
  return models
}
