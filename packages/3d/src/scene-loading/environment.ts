import { createAssetServer, type Renderer } from '@automataframework/core'
import { addEnvironmentLoaders, pictures, type EnvironmentMap } from '../environment/loaders.ts'
import type { Atmosphere } from '../appearance/types.ts'

export async function loadEnvironments(
  stage: { release(): void },
  atmospheres: Map<string, Atmosphere>,
  manifest: Pick<NonNullable<Renderer['manifest']>, 'assets' | 'content'>,
  read: NonNullable<Renderer['read']>,
) {
  const maps = [...atmospheres.values()].flatMap(({ environment }) => environment ?? [])
  if (!maps.length) return
  const assets = createAssetServer({
    manifest,
    read: async (path) => new Uint8Array(await (await read(path)).arrayBuffer()),
  })
  addEnvironmentLoaders(assets)
  try {
    await Promise.all(
      maps.map(async (settings) => {
        const handle = assets.load<EnvironmentMap>(settings.map)
        if (!/\.(hdr|exr)$/i.test(manifest.assets.find(({ id }) => id === handle.id)?.path ?? handle.id))
          throw Error('Expected an .hdr or .exr environment: ' + handle.id)
        pictures.set(settings, await assets.ready(handle))
      }),
    )
  } catch (error) {
    assets.destroy()
    stage.release()
    throw error
  }
  const release = stage.release
  stage.release = () => {
    assets.destroy()
    release()
  }
}
