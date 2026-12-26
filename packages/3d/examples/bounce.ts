// A game can supply its own scene filter. Borrow light from bright neighbours in the native grid.
import { screenUV, vec2, vec4 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import type { ScreenFilter } from '@automataframework/core/render'
import { z } from 'zod'

const schema = z.strictObject({ gain: z.number().min(0).max(1) })
export const bounce: ScreenFilter = {
  name: 'bounce',
  space: 'scene',
  settings: { name: 'bounce', format: 1, path: 'filters/bounce', schema },
  uniforms: (value) => new Float32Array([schema.parse(value).gain]),
  shader: {
    name: 'Harbour light bounce',
    features: [],
    parameters: [],
    inputs: [
      { name: 'image', type: 'texture' },
      { name: 'imageSize', type: 'vec2' },
      { name: 'gain', type: 'f32' },
    ],
    build({ input }) {
      const image = input('image') as TextureNode
      const size = input('imageSize') as Node<'vec2'>
      const gain = input('gain') as Node<'float'>
      const pixel = image.sample(screenUV)
      function light(x: number, y: number) {
        const neighbour = image.sample(screenUV.add(vec2(x, y).div(size))).rgb
        return neighbour.mul(neighbour.r.sub(0.58).max(0))
      }
      const reflected = light(-3, -2).add(light(3, -2)).add(light(-7, -6)).add(light(7, -6))
      return { colour: vec4(pixel.rgb.add(reflected.mul(gain).mul(pixel.rgb.oneMinus())), pixel.a) }
    },
  },
}
