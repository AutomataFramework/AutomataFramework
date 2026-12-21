import { targetTextures3D, type Resources3D } from '../frame-targets/resources.ts'
import { modernTiers3D } from '../tier-table/table.ts'
import type { ModernTier3D } from '../render-graph/graph.ts'
import type { ScreenPass3D, ScreenLighting3D } from '../render-graph/screen.ts'
import { fxaa3D } from '../fxaa/edges.ts'
import { wavesWGSL, waterWGSL } from '../water/surface.ts'
import { occlusion3D, reprojectWGSL } from '../ambient-occlusion/gtao.ts'
import { bloom3D } from '../bloom/chain.ts'
import { toneWGSL3D, sharpenWGSL3D } from '@automataframework/3d/scene'
import { resolveWGSL } from './resolve.ts'
export function post3D(
  device: GPUDevice,
  resources: Resources3D,
  tier: ModernTier3D,
  pass: ScreenPass3D,
  images: GPUTexture[],
  depth: GPUTexture,
  sunlight: ScreenLighting3D,
) {
  const image = images[0]!,
    velocity = images[1]!
  const caps = modernTiers3D[tier]
  if (!caps.hdr)
    return {
      visibility: undefined,
      finish() {},
      present(encoder: GPUCommandEncoder, to: GPUTexture) {
        pass(encoder, 'present', to, { image }, 'return vec4f(smoothEdge(uv),1.);', fxaa3D())
      },
    }
  const { width, height } = image
  const target = () => targetTextures3D(device, resources, width, height)('rgba16float')
  const copy = target()
  const ao =
    caps.gtao === 'off' ? undefined : occlusion3D(device, resources, pass, depth, images[2]!, caps.gtao === 'full')
  const chain = bloom3D(device, resources, pass, width, height, caps.bloom)
  let history = target(),
    resolved = target(),
    glow: GPUTexture
  const { meter, histogram } = chain
  const helpers =
    toneWGSL3D({ uniform: 'film', group: 0, binding: 9 }) +
    sharpenWGSL3D({ uniform: 'film', group: 0, binding: 9 }, 'image') +
    (histogram ? '@group(0) @binding(10) var<storage,read> bins:array<u32,65>;' : '')
  const composite = `
 let light=${meter ? 'textureLoad(meter,vec2i(0),0).x' : 'bitcast<f32>(bins[64])'};
 let radiance=sharpen(uv)+textureSampleLevel(glow,linear,uv,0.).rgb*film[14].w;
 return vec4f(tone(radiance*select(light,1.,film[4].w>0.),uv),1.);`
  return {
    visibility: ao?.previous,
    finish(encoder: GPUCommandEncoder) {
      const occlusion = ao?.(encoder)
      if (occlusion) pass(encoder, 'colour-copy', copy, { image, velocity, occlusion }, reprojectWGSL)
      else pass(encoder, 'colour-copy', copy, { image }, 'return textureLoad(image,pixel,0);')
      pass(
        encoder,
        'clear-and-water',
        image,
        { image: copy, depth },
        waterWGSL(caps.caustics),
        wavesWGSL(caps.waves),
        undefined,
        sunlight,
      )
      pass(encoder, 'temporal-aa', resolved, { image, velocity, history }, resolveWGSL)
      ;[history, resolved] = [resolved, history]
      glow = chain.run(encoder, history)
    },
    present(encoder: GPUCommandEncoder, to: GPUTexture) {
      pass(encoder, 'composite', to, { image: history, glow, ...(meter && { meter }) }, composite, helpers, histogram)
    },
  }
}
