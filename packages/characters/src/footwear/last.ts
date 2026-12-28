import {
  scale3D,
  add3D,
  angleOf,
  clamp,
  cosine,
  cross,
  dot,
  normalize3D,
  sine,
  subtract3D,
  type Vector3D,
} from '@automataframework/core'
import { landmarks3D, point3D, type BodyMesh } from '../garment-cut/garment-fit.ts'
import { mix3D, smooth } from '../cloth/tube.ts'
import type { Mannequin3D } from '../garment-form/mannequin.ts'

/** Top of the sole. The upper stands on it. */
export const soleTop = 0.021
const up = { x: 0, y: 1, z: 0 }
// Shares of the panel where the shaft ends and where the sole of the instep begins. Halfway lies the edge of the heel.
const shaft3D = 3 / 13,
  instep = 7 / 13

export type Last3D = ReturnType<typeof last3D>
/**
 * Shape a closed boot around a bare foot. The last joins a rounded toe box and heel to a shaft with a soft instep, then
 * grows until every foot vertex sits inside it.
 */
export function last3D(
  body: BodyMesh,
  figure: Mannequin3D,
  side: 1 | -1,
  ease: number,
  rise: number,
  shaftEase = ease,
  clearance?: (point: Vector3D, ray: Vector3D) => number,
) {
  const joint = landmarks3D(body)
  const bone = (name: string) => joint(name + (side > 0 ? '_l' : '_r'))
  const ankle = bone('foot'),
    ball = bone('ball')
  const forward = normalize3D({ x: ball.x - ankle.x, y: 0, z: ball.z - ankle.z })
  const across = cross(up, forward)
  const top = ankle.y + rise
  const local = (point: Vector3D) => {
    const offset = subtract3D(point, ankle)
    return { a: dot(offset, forward), b: dot(offset, across), y: point.y }
  }
  const world = (a: number, b: number, y: number) => ({
    ...add3D(ankle, add3D(scale3D(forward, a), scale3D(across, b))),
    y,
  })
  const foot: ReturnType<typeof local>[] = []
  for (let i = 0; i < body.positions.length; i += 3) {
    const point = point3D(body.positions, i)
    if (point.y < top && (point.x - joint('pelvis').x) * side > 0) foot.push(local(point))
  }
  const supports = figure.supports.filter(
    ({ joints: [name] }) => /^(foot|ball)_/.test(name) && name.endsWith(side > 0 ? '_l' : '_r'),
  )
  const low = foot.filter(({ y }) => y < ankle.y * 0.62)
  const heel = Math.min(...low.map(({ a }) => a)) - 0.008,
    toe = Math.max(...low.map(({ a }) => a)) + 0.014
  const length = toe - heel
  // Half widths and centre line of the footprint at five stations from heel to toe.
  const stations = [0.12, 0.35, 0.55, 0.74, 0.9].map((share) => {
    const near = low.filter(({ a }) => Math.abs(a - heel - share * length) < 0.1 * length).map(({ b }) => b)
    const least = Math.min(...near),
      most = Math.max(...near)
    return { share, middle: (least + most) / 2, half: (most - least) / 2 + 0.004 }
  })
  function print(a: number) {
    const share = clamp((a - heel) / length)
    let i = 1
    while (i < stations.length - 1 && stations[i]!.share < share) i++
    const behind = stations[i - 1]!,
      ahead = stations[i]!
    const t = smooth((share - behind.share) / (ahead.share - behind.share))
    return {
      middle: behind.middle + (ahead.middle - behind.middle) * t,
      half: behind.half + (ahead.half - behind.half) * t,
    }
  }
  // Height of the upper above the ground: a low toe box that climbs the instep to the shaft.
  const crown = (a: number) => {
    const share = clamp((a - heel) / length)
    const box = 0.066 - 0.012 * smooth((share - 0.75) / 0.25)
    return box + (ankle.y * 1.02 - box) * (1 - smooth((share - 0.2) / 0.5))
  }
  const shaft = figure.leg(side)
  const shin = (y: number, offset = true) => {
    const knee = bone('calf')
    const center = mix3D(ankle, knee, clamp((y - ankle.y) / (knee.y - ankle.y)))
    return local({ ...center, y, z: center.z - (offset ? 0.012 * smooth((y - ankle.y) / 0.03) : 0) })
  }
  function raw({ a, b, y }: ReturnType<typeof local>, offsetShin = true) {
    const { middle, half } = print(a)
    const share = (a - heel) / length
    // Halfway between an ellipsoid and a box, so the toe and heel come round without a point.
    const squares = [
      (b - middle) / half,
      (y - 0.008) / crown(a),
      Math.max(0, (0.2 - share) / 0.2, (share - 0.72) / 0.28),
    ].map((value) => value * value)
    const round = Math.sqrt(squares.reduce((sum, value) => sum + value, 0)),
      square = Math.sqrt(Math.sqrt(squares.reduce((sum, value) => sum + value * value, 0)))
    const vamp = ((round + square) / 2 - 1) * Math.min(half, 0.04)
    const center = shin(y, offsetShin)
    const offset = { x: a - center.a, y: b - center.b }
    const flat = Math.sqrt(offset.x * offset.x + offset.y * offset.y)
    const direction = subtract3D(world(a, b, 0), world(center.a, center.b, 0))
    const { turn } = figure.heading(add3D(figure.axis, direction))
    const column = flat - shaft.radius(Math.max(y, ankle.y * 0.9), turn) - 0.14 * Math.max(0, ankle.y - y)
    const leg = Math.max(column, (0.03 - y) * 1)
    // A smooth union keeps the instep free of a crease.
    const blend = 0.03
    const h = clamp(0.5 + (0.5 * (leg - vamp)) / blend)
    return leg * (1 - h) + vamp * h - blend * h * (1 - h)
  }
  // Fit the foot before offsetting the shaft. An off-axis shin must not enlarge the sole.
  const grow = foot.filter(({ y }) => y > soleTop - 0.004).reduce((most, point) => Math.max(most, raw(point, false)), 0)
  const field = (point: ReturnType<typeof local>) =>
    raw(point) -
    Math.min(grow, 0.012) -
    ease -
    (shaftEase - ease) * smooth((point.y - ankle.y) / Math.max(0.0001, top - ankle.y))
  const reach = (center: Vector3D, ray: Vector3D) =>
    supports.reduce((distance, support) => Math.max(distance, support.cast(center, ray)), 0)
  function cast(center: Vector3D, ray: Vector3D) {
    let near = 0,
      far = 0.26
    for (let i = 0; i < 20; i++) {
      const distance = (near + far) / 2
      if (field(local(add3D(center, scale3D(ray, distance)))) < 0) near = distance
      else far = distance
    }
    let point = add3D(center, scale3D(ray, near + clamp(reach(center, ray) + ease - near, 0, 0.002)))
    if (clearance && point.y > soleTop)
      point = add3D(point, scale3D(ray, clearance(point, ray) * smooth((point.y - soleTop) / 0.025)))
    // Stand the upper on the sole instead of the ground.
    const base = soleTop - 0.005
    return point.y < base && ray.y < 0 ? add3D(center, scale3D(ray, (base - center.y) / ray.y)) : point
  }
  // Rows fan around a hinge in front of the ankle, so they bend from the shaft to the toe without crossing.
  const bendAt = Math.max(1.2 * ankle.y, 0.06)
  let front = shin(bendAt).a
  while (front < toe && field({ a: front, b: shin(bendAt).b, y: bendAt }) < 0) front += 0.004
  const hinge = front + 0.03
  const tread = 0.036
  // A row at the back edge of the sole keeps the heel square, however few rows there are.
  const back = local(cast(world(front, shin(bendAt).b, soleTop + 0.003), scale3D(forward, -1))).a
  const corner = angleOf(bendAt - soleTop + 0.005, hinge - back)
  const fan = (share: number) => (share < 0.5 ? 2 * share * corner : corner + (2 * share - 1) * (Math.PI / 2 - corner))
  /** Walk from the top of the shaft around the heel to the tip of the toe. Turn 0 faces the laces. */
  function place(v: number, turn: number) {
    const angle = 2 * Math.PI * turn
    const quarter = fan(clamp((v - shaft3D) / (instep - shaft3D)))
    const facing = add3D(scale3D(forward, cosine(quarter)), scale3D(up, sine(quarter)))
    const travel = clamp((v - instep) / (1 - instep))
    const cap = clamp((v - 0.8) / 0.2)
    const level = v < shaft3D ? top + ((bendAt - top) * v) / shaft3D : bendAt
    const spine = shin(level)
    const toeStart = toe - 0.045
    const bend = quarter / (Math.PI / 2)
    const deep = (hinge - spine.a) * (1 - bend) + (bendAt - tread) * bend
    const middle = spine.b + (print(toeStart).middle - spine.b) * smooth(travel)
    const pivot = world(hinge + (toeStart - hinge) * travel, middle, level)
    const center = add3D(subtract3D(pivot, scale3D(facing, deep)), { x: 0, y: -0.016 * smooth(cap), z: 0 })
    const radial = add3D(scale3D(facing, cosine(angle)), scale3D(across, sine(angle)))
    return cast(center, normalize3D(add3D(scale3D(radial, 1 - cap), scale3D(forward, cap))))
  }
  function outline(count: number) {
    // Measure where the upper meets the sole, so the welt follows it closely.
    const center = world((heel + toe) / 2, stations[2]!.middle, soleTop + 0.003)
    return Array.from({ length: count }, (_, i) => {
      const angle = (2 * Math.PI * i) / (count - 1)
      const ray = add3D(scale3D(forward, cosine(angle)), scale3D(across, sine(angle)))
      const point = cast(center, ray)
      return { point, ray, share: (local(point).a - heel) / length }
    })
  }
  return {
    place,
    reach,
    outline,
    local,
    ankle,
    ball: local(ball).a,
    forward,
    center: world((heel + toe) / 2, stations[2]!.middle, 0),
  }
}

/** Move calf weight onto the foot below the instep, so the heel turns with the foot and stays planted. */
export function bindShoe(shin: number, y: number, ankle: number) {
  const transfer = shin * (1 - smooth(clamp((2 * y) / ankle - 1)))
  return { shin: shin - transfer, foot: 1 - shin + transfer }
}
