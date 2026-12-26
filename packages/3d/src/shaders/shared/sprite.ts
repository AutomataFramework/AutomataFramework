import { packOwner, quadCoordinates, type ShaderContext } from '@automataframework/core/render'
import { Discard, Fn, attribute, varying, vec2, vec3, vec4 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'

export function spriteVertex({ input }: ShaderContext) {
  const corner = attribute<'vec3'>('position', 'vec3').xy
  const centre = attribute<'vec3'>('centre', 'vec3')
  const axes = attribute<'vec4'>('axes', 'vec4')
  const tint = varying(attribute<'vec4'>('tint', 'vec4'))
  const place = centre.add(vec3(axes.xy.mul(corner), 0))
  const uv = quadCoordinates(corner.mul(vec2(1, -1)))
  const threshold = varying(attribute<'float'>('cutout', 'float'))
  const texel = Fn(() => {
    const ink = (input('picture') as TextureNode).sample(uv).toVar()
    Discard(ink.a.lessThan(threshold))
    return vec4(ink.rgb.mul(tint.rgb), 1)
  })()
  const id = tint.w.round()
  return { place, point: varying(place), normal: vec3(0, 0, 1), texel, outputs: { owner: packOwner(id) } }
}
