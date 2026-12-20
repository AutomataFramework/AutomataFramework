import { type Model3D, vertices3D } from '../gltf-meshes/model.ts'
import { partOf, type OpenStage } from '@automataframework/core'
import { splatSurface3D } from '../splat-surface/splat.ts'
import type { GraphicsBackend3D, Geometry3D } from '../backend/backend.ts'
import type { meshSurface3D } from '../mesh-surface/mesh.ts'
import { readModel3D } from '../gltf-splats/read.ts'

type SurfaceName = 'mesh' | 'splat'
export type PreparedModel3D = { preferred: SurfaceName; mesh?: Geometry3D[]; splat?: Geometry3D[] }
const key = Symbol()
function store() {
  return partOf(key, (): { add?: (id: string, model: Model3D) => void } => ({}))
}
export function modelStore3D(backend: GraphicsBackend3D) {
  const models = new Map<string, PreparedModel3D>()
  let white: ReturnType<GraphicsBackend3D['createTexture']> | undefined
  store().add = (id, model) => {
    if (model.meshes.some((mesh) => mesh.material.texture)) throw new Error('List textured models in automata.json.')
    const texture = (white ??= backend.createTexture({
      width: 1,
      height: 1,
      bytes: new Uint8Array([255, 255, 255, 255]),
    }))
    const mesh = model.meshes.map((part) => backend.createGeometry({ vertices: vertices3D(part), texture }))
    models.set(id, { preferred: 'mesh', mesh })
  }
  return models
}
export function addModel3D(id: string, model: Model3D) {
  const { add } = store()
  if (!add) throw new Error('Open the 3D stage before adding a model.')
  add(id, model)
}
export async function loadModels3D(
  backend: GraphicsBackend3D,
  surface: ReturnType<typeof meshSurface3D>,
  {
    manifest,
    read,
    figureModels,
  }: Pick<Parameters<OpenStage>[0], 'read' | 'manifest'> & { figureModels?: Set<string> },
) {
  const models = new Map<string, PreparedModel3D>()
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
    const data = new Uint8Array(bytes)
    const preferred = asset.surface ?? (asset.role === 'figure' ? 'splat' : 'mesh')
    const prepared: PreparedModel3D = { preferred }
    let model = readModel3D(asset, data)
    if (!model.ok && figureModels?.has(asset.id) && model.problems[0]?.message === asset.path + ' has no splats in it.')
      model = readModel3D({ ...asset, surface: 'mesh' }, data)
    if (!model.ok) {
      const { message, fix } = model.problems[0]!
      throw new Error(message + ' ' + fix)
    }
    const primary = model.value
    async function upload(value: typeof primary) {
      if ('splats' in value) {
        splats ??= splatSurface3D(backend)
        prepared.splat = value.splats.map(splats.prepareModel)
      } else prepared.mesh = await surface.prepareModel(value, asset.path)
    }
    // oxlint-disable-next-line no-await-in-loop
    await upload(primary)
    // Scene overrides can select the other primitive family at draw time.
    const other = preferred === 'mesh' ? 'splat' : 'mesh'
    const available = primary.source.meshes.some((mesh) =>
      mesh.primitives.some((primitive) =>
        other === 'mesh' ? primitive.mode === 4 : primitive.mode === 0 && primitive.extensions?.KHR_gaussian_splatting,
      ),
    )
    if (available) {
      const alternate = readModel3D({ ...asset, surface: other }, data)
      // oxlint-disable-next-line no-await-in-loop
      if (alternate.ok) await upload(alternate.value)
    }
    models.set(asset.id, prepared)
  }
  return models
}
