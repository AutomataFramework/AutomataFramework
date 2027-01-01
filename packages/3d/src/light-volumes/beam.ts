import { dot, select, smoothstep } from 'three/tsl'
import type { Scalar, Triple } from '../shaders/shared/records.ts'

const radial = (left: Triple, right: Triple) => dot(left.xz, right.xz)

// Clip the ray to both end planes, then solve the side quadratic on that finite segment.
export function segment(origin: Triple, direction: Triple, depth: Scalar, cone: boolean) {
  const slope = select(direction.y.abs().lessThan(1e-8), 1e-8, direction.y)
  const top = origin.y.negate().div(slope)
  const base = origin.y.oneMinus().div(slope)
  const start = top.min(base).clamp(0, depth)
  const span = top.max(base).clamp(0, depth).sub(start)
  const point = origin.add(direction.mul(start))
  const delta = direction.mul(span)
  const a = radial(delta, delta).sub(cone ? delta.y.mul(delta.y) : 0)
  const b = radial(point, delta).sub(cone ? point.y.mul(delta.y) : 0)
  const c = radial(point, point).sub(cone ? point.y.mul(point.y) : 1)
  const leading = select(a.abs().lessThan(1e-8), 1e-8, a)
  const discriminant = b.mul(b).sub(leading.mul(c))
  const root = discriminant.max(0).sqrt()
  const numerator = select(b.lessThan(0), root, root.negate()).sub(b)
  const first = numerator.div(leading)
  const second = c.div(select(numerator.abs().lessThan(1e-12), 1e-12, numerator))
  const low = first.min(second).saturate()
  const high = first.max(second).saturate()
  // A downward quadratic intersects both nappes. The cap interval contains only the positive one.
  const outside = leading.lessThan(0)
  const insideStart = c.lessThanEqual(0)
  const end = point.add(delta)
  const insideEnd = radial(end, end).lessThanEqual(end.y.mul(end.y))
  const enter = select(outside, select(insideStart, 0, high), low)
  const leave = select(outside, select(insideEnd, 1, low), high)
  const miss = discriminant.lessThan(0)
  const near = start.add(span.mul(select(miss, 0, enter)))
  const far = start.add(span.mul(select(miss, select(outside, 1, 0), leave))).max(near)
  return { near, far, middle: origin.add(direction.mul(near.add(far).mul(0.5))) }
}

export function beam({ middle, near, far }: ReturnType<typeof segment>, radius: Scalar) {
  const edge = smoothstep(0, 1, dot(middle.xz, middle.xz)).oneMinus()
  const end = smoothstep(0, 0.14, middle.y.min(middle.y.oneMinus()))
  return edge.mul(end).mul(far.sub(near).div(radius.mul(2)).saturate())
}
