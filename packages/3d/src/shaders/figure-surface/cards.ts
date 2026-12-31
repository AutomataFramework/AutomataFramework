import { abs, attribute, Discard, dot, Fn, normalize, smoothstep, varying } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import { unitNormal } from '../shared/light.ts'
import type { Triple } from '../shared/records.ts'

export function glancingFade(normal: Triple, toCamera: Triple) {
  return varying(smoothstep(0.08, 0.3, abs(dot(unitNormal(normal), normalize(toCamera)))))
}

// A solid card needs the same coverage in the colour, owner and shadow passes.
export function cutoutCard(source: ShaderSource): ShaderSource {
  return {
    ...source,
    get inputs() {
      return source.inputs
    },
    name: source.name + ' cutout card',
    build(context) {
      const result = source.build(context)
      const uv = varying(attribute<'vec2'>('coordinates', 'vec2'))
      return {
        ...result,
        colour: Fn(() => {
          Discard((context.input('picture') as TextureNode).sample(uv).a.lessThan(0.5))
          return result.colour as Node<'vec4'>
        })(),
      }
    },
  }
}
