import { Fn, float, ivec2, screenCoordinate, textureLoad, uint, vec3, vec4 } from 'three/tsl'
import type { Node, TextureNode } from 'three/webgpu'
import type { ShaderSource } from '../contract/types.ts'

const deepest = 0xffffff

/** Packs a depth from 0 to 1 into the first three channels, the low byte in red. */
const packDepth = Fn(([depth]: [Node<'float'>]) => {
  const whole = uint(depth.mul(deepest).round()).toVar()
  const byte = (shift: number) => float(whole.shiftRight(uint(shift)).bitAnd(uint(255)))
  return vec4(vec3(byte(0), byte(8), byte(16)).div(255), 1)
})
/**
 * The depths in the bytes that `packDepth` wrote.
 * @param bytes - Packed depth pixels.
 */
export const unpackDepth = (bytes: Uint8Array) =>
  Float32Array.from(
    { length: bytes.length / 4 },
    (_, index) => (bytes[index * 4]! + 256 * bytes[index * 4 + 1]! + 65536 * bytes[index * 4 + 2]!) / deepest,
  )
/** The depth in a texel that `packDepth` wrote. */
export const unpackDepthNode = (texel: Node<'vec4'>) =>
  texel.rgb
    .mul(255)
    .round()
    .dot(vec3(1, 256, 65536))
    .div(float(deepest))

/** Turns a depth picture into bytes, because WebGL2 reads no depth back. */
export const depthReader: ShaderSource = {
  name: 'depth reader',
  features: [],
  parameters: [],
  inputs: [{ name: 'picture', type: 'depth' }],
  build: ({ input }) => ({
    colour: packDepth(textureLoad(input('picture') as TextureNode, ivec2(screenCoordinate.xy)).r),
  }),
}
