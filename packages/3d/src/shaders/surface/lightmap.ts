import type { ShaderContext } from '@automataframework/core/render'
import { float, textureBicubic, varying, vec2 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import type { Pair, Records, Triple } from '../shared/records.ts'

export function sampleLightmap(image: TextureNode, uv: Pair, features: readonly string[]): Triple {
  const sample = image.sample(uv)
  if (features.includes('BICUBIC_LIGHTMAP')) {
    const rgbm = textureBicubic(sample, float(0))
    return rgbm.rgb.mul(rgbm.a).mul(8).max(0)
  }
  const rgbm = sample.level(float(0))
  return rgbm.rgb.mul(rgbm.a).mul(8)
}

export function sceneLightmap(context: ShaderContext, read: Records, index: Parameters<Records>[0]): Triple {
  const uv = varying(vec2(read(index).w, read(index.add(1)).w))
  return sampleLightmap(context.input('bakedAtlas') as TextureNode, uv, context.choice.features)
}
