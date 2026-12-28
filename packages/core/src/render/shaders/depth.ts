import { Fn, If, Loop, float, int, ivec2, vec2, screenCoordinate, textureLoad, uint, vec3, vec4 } from 'three/tsl'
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

type Scalar = Node<'float'>
type Point = Node<'vec2'>

function penumbra(
  offset: Point,
  distance: Scalar,
  diameter: Scalar,
  filter: Point,
  positiveCount: boolean,
  blocker: (sample: Point) => Scalar,
) {
  return Fn(() => {
    const { x: count, y: maximum } = filter
    const side = vec2(offset.y.negate(), offset.x).div(distance.max(0.0001)).toVar()
    function sample(width: Scalar, visit: (edge: Scalar, blocked: Node<'bool'>) => void) {
      Loop(int(count), ({ i }) => {
        const share = float(i).sub(count.sub(1).mul(0.5)).div(count.sub(1).max(1))
        const at = offset.add(side.mul(share.mul(width))).toVar()
        const edge = blocker(at).toVar()
        visit(edge, edge.lessThan(at.length().sub(0.5)))
      })
    }
    const sum = float(0).toVar(),
      hits = float(0).toVar()
    sample(diameter.min(maximum), (edge, blocked) => {
      If(blocked, () => {
        sum.addAssign(edge)
        hits.addAssign(1)
      })
    })
    const mean = sum.div(hits.max(1)).toVar()
    const visible = float(1).toVar()
    If(hits.greaterThan(0).and(mean.lessThan(distance.sub(0.5))), () => {
      const depth = mean.max(1)
      const width = diameter.mul(distance.sub(depth)).div(depth).clamp(1, maximum).toVar()
      const shade = float(0).toVar()
      sample(width, (_, blocked) => shade.addAssign(float(blocked)))
      visible.assign(shade.div(positiveCount ? count : count.max(1)).oneMinus())
    })
    return visible
  })()
}

/**
 * Sample a lamp's radial strip on its own plane, in output pixels. An absent row passes all light.
 * @param sample - Pixel offset, light bounds, plane match and optional soft-edge settings.
 */
export function radialShadow(sample: {
  strip: TextureNode
  offset: Point
  distance: Scalar
  radius: Scalar
  row: Scalar
  width: Scalar
  same: Node<'bool'>
  pixelArt: boolean | Node<'bool'>
  filter?: Point
  softness?: Scalar
  bands?: Scalar
}) {
  return sampleStrip(sample, false)
}

/**
 * Sample the standalone SOFT variant, whose uniforms require a positive sample count.
 * @param sample - Stage lamp and filter selected by the standalone lighting pass.
 */
export function sampledRadialShadow(sample: Parameters<typeof radialShadow>[0]) {
  return sampleStrip(sample, true)
}

function sampleStrip(sample: Parameters<typeof radialShadow>[0], positiveCount: boolean) {
  const { strip, offset, distance, radius, row, width, same, pixelArt, filter, softness, bands } = sample
  const read = (at: Point) => radialVisibility(strip, at, radius, row, width)
  const visibility = float(1).toVar()
  const single = () => {
    visibility.assign(read(offset))
  }
  const pair = () => {
    const side = vec2(offset.y.negate(), offset.x).div(distance.max(0.0001)).mul(0.5)
    visibility.assign(
      read(offset.sub(side))
        .add(read(offset.add(side)))
        .mul(0.5),
    )
  }
  const crisp = () => {
    if (typeof pixelArt === 'boolean') (pixelArt ? single : pair)()
    else If(pixelArt, single).Else(pair)
  }
  If(same.and(row.greaterThanEqual(0)).and(distance.greaterThanEqual(0.5)), () => {
    if (!filter || !softness) crisp()
    else {
      const diameter = softness.mul(2).toVar()
      If(diameter.greaterThan(0), () => {
        const light = penumbra(offset, distance, diameter, filter, positiveCount, (at) =>
          radialBlocker(strip, at, radius, row, width),
        )
        visibility.assign(
          pixelArt === true && bands
            ? bands.greaterThan(0).select(light.mul(bands).ceil().div(bands.max(1)), light)
            : light,
        )
      }).Else(crisp)
    }
  })
  return visibility
}
