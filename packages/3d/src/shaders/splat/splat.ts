import {
  attribute,
  instanceIndex,
  varying,
  varyingProperty,
  vec4,
  Fn,
  If,
  cross,
  dot,
  element,
  float,
  length,
  mat3,
  sqrt,
  vec2,
  vec3,
} from 'three/tsl'
import { WebGLCoordinateSystem, type Node, type NodeBuilder } from 'three/webgpu'
import type { Pair, Row, Rows, Scalar, Triple } from '../shared/records.ts'
import { figureRows } from '../shared/layout.ts'
import { splatSettings } from '../shared/slots.ts'
import { filteredRadius, keepSplat } from './footprint.ts'
import {
  splatClamp,
  splatExtent,
  splatFootprintCap,
  splatNearCull,
  splatReach,
  splatSolidOpacity,
} from './constants.ts'
export const splatDepthRadius = (a: Row, b: Row, c: Row) => length(vec3(a.w, b.w, c.w)).mul(splatExtent)
export const splatNearFade = (centre: Row, depthRadius: Scalar, near: Scalar, orthographic: boolean) =>
  orthographic ? float(1) : centre.w.sub(near.max(splatNearCull)).div(depthRadius.max(1e-6)).clamp()

export const splatInView = (centre: Row, fade: Scalar) =>
  Fn((builder: NodeBuilder) => {
    const nearZ = builder.renderer.coordinateSystem === WebGLCoordinateSystem ? centre.w.negate() : float(0)
    return fade
      .greaterThan(0)
      .and(centre.z.greaterThanEqual(nearZ))
      .and(centre.x.abs().max(centre.y.abs()).lessThanEqual(centre.w.mul(splatReach)))
  })()

export const splatSlope = Fn(([axis, centre]: [Row, Row]) =>
  axis.xy.sub(centre.xy.div(centre.w).clamp(-splatClamp, splatClamp).mul(axis.w)),
)

/** The Cholesky factor maps a unit circle to the filtered ellipse. The fourth channel keeps its integrated opacity. */
export const splatEllipse = Fn(([slopeA, slopeB, slopeC, depth, pixelSize]: [Pair, Pair, Pair, Scalar, Pair]) => {
  const across = vec3(slopeA.x, slopeB.x, slopeC.x)
  const down = vec3(slopeA.y, slopeB.y, slopeC.y)
  const cap = depth.mul(splatFootprintCap).toVar()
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
  const scaled = vec2(xx, yy).mul(gain).toVar()
  const variance = scaled.add(pixel.mul(pixel)).toVar()
  const crossTerm = xy.mul(gain).toVar()
  const square = crossTerm.mul(crossTerm)
  const area = scaled.x.mul(scaled.y).sub(square)
  const widened = variance.x.mul(variance.y).sub(square)
  const k = sqrt(area.div(widened.max(1e-30)).clamp())
  const first = sqrt(variance.x).toVar()
  const shear = crossTerm.div(first.max(1e-8)).toVar()
  return vec4(first, shear, sqrt(variance.y.sub(shear.mul(shear)).max(0)), k)
})

/** One axis of the three. The types of the library know no column of a matrix. */
export const splatAxis = (axes: Node<'mat3'>, index: number) => element(axes as never, index) as unknown as Triple

/** The side of a splat that faces the camera: its shortest axis, or the normal of the other two when it is flat. */
export const splatNormal = (
  axes: readonly [Triple, Triple, Triple],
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

export const splatAxes = () =>
  mat3(attribute<'vec3'>('axisA', 'vec3'), attribute<'vec3'>('axisB', 'vec3'), attribute<'vec3'>('axisC', 'vec3'))

/** Reject the centre before dividing by depth. Only the slopes use the clamped coordinates. */
export function splatVertex(
  centre: Row,
  transform: Node<'mat4'>,
  normals: Node<'mat3'>,
  source: Rows | { axes: Node<'mat3'>; settings: Row },
  orthographic: boolean,
  depthOnly = false,
) {
  const ratio = typeof source === 'function' ? source(figureRows.surface.index).w : undefined
  const { axes, settings } =
    typeof source === 'function' ? { axes: splatAxes(), settings: splatSettings(source) } : source
  const local = varying(attribute<'vec3'>('position', 'vec3').xy)
  const axis = varyingProperty('vec3', 'axis')
  const filter = varyingProperty('vec3', 'splatFilter')
  const project = (direction: Triple) => transform.mul(vec4(direction, 0)).toVar()
  const position = Fn(() => {
    const middle = centre.toVar()
    const directions = [splatAxis(axes, 0), splatAxis(axes, 1), splatAxis(axes, 2)] as const
    const a = project(directions[0]),
      b = project(directions[1]),
      c = project(directions[2])
    // Shadow passes reuse the camera draw buffer, but the light has its own projection.
    const near = depthOnly ? float(0) : settings.w
    const fade = splatNearFade(middle, splatDepthRadius(a, b, c), near, orthographic).toVar()
    const visible = splatInView(middle, fade)
    const result = vec4(2, 2, 2, 1).toVar()
    axis.assign(vec3(0))
    filter.assign(vec3(0))
    If(ratio ? visible.and(keepSplat(instanceIndex, ratio)) : visible, () => {
      const first = splatSlope(a, middle).toVar(),
        second = splatSlope(b, middle).toVar(),
        third = splatSlope(c, middle).toVar()
      const radius = ratio ? filteredRadius(second, third, settings).toVar() : settings.x
      const scale = (slope: Pair) => slope.mul(radius)
      const ellipse = splatEllipse(scale(first), scale(second), scale(third), middle.w, settings.yz).toVar()
      const offset = vec2(ellipse.x.mul(local.x), ellipse.y.mul(local.x).add(ellipse.z.mul(local.y)))
      result.assign(middle.add(vec4(offset, 0, 0)))
      axis.assign(splatNormal(directions, [second, third], normals))
      // Classify before interpolation, which can move 0.9 to either side of the threshold.
      const solid = attribute<'vec4'>('tint', 'vec4').a.greaterThanEqual(splatSolidOpacity)
      filter.assign(vec3(fade, ellipse.w, solid.select(1, 0)))
    })
    return result
  })()
  return { local, axis, filter, position }
}
