import {
  Fn,
  If,
  Loop,
  float,
  int,
  ivec2,
  ivec3,
  screenCoordinate,
  textureLoad,
  textureSize,
  vec2,
  vec3,
  vec4,
} from 'three/tsl'
import type { Node, TextureNode, UniformArrayNode } from 'three/webgpu'
import { unpackOwnerNode, type ShaderSource } from '@automataframework/core/render'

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

/**
 * The Automata look: five steps of light, 56 colours and an ink line where a nearer thing ends. `values` is the steps
 * (5), the share and the length by which a depth has to jump (2), the colour of the ink (1) and the palette (56).
 */
export const automataLook: ShaderSource = {
  name: 'automata look',
  features: [],
  parameters: [],
  inputs: [
    { name: 'colour', type: 'texture' },
    { name: 'depth', type: 'depth' },
    { name: 'owner', type: 'texture' },
    { name: 'near', type: 'f32' },
    { name: 'far', type: 'f32' },
    { name: 'values', type: 'f32', length: 64 },
  ],
  build({ input }) {
    const values = input('values') as unknown as UniformArrayNode<'float'>
    const value = (index: Node<'int'> | number) => values.element(index as number) as unknown as Node<'float'>
    const palette = (index: Node<'int'>) => {
      const packed = int(value(index.add(8))).toVar()
      const channel = (shift: number) => packed.shiftRight(shift).bitAnd(255)
      return ivec3(channel(16), channel(8), channel(0))
    }
    const [near, far] = [input('near') as Node<'float'>, input('far') as Node<'float'>]
    const read = (name: string, at: Node<'ivec2'>) => textureLoad(input(name) as TextureNode, at)
    const range = (at: Node<'ivec2'>) => near.mul(far).div(far.sub(read('depth', at).r.mul(far.sub(near))))
    const jumps = (back: Node<'float'>, front: Node<'float'>) =>
      back.sub(front).greaterThan(value(5).mul(front).add(value(6)))
    return {
      colour: Fn(() => {
        const at = ivec2(screenCoordinate.xy).toVar()
        const last = vec2(textureSize(input('depth') as TextureNode, int(0)))
          .sub(1)
          .toVar()
        const here = range(at).toVar()
        const own = unpackOwnerNode(read('owner', at)).toVar()
        const ink = (x: number, y: number) => {
          const beside = ivec2(screenCoordinate.xy.floor().add(vec2(x, y)).max(vec2(0)).min(last)).toVar()
          const there = range(beside).toVar()
          const other = unpackOwnerNode(read('owner', beside)).toVar()
          return jumps(here, there).or(
            jumps(there, here)
              .not()
              .and(other.notEqual(float(0)))
              .and(own.greaterThan(other)),
          )
        }
        const index = int(value(7)).toVar()
        If(ink(1, 0).or(ink(-1, 0)).or(ink(0, 1)).or(ink(0, -1)).not(), () => {
          const texel = read('colour', at).mul(255).round().toVar()
          const step = int(texel.a).mul(5).shiftRight(8)
          const shade = ivec3(texel.rgb)
            .mul(int(value(step)))
            .add(127)
            .div(ivec3(255))
            .toVar()
          index.assign(nearest(shade, palette))
        })
        return vec4(vec3(palette(index)).div(255), 1)
      })(),
    }
  },
}
