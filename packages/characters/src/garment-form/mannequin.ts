import { bodySupports } from '../garment-support/support.ts'
import {
  scale3D,
  add3D,
  angleOf,
  cross,
  normalize3D,
  subtract3D,
  length3D,
  clamp,
  type Vector3D,
} from '@automataframework/core'
import { landmarks3D, type BodyMesh } from '../garment-cut/garment-fit.ts'
import { smooth, mix3D, trianglesOf, tube3D, type Frame3D } from '../cloth/tube.ts'

const arms = /^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)_/
const step = 0.008
const upright = (center: Vector3D): Frame3D => ({
  center,
  right: { x: 1, y: 0, z: 0 },
  front: { x: 0, y: 0, z: 1 },
  at: center.y,
})
const levels = (from: number, to: number) =>
  Array.from(
    { length: Math.ceil((to - from) / step) + 1 },
    (_, i) => from + ((to - from) * i) / Math.ceil((to - from) / step),
  )

const pair = <Value>(make: (side: 1 | -1) => Value) => {
  const made = new Map<number, Value>()
  return (side: number) => {
    const key = side > 0 ? 1 : -1
    if (!made.has(key)) made.set(key, make(key))
    return made.get(key)!
  }
}

export type Mannequin3D = ReturnType<typeof mannequin3D>
/** Smooth convex tubes for the trunk and limbs that tailored cloth hangs from. */
export function mannequin3D(body: BodyMesh, hang?: number, supports = bodySupports(body)) {
  const torsoSupports = supports.filter(({ joints: [name] }) => /^(pelvis|spine)/.test(name))
  const limb = (side: number, pattern: RegExp) =>
    supports.filter(({ joints: [name] }) => name.endsWith(side > 0 ? '_l' : '_r') && pattern.test(name))
  const joint = landmarks3D(body)
  const middle = joint('pelvis').x
  const shoulder = joint('upperarm_l')
  // The fork sits where the body last crosses its own middle.
  let crotch = Infinity
  for (let i = 0; i < body.indices.length; i += 3) {
    const corners = body.indices.slice(i, i + 3).map((index) => ({
      x: body.positions[index * 3]! - middle,
      y: body.positions[index * 3 + 1]!,
    }))
    const crosses = corners.some(({ x }) => x < 0) && corners.some(({ x }) => x > 0)
    if (crosses) crotch = Math.min(crotch, ...corners.map(({ y }) => y))
  }
  const chest = shoulder.y - 0.075,
    neck = joint('neck_01').y
  const reach = shoulder.x - middle + 0.012
  const trunk = tube3D(
    levels(crotch - 0.16, joint('neck_02').y - 0.005).map((y) => upright({ x: middle, y, z: -0.01 })),
    trianglesOf(
      body,
      /^(head|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)/,
      (share, { y }) => share < 0.5 || (y > shoulder.y - 0.045 && y < shoulder.y + 0.05),
    ),
    {
      ...(hang !== undefined && { hang: () => hang, rise: 1.6 * hang }),
      supports: torsoSupports,
      room: (ray) => smooth((Math.abs(ray.z) - 0.5) * 2),
      ceiling: chest,
      bound: ({ x, y }, world) => ({ x: world.y > shoulder.y - 0.06 ? clamp(x, -reach, reach) : x, y }),
    },
  )
  const heart = { x: middle, y: chest, z: -0.01 }
  function torso(level: number, turn: number, ease = 0) {
    if (level <= chest) return trunk.place(level, turn, ease)
    // Fan out over the shoulders so the rows stay even up to the neckline.
    const edge = trunk.skin(neckline(turn), turn)
    const side = normalize3D({ ...subtract3D(edge, heart), y: 0 })
    const ray = normalize3D(mix3D(side, normalize3D(subtract3D(edge, heart)), clamp((level - chest) / (neck - chest))))
    const flat = Math.sqrt(ray.x * ray.x + ray.z * ray.z)
    let near = 0,
      far = 1.2 * Math.max(length3D(subtract3D(edge, heart)), trunk.radius(chest, turn))
    for (let i = 0; i < 22; i++) {
      const distance = (near + far) / 2
      if (distance * flat < trunk.radius(chest + distance * ray.y, turn)) near = distance
      else far = distance
    }
    return add3D(add3D(heart, scale3D(ray, near)), scale3D(trunk.normal(chest + near * ray.y, turn), ease))
  }
  // The neck opening dips at the throat and climbs at the nape.
  const neckline = (turn: number) => {
    const back = Math.abs(turn - Math.round(turn)) * 2
    return neck - 0.016 + 0.05 * back * (2 - back)
  }

  /** The turn and level direction of a point around the trunk. */
  function heading({ x, z }: Vector3D) {
    const side = normalize3D({ x: x - middle, y: 0, z: z + 0.01 })
    return { side, turn: angleOf(side.x, side.z) / (2 * Math.PI) }
  }

  function leg(side: 1 | -1) {
    const bone = (name: string) => joint(name + (side > 0 ? '_l' : '_r'))
    const [hip, knee, ankle] = [bone('thigh'), bone('calf'), bone('foot')]
    const top = crotch + 0.03
    const frames = levels(ankle.y - 0.06, top).map((y) => {
      const center =
        y > knee.y
          ? mix3D(knee, hip, (y - knee.y) / (hip.y - knee.y))
          : mix3D(ankle, knee, clamp((y - ankle.y) / (knee.y - ankle.y)))
      return upright({ ...center, y, z: center.z - 0.012 })
    })
    const soup = trianglesOf(
      body,
      arms,
      (share, { x, y }) => share < 0.5 && y < top + 0.05 && (x - middle) * side > (y > crotch - 0.01 ? -0.05 : 0),
    )
    return tube3D(frames, soup, {
      supports: limb(side, /^(thigh|calf)/),
      room: (ray, at) => smooth(ray.x * side) * smooth((at - ankle.y) / (knee.y - ankle.y)),
      hang: (at) => (at > knee.y - 0.05 ? 1.05 : 0.12),
      bound: ({ x, y }, world) => ({ x: (world.x - middle) * side < 0 ? x + middle - world.x : x, y }),
    })
  }

  function arm(side: 1 | -1) {
    const bone = (name: string) => joint(name + (side > 0 ? '_l' : '_r'))
    const corners = [
      add3D(bone('upperarm'), { x: -0.075 * side, y: 0.004, z: 0.004 }),
      add3D(bone('upperarm'), { x: 0.012 * side, y: 0.002, z: 0 }),
      bone('lowerarm'),
      bone('hand'),
    ]
    let path: Vector3D[] = []
    for (const [i, end] of corners.entries()) {
      if (!i) continue
      const start = corners[i - 1]!
      const count = Math.round(length3D(subtract3D(end, start)) / step)
      for (let j = 0; j < count; j++) path.push(mix3D(start, end, j / count))
    }
    path.push(corners.at(-1)!)
    for (let pass = 0; pass < 24; pass++)
      path = path.map((point, i) =>
        i && i < path.length - 1 ? mix3D(point, mix3D(path[i - 1]!, path[i + 1]!, 0.5), 0.6) : point,
      )
    let at = 0
    const frames = path.map((center, i): Frame3D => {
      if (i) at += length3D(subtract3D(center, path[i - 1]!))
      const up = normalize3D(subtract3D(path[Math.max(0, i - 1)]!, path[Math.min(path.length - 1, i + 1)]!))
      const right = normalize3D(cross(up, { x: 0, y: 0, z: 1 }))
      return { center, right, front: cross(right, up), at }
    })
    // Measure the head of the sleeve from the first clear slice of the upper arm.
    const soup = trianglesOf(body, arms, (share) => share > 0.45).filter(
      ({ corners: [a] }) => (a!.x - middle) * side > 0,
    )
    return tube3D(frames, soup, {
      supports: limb(side, /^(upperarm|lowerarm)/),
      room: (ray, distance) => smooth(ray.x * side) * smooth(1 - distance / at),
      hang: () => 0.35,
      rise: 0.35,
    })
  }
  return {
    joint,
    supports,
    crotch,
    neck,
    axis: { x: middle, y: 0, z: -0.01 },
    torso,
    heading,
    girth: trunk.radius,
    facing: trunk.normal,
    leg: pair(leg),
    arm: pair(arm),
    ankle: joint('foot_l').y,
  }
}
