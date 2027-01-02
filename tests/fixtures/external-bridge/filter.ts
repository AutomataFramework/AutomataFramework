import type { ScreenFilter } from '@automataframework/core/render'
import { schemaFromJson } from '@automataframework/core'
import { screenCoordinate, screenUV, vec4 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'

export function sampleLines(): ScreenFilter {
  return {
    name: 'sample.lines',
    space: 'display',
    settings: {
      name: 'sample.lines',
      format: 1,
      path: 'filters/sample.lines',
      schema: schemaFromJson({ type: 'number', minimum: 0, maximum: 1 }),
    },
    shader: {
      name: 'sample.lines',
      features: [],
      parameters: [],
      inputs: [
        { name: 'image', type: 'texture' },
        { name: 'strength', type: 'f32' },
      ],
      build({ input, globals }) {
        const image = (input('image') as TextureNode).sample(screenUV)
        const strength = input('strength') as Node<'float'>
        const gain = globals('sampleGain') as Node<'float'>
        const line = screenCoordinate.y.floor().mod(2)
        return { colour: vec4(image.rgb.mul(line.mul(strength).mul(gain).oneMinus()), image.a) }
      },
    },
    safe: (settings, access) => Number(settings) * (access.lessMotion ? 0.5 : 1),
    uniforms: (value) => new Float32Array([Number(value)]),
  }
}
