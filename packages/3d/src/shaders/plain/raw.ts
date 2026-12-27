import { Discard, ivec2, screenUV, textureLoad, textureSize, vec2, vec4 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import type { ShaderContext, ShaderInput } from '@automataframework/core/render'
import { clipDepth } from '../shared/fade.ts'

export const rawInputs: readonly ShaderInput[] = [
  { name: 'worldDepth', type: 'depth', feature: 'RAW' },
  { name: 'opacity', type: 'f32', feature: 'RAW' },
] as const

export function displayColour(input: ShaderContext['input'], clip: Node<'vec4'>, colour: Node<'vec4'>) {
  const depth = input('worldDepth') as TextureNode
  const pixel = ivec2(screenUV.mul(vec2(textureSize(depth))))
  Discard(textureLoad(depth, pixel).r.lessThan(clipDepth(clip)))
  const alpha = colour.a.mul(input('opacity') as Node<'float'>)
  return vec4(colour.rgb.mul(alpha), alpha)
}
