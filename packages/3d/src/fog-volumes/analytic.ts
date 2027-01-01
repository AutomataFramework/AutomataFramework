import { Loop, array, element, dot, float, mix, vec3, vec4 } from 'three/tsl'
import { blendFog, opticalDepth, volumeMask, volumeAt, type analytic } from '../shaders/fog/sample.ts'
import type { Row, Scalar, Triple } from '../shaders/shared/records.ts'
import type { LocalFog } from './node.ts'

const safe = (v: Scalar) => v.abs().lessThan(1e-9).select(v.lessThan(0).select(-1e-9, 1e-9), v)

// Intersect unit slabs first. For cones the Y slab also clips the second nappe and the base.
function chord(origin: Triple, ray: Triple, shape: Row, depth: Scalar) {
  const cone = shape.x.equal(2)
  const box = shape.x.equal(0)
  const direction = vec3(safe(ray.x), safe(ray.y), safe(ray.z))
  const low = vec3(-1).sub(origin).div(direction)
  const high = vec3(1, cone.select(0, 1), 1).sub(origin).div(direction)
  const near = low.min(high),
    far = low.max(high)
  const start = near.x.max(near.y).max(near.z).max(0)
  const end = far.x.min(far.y).min(far.z).min(depth)
  // Solve a*t*t + 2*b*t + c = 0. For a < 0 the interior lies beyond the two roots.
  const metric = vec3(1, cone.select(-1, 1), 1)
  const a = dot(ray.mul(metric), ray)
  const b = dot(origin.mul(metric), ray)
  const c = dot(origin.mul(metric), origin).sub(cone.select(0, 1))
  const discriminant = b.pow2().sub(a.mul(c))
  const root = discriminant.max(0).sqrt()
  const first = b.negate().sub(root).div(safe(a))
  const last = b.negate().add(root).div(safe(a))
  const linear = a.abs().lessThan(1e-9)
  const crossing = c.negate().div(safe(b.mul(2)))
  const lower = linear.select(b.lessThan(0).select(crossing, start), first)
  const upper = linear.select(b.greaterThan(0).select(crossing, end), last)
  const axial = a.lessThan(-1e-9)
  const enter = box.or(axial.and(ray.y.greaterThan(0))).select(start, start.max(lower))
  const exit = box.or(axial.and(ray.y.lessThan(0))).select(end, end.min(upper))
  const hit = exit.greaterThan(enter).and(box.or(axial).or(discriminant.greaterThanEqual(0)))
  const mask = volumeMask(origin.add(ray.mul(enter.add(exit).mul(0.5))), shape)
  return hit.select(vec4(enter, exit, mask, 0), vec4(0))
}

export function volumeRay({ count, read }: LocalFog): typeof analytic {
  return (film, height, eye, point, depth) => {
    const ray = point.sub(eye).div(depth.max(1e-8))
    const storage = array('vec4', 4)
    const spans = storage.toVar() as unknown as typeof storage
    Loop(count, ({ i }) => {
      const { transform, shape } = volumeAt(read, i)
      element(spans, i).assign(chord(transform(eye, 1), transform(ray, 0), shape, depth))
    })
    // Split at every entry and exit so replacement only erases overlapping optical depth.
    const start = float(0).toVar()
    const result = vec4(0, 0, 0, 1).toVar()
    Loop(count.mul(2).add(1), () => {
      const end = depth.toVar()
      Loop(count, ({ i }) => {
        const span = element(spans, i)
        end.assign(span.x.greaterThan(start).select(end.min(span.x), end))
        end.assign(span.y.greaterThan(start).select(end.min(span.y), end))
      })
      const length = end.sub(start)
      const amount = opticalDepth(film, height, eye.add(ray.mul(start)), eye.add(ray.mul(end)), length)
      const medium = vec4(film.fogColour, amount.div(length.max(1e-8))).toVar()
      Loop(count, ({ i }) => {
        const span = element(spans, i)
        const mask = span.x.lessThanEqual(start).and(span.y.greaterThan(start)).select(span.z, 0)
        const { material, shape } = volumeAt(read, i)
        medium.assign(blendFog(medium, film.fogColour, material, shape, mask))
      })
      const transmission = length.mul(medium.w).negate().exp()
      result.rgb.addAssign(mix(medium.rgb, vec3(0), transmission).mul(result.w))
      result.w.mulAssign(transmission)
      start.assign(end)
    })
    return result
  }
}
