import { edgeInputs, outline } from '../screen/outline.ts'
import { Fn, If, Loop, int, ivec2, ivec3, screenCoordinate, textureLoad, vec3, vec4 } from 'three/tsl'
import type { Node, TextureNode, UniformArrayNode } from 'three/webgpu'
import { type ShaderSource } from '@automataframework/core/render'

type Integers = Node<'ivec3'>
/** The palette colour that is nearest to a shade by the eye, with red weighed by how red both are. */
const nearest = (shade: Integers, palette: (index: Node<'int'>) => Integers) =>
  Fn(() => {
    const best = int(1000000).toVar()
    const winner = int(0).toVar()
    Loop({ start: int(0), end: int(56), type: 'int', condition: '<' }, ({ i }: { i: Node<'int'> }) => {
      const colour = palette(i).toVar()
      const apart = shade.sub(colour).toVar()
      const red = shade.x.add(colour.x).shiftRight(1).toVar()
      const square = apart.mul(apart).toVar()
      const score = red
        .add(512)
        .mul(square.x)
        .shiftRight(8)
        .add(square.y.mul(4))
        .add(int(767).sub(red).mul(square.z).shiftRight(8))
        .toVar()
      If(score.lessThan(best), () => {
        best.assign(score)
        winner.assign(i)
      })
    })
    return winner
  })()

/** Five steps of light and 56 palette colours. */
export const automataLook: ShaderSource = {
  name: 'automata look',
  features: ['EDGES', 'SEAMS'],
  parameters: [],
  inputs: [
    { name: 'colour', type: 'texture' },
    { name: 'depth', type: 'depth', feature: 'EDGES' },
    ...edgeInputs,
    { name: 'values', type: 'f32', length: 61 },
  ],
  build({ input, choice }) {
    const values = input('values') as unknown as UniformArrayNode<'float'>
    const value = (index: Node<'int'> | number) => values.element(index as number) as unknown as Node<'float'>
    const palette = (index: Node<'int'>) => {
      const packed = int(value(index.add(5))).toVar()
      const channel = (shift: number) => packed.shiftRight(shift).bitAnd(255)
      return ivec3(channel(16), channel(8), channel(0))
    }
    return {
      colour: Fn(() => {
        const texel = textureLoad(input('colour') as TextureNode, ivec2(screenCoordinate.xy))
          .mul(255)
          .round()
          .toVar()
        const step = int(texel.a).mul(5).shiftRight(8)
        const shade = ivec3(texel.rgb)
          .mul(int(value(step)))
          .add(127)
          .div(ivec3(255))
          .toVar()
        const colour = vec3(palette(nearest(shade, palette))).div(255)
        return vec4(
          choice.features.includes('EDGES') ? outline(input, colour, choice.features.includes('SEAMS')) : colour,
          1,
        )
      })(),
    }
  },
}
