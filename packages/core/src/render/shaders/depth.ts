import { Fn, If, float, int, ivec2, screenCoordinate, textureLoad, uint, vec3, vec4 } from 'three/tsl'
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

function stripDepth(
  map: TextureNode,
  offset: Node<'vec2'>,
  axis: Node<'float'>,
  row: Node<'float'>,
  width: Node<'float'>,
) {
  const { x, y } = offset
  const horizontal = x.abs().greaterThanEqual(y.abs())
  const face = horizontal.select(x.lessThan(0).select(float(2), float(0)), y.lessThan(0).select(float(3), float(1)))
  const place = horizontal.select(y, x).div(axis)
  // Roundoff at either diagonal must stay in this face.
  const column = place.add(1).mul(0.5).mul(width).floor().clamp(0, width.sub(1))
  return textureLoad(map, ivec2(int(face.mul(width).add(column)), int(row))).r
}

/**
 * Read the distance to the nearest edge along a radial ray, in output pixels.
 * @param map - Unfiltered perspective depth strip.
 * @param offset - Sample relative to the lamp.
 * @param radius - Far plane in output pixels.
 * @param row - Light row in the strip.
 * @param width - Texels per face.
 */
export function radialBlocker(
  map: TextureNode,
  offset: Node<'vec2'>,
  radius: Node<'float'>,
  row: Node<'float'>,
  width: Node<'float'>,
): Node<'float'> {
  const axis = offset.x.abs().max(offset.y.abs()).max(0.0001).toVar()
  const depth = stripDepth(map, offset, axis, row, width).toVar()
  // Undo perspective before converting face depth to distance along the ray.
  const along = radius.div(radius.sub(depth.mul(radius.sub(1))).max(1))
  // A perpendicular tap can land beyond the disc. A clear texel never blocks it.
  const distance = offset.length()
  return depth.greaterThanEqual(1).select(radius.max(distance), along.mul(distance).div(axis))
}

/**
 * Read a four-face perspective depth strip. Returns one for light and zero for shadow.
 * @param map - Unfiltered depth target with one row per light.
 * @param offset - Output pixels from the lamp to the sample.
 * @param radius - Far plane in output pixels. The near plane is one pixel.
 * @param row - Zero-based light row.
 * @param width - Texels per face, a quarter of the strip width.
 */
export function radialVisibility(
  map: TextureNode,
  offset: Node<'vec2'>,
  radius: Node<'float'>,
  row: Node<'float'>,
  width: Node<'float'>,
): Node<'float'> {
  return Fn(() => {
    const visible = float(1).toVar()
    const { x, y } = offset
    const axis = x.abs().max(y.abs()).toVar()
    If(axis.greaterThan(1.5), () => {
      const depth = stripDepth(map, offset, axis, row, width)
      // Compare in target space to keep the half-pixel tie stable at large distances.
      const receiver = axis.sub(0.5)
      const threshold = receiver
        .sub(1)
        .mul(radius)
        .div(receiver.mul(radius.sub(1)))
      visible.assign(float(depth.add(1 / deepest).greaterThanEqual(threshold)))
    })
    return visible
  })()
}
