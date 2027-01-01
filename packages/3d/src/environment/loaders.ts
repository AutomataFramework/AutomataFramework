import type { AssetServer, Loader } from '@automataframework/core'
import type { DataTexture } from 'three/webgpu'
import { attachment } from '../geometry/attachment.ts'
import type { Atmosphere } from '../appearance/types.ts'
import { copyEnvironment } from '../appearance/weather.ts'

/** A linear, half-float equirectangular picture owned by the asset server. */
export type EnvironmentMap = { texture: DataTexture; width: number; height: number }

/** Adds the `.hdr` and `.exr` loaders to the asset server of a game.
 * @param assets - Server that owns and releases decoded maps.
 */
export function addEnvironmentLoaders(assets: AssetServer): void {
  for (const kind of ['hdr', 'exr'])
    assets.add({
      kind,
      extensions: [kind],
      async read(bytes, { signal }) {
        signal.throwIfAborted()
        const backend = await import('./gpu.ts')
        const Decoder =
          kind === 'hdr'
            ? (await import('three/addons/loaders/HDRLoader.js')).HDRLoader
            : (await import('three/addons/loaders/EXRLoader.js')).EXRLoader
        signal.throwIfAborted()
        const { data, width, height, flipY } = new Decoder()
          .setDataType(backend.HalfFloatType)
          .parse(new Uint8Array(bytes).buffer)
        if (!width || !height || !(data instanceof Uint16Array)) throw Error('Invalid environment picture')
        const texture = new backend.DataTexture(data, width, height)
        texture.type = backend.HalfFloatType
        texture.flipY = !!flipY
        texture.minFilter = texture.magFilter = backend.LinearFilter
        texture.needsUpdate = true
        if (signal.aborted) texture.dispose()
        signal.throwIfAborted()
        const map = { texture, width, height }
        backends.set(map, backend)
        return map
      },
      release: ({ texture }) => texture.dispose(),
    } satisfies Loader<EnvironmentMap>)
}

export type Settings = NonNullable<Atmosphere['environment']>
const loaded = attachment<Settings, EnvironmentMap>()
export const pictures = {
  get: loaded.get,
  set(settings: Settings, map: EnvironmentMap) {
    loaded.set(settings, map)
    copyEnvironment.set(settings, (destination) => pictures.set(destination, map))
  },
}
export const backends = attachment<EnvironmentMap, typeof import('./gpu.ts')>()
