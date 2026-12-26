import { schemaFromJson } from '@automataframework/core'
import type { ScreenFilter, ShaderSource } from '@automataframework/core/render'
import type { RenderNode3D } from '@automataframework/3d'
import { screenUV, vec4 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import { showStars } from 'external-extension'

const sky: RenderNode3D = {
  name: 'score.sky',
  reads: [],
  after: ['present'],
  writes: ['screen'],
  build: () => ({ screen: vec4(0, 0, 0.5, 1) }),
}
const stars: ShaderSource = {
  name: 'score.stars',
  features: [],
  parameters: [],
  inputs: [
    { name: 'image', type: 'texture' },
    { name: 'brightness', type: 'f32' },
  ],
  build({ input }) {
    const image = (input('image') as TextureNode).sample(screenUV)
    const light = input('brightness') as Node<'float'>
    const star = screenUV.mul(4).fract().sub(0.5).length().lessThan(0.18)
    return { colour: star.select(image.add(vec4(light, light, 0, 0)), image) }
  },
}
const filter: ScreenFilter = {
  name: 'stars',
  space: 'scene',
  settings: { name: 'stars', format: 1, path: 'filters/stars', schema: schemaFromJson({ type: 'object' }) },
  shader: stars,
  safe: (_, access) => access.flags?.[showStars.id] ?? false,
  uniforms: (enabled) => new Float32Array([enabled ? 1 : 0]),
}

export const scoreSky = { shaders: [stars], nodes: [sky], filters: [filter] }
