import {
  attribute,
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
import { unitNormal } from '../shared/light.ts'
import { splatSettings } from '../shared/slots.ts'
import { filteredRadius } from './footprint.ts'
import { splatClamp, splatExtent, splatFootprintCap, splatNearCull, splatReach } from './constants.ts'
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

function shortestNormal([first, second, third]: readonly [Triple, Triple, Triple]) {
  return dot(first, first).equal(0).select(cross(second, third), first)
}

export function restNormal(axes = splatAxes()) {
  return unitNormal(shortestNormal([splatAxis(axes, 0), splatAxis(axes, 1), splatAxis(axes, 2)]))
}

/** The side of a splat that faces the camera: its shortest axis, or the normal of the other two when it is flat. */
export const splatNormal = (
  axes: readonly [Triple, Triple, Triple],
  slopes: readonly [Node<'vec2'>, Node<'vec2'>],
  normals: Node<'mat3'>,
  movedNormal?: Triple,
) =>
  Fn(() => {
    const [left, right] = slopes
    const normal = (movedNormal ?? normals.mul(shortestNormal(axes))).toVar()
    const axis = unitNormal(normal).toVar()
    const orientation = left.x.mul(right.y).sub(left.y.mul(right.x)).toVar()
    return orientation.lessThan(0).select(axis.negate(), axis)
  })()

export const splatAxes = () =>
  mat3(attribute<'vec3'>('axisA', 'vec3'), attribute<'vec3'>('axisB', 'vec3'), attribute<'vec3'>('axisC', 'vec3'))

/** Reject the centre before dividing by depth. Only the slopes use the clamped coordinates. */
export function splatVertex(
  centre: Row,
  transform: Node<'mat4'>,
  normals: Node<'mat3'>,
  source: Rows | { axes: Node<'mat3'>; settings: Row },
  features: readonly string[],
  point?: ReturnType<typeof import('../shared/splat-rows.ts').indexedSplat>,
  movedNormal?: Triple,
) {
  const disk = features.includes('DISK_FOOTPRINT')
  const depthOnly = features.includes('DEPTH_ONLY')
  const orthographic = features.includes('ORTHOGRAPHIC')
  const { axes, settings } =
    typeof source === 'function' ? { axes: point?.axes ?? splatAxes(), settings: splatSettings(source) } : source
  const local = varying(attribute<'vec3'>('position', 'vec3').xy)
  const axis = varyingProperty('vec3', 'axis')
  const filter = varyingProperty('vec2', 'splatFilter')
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
    filter.assign(vec2(0))
    If(visible, () => {
      const first = splatSlope(a, middle).toVar(),
        second = splatSlope(b, middle).toVar(),
        third = splatSlope(c, middle).toVar()
      if (disk) {
        const pixels = settings.yz.mul(middle.w)
        const extent = (slope: Pair) => length(slope.div(pixels))
        const radius = extent(first).max(extent(second)).max(extent(third)).mul(settings.x.abs()).max(1)
        const offset = pixels.mul(radius.min(middle.w.mul(splatFootprintCap).div(pixels.x.max(pixels.y)))).mul(local)
        result.assign(middle.add(vec4(offset, 0, 0)))
        axis.assign(splatNormal(directions, [second, third], normals, movedNormal))
        filter.assign(vec2(fade, 1))
        return
      }
      const radius = typeof source === 'function' ? filteredRadius(second, third, settings).toVar() : settings.x
      const scale = (slope: Pair) => slope.mul(radius)
      const ellipse = splatEllipse(scale(first), scale(second), scale(third), middle.w, settings.yz).toVar()
      const offset = vec2(ellipse.x.mul(local.x), ellipse.y.mul(local.x).add(ellipse.z.mul(local.y)))
      result.assign(middle.add(vec4(offset, 0, 0)))
      axis.assign(splatNormal(directions, [second, third], normals, movedNormal))
      filter.assign(vec2(fade, ellipse.w))
    })
    return result
  })()
  return { local, axis, filter, position, disk }
}
