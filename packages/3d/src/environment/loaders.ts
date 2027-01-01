import type { AssetServer, Loader } from '@automataframework/core'
import { DataTexture, HalfFloatType, LinearFilter, LinearSRGBColorSpace } from 'three/webgpu'
import { attachment } from '../geometry/attachment.ts'
import type { Atmosphere } from '../appearance/types.ts'

/** A linear, half-float equirectangular picture owned by the asset server. */
export type EnvironmentMap = { texture: DataTexture; width: number; height: number }

/** Adds the `.hdr` and `.exr` loaders to the asset server of a game. */
export function addEnvironmentLoaders(assets: AssetServer): void {
  for (const kind of ['hdr', 'exr']) {
    const loader: Loader<EnvironmentMap> = {
      kind,
      extensions: [kind],
      async read(bytes, { signal }) {
        signal.throwIfAborted()
        const Decoder =
          kind === 'hdr'
            ? (await import('three/addons/loaders/HDRLoader.js')).HDRLoader
            : (await import('three/addons/loaders/EXRLoader.js')).EXRLoader
        signal.throwIfAborted()
        const { data, width, height, flipY } = new Decoder()
          .setDataType(HalfFloatType)
          .parse(new Uint8Array(bytes).buffer)
        if (!width || !height || !(data instanceof Uint16Array)) throw Error('Invalid environment picture')
        const texture = new DataTexture(data, width, height)
        texture.type = HalfFloatType
        texture.colorSpace = LinearSRGBColorSpace
        texture.flipY = !!flipY
        texture.minFilter = texture.magFilter = LinearFilter
        texture.needsUpdate = true
        if (signal.aborted) texture.dispose()
        signal.throwIfAborted()
        return { texture, width, height }
      },
      release: ({ texture }) => texture.dispose(),
    }
    assets.add(loader)
  }
}

export type Settings = NonNullable<Atmosphere['environment']>
export const pictures = attachment<Settings, EnvironmentMap>()
