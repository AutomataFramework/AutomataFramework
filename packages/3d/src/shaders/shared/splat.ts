import { Fn, If, cross, dot, element, float, length, mat3, sqrt, vec2, vec3 } from 'three/tsl'
import { WebGLCoordinateSystem, type Node, type NodeBuilder } from 'three/webgpu'

type Vector3 = Node<'vec3'>
type Vector4 = Node<'vec4'>
/** Where an opaque splat falls to half its strength, sqrt(2 ln 2), in standard deviations. Its quad ends there. */
export const splatExtent = 1.18
/** How far off the picture the middle of a splat may be, in half pictures. */
const reach = 1.35

/** Whether the middle of a splat is in front of the camera and near the picture. */
export const splatInView = (centre: Vector4) =>
  Fn((builder: NodeBuilder) => {
    const near = builder.renderer.coordinateSystem === WebGLCoordinateSystem ? centre.w.negate() : float(0)
    const across = centre.x.abs().max(centre.y.abs())
    return centre.w
      .greaterThan(0.12)
      .and(centre.z.greaterThanEqual(near))
      .and(across.lessThanEqual(centre.w.mul(reach)))
  })()

/** How an axis of a splat moves on the screen, as the slope of the perspective divide at its middle. */
export const splatSlope = Fn(([axis, centre]: [Vector4, Vector4]) =>
  axis.xy.sub(centre.xy.div(centre.w).clamp(-reach, reach).mul(axis.w)),
)

/**
 * The ellipse that three slopes give, as the Cholesky factor of their covariance: `x` and `y` are where the first unit
 * of a circle goes, and `z` how far the second one goes down. It is never thinner than a pixel nor wider than a cap.
 */
const ellipse = (addPixel: boolean) =>
  Fn(
    ([slopeA, slopeB, slopeC, depth, pixelSize]: [
      Node<'vec2'>,
      Node<'vec2'>,
      Node<'vec2'>,
      Node<'float'>,
      Node<'vec2'>,
    ]) => {
      const across = vec3(slopeA.x, slopeB.x, slopeC.x)
      const down = vec3(slopeA.y, slopeB.y, slopeC.y)
      const cap = depth.mul(addPixel ? 0.35 : 0.35 / splatExtent).toVar()
      const pixel = pixelSize.mul(depth).min(vec2(cap)).toVar()
      const xx = dot(across, across).toVar()
      const yy = dot(down, down).toVar()
      const xy = dot(across, down).toVar()
      const largest = xx
        .add(yy)
        .add(length(vec2(xx.sub(yy), xy.mul(2))))
        .mul(0.5)
      const room = cap.mul(cap).sub(pixel.x.mul(pixel.x).max(pixel.y.mul(pixel.y)))
      const gain = room.div(largest.max(1e-20)).clamp(0, 1).toVar()
      const scaled = vec2(xx, yy).mul(gain)
      const variance = (addPixel ? scaled.add(pixel.mul(pixel)) : scaled.max(pixel.mul(pixel))).toVar()
      const first = sqrt(variance.x).toVar()
      const shear = xy.mul(gain).div(first.max(1e-8)).toVar()
      return vec3(first, shear, sqrt(variance.y.sub(shear.mul(shear)).max(0)))
    },
  )

export const splatEllipse = ellipse(false)
// Vintage adds the footprint to the variance, and its quad ends at one radius.
export const filteredEllipse = ellipse(true)

/** One axis of the three. The types of the library know no column of a matrix. */
export const splatAxis = (axes: Node<'mat3'>, index: number) => element(axes as never, index) as unknown as Vector3

/** Puts the shortest axis first after a skin bent them. The three columns are the axes, in an order that keeps their turn. */
export const shortestFirst = Fn(([axes]: [Node<'mat3'>]) => {
  const [first, second, third] = [splatAxis(axes, 0).toVar(), splatAxis(axes, 1).toVar(), splatAxis(axes, 2).toVar()]
  const [a, b, c] = [dot(first, first).toVar(), dot(second, second).toVar(), dot(third, third).toVar()]
  const sorted = mat3(first, second, third).toVar()
  If(b.lessThan(a).and(b.lessThanEqual(c)), () => {
    sorted.assign(mat3(second, third, first))
  }).ElseIf(c.lessThan(a), () => {
    sorted.assign(mat3(third, first, second))
  })
  return sorted
})

/** The side of a splat that faces the camera: its shortest axis, or the normal of the other two when it is flat. */
export const splatNormal = (
  axes: readonly [Vector3, Vector3, Vector3],
  slopes: readonly [Node<'vec2'>, Node<'vec2'>],
  normals: Node<'mat3'>,
) =>
  Fn(() => {
    const [first, second, third] = axes
    const [left, right] = slopes
    const flat = dot(first, first).equal(0)
    const normal = normals.mul(flat.select(cross(second, third), first)).toVar()
    If(dot(normal, normal).greaterThan(0), () => {
      normal.assign(normal.normalize())
    })
    const away = left.x.mul(right.y).lessThan(left.y.mul(right.x))
    return away.select(normal.negate(), normal)
  })()

/** Whether a splat is at least half solid at a place of its quad. It is drawn solid there, and not at all elsewhere. */
export const splatCovers = Fn(([opacity, place]: [Node<'float'>, Node<'vec2'>]) =>
  opacity.mul(dot(place, place).mul(-0.5).exp()).greaterThanEqual(0.5),
)
