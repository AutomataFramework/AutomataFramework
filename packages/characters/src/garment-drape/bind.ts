import { length3D, subtract3D, type Vector3D } from '@automataframework/core'
import { landmarks3D, point3D, type BodyMesh } from '../garment-cut/garment-fit.ts'
import { smooth } from '../cloth/tube.ts'
import { bindShoe } from '../footwear/last.ts'

const spine = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'spine_04', 'spine_05', 'neck_01', 'neck_02']
/** `along` is metres from the shoulder on a sleeve and metres ahead of the ankle on a boot. */
export type Place3D = {
  region: 'torso' | 'head' | 'arm' | 'leg' | 'foot' | 'skirt' | 'band'
  side: number
  along?: number
}

/** Read how far the skin around a point follows the outer half of its limb, so a sleeve bends exactly like its elbow. */
function hinge3D(body: BodyMesh, side: '_l' | '_r', upper: string, outer: string[]) {
  const names = body.rig.joints.map(({ name }) => (name.endsWith(side) ? name.slice(0, -2) : ''))
  const limb: { point: Vector3D; bend: number }[] = []
  for (let i = 0; i < body.positions.length / 3; i++) {
    let held = 0,
      bend = 0
    for (let slot = 4 * i; slot < 4 * i + 4; slot++) {
      const name = names[body.joints[slot]!]!
      if (outer.includes(name)) bend += body.weights[slot]!
      else if (name === upper) held += body.weights[slot]!
    }
    if (held + bend > 0.9) limb.push({ point: point3D(body.positions, 3 * i), bend: bend / (held + bend) })
  }
  return (from: Vector3D) => {
    const near = limb.map(({ point, bend }) => {
      const { x, y, z } = subtract3D(point, from)
      return { bend, distance: x * x + y * y + z * z }
    })
    // Measure from just inside the nearest skin, so loose cloth reads the skin right beneath it.
    const least = 0.8 * near.reduce((most, { distance }) => Math.min(most, distance), Infinity)
    let sum = 0,
      total = 0
    for (const { bend, distance } of near) {
      const spread = distance - least + 0.00002
      sum += bend / (spread * spread)
      total += 1 / (spread * spread)
    }
    return total ? sum / total : 0
  }
}

/**
 * Smooth joint weights from bind-space position. Layers that touch share one weight field, so an inner layer
 * cannot pass an outer one. `depth` counts layers from the skin out and moves the sleeve head into the arm.
 */
export function clothWeights3D(body: BodyMesh) {
  const joint = landmarks3D(body)
  const index = new Map(body.rig.joints.map(({ name }, i) => [name, i]))
  const middle = joint('pelvis').x
  const shoulder = joint('upperarm_l'),
    hip = joint('thigh_l')
  const hinges = (side: '_l' | '_r') => ({
    elbow: hinge3D(body, side, 'upperarm', ['lowerarm', 'hand']),
    knee: hinge3D(body, side, 'thigh', ['calf', 'foot', 'ball']),
  })
  const left = hinges('_l'),
    right = hinges('_r')
  const ankle = joint('foot_l'),
    ball = joint('ball_l')
  const toes = length3D({ x: ball.x - ankle.x, y: 0, z: ball.z - ankle.z })
  const centers = spine.map((name, i) => (joint(name).y + joint(spine[i + 1] ?? name).y) / 2)
  return (point: Vector3D, { region, side, along }: Place3D, depth = 0) => {
    const limb = side > 0 ? left : right
    const { x, y } = point
    const sums = new Map<number, number>()
    const add = (name: string, share: number) => {
      if (share > 0) sums.set(index.get(name)!, (sums.get(index.get(name)!) ?? 0) + share)
    }
    const suffix = (region === 'torso' ? x - middle : side) > 0 ? '_l' : '_r'
    const across = Math.abs(x - middle)
    function trunk(share: number) {
      const high = centers.findIndex((center) => center > y)
      if (high < 1) return add(high ? 'neck_02' : 'pelvis', share)
      if (spine[high] === 'neck_01' && y < joint('neck_01').y - 0.015) return add('spine_05', share)
      const t = smooth((y - centers[high - 1]!) / (centers[high]! - centers[high - 1]!))
      add(spine[high - 1]!, share * (1 - t))
      add(spine[high]!, share * t)
    }
    function yoke(share: number) {
      const lift = smooth((y - shoulder.y + 0.13) / 0.12) * smooth(across / 0.08)
      const carried = 0.92 * lift * smooth((joint('neck_01').y + 0.045 - y) / 0.05 + across / 0.25)
      add('clavicle' + suffix, share * carried)
      trunk(share * (1 - carried))
    }
    if (region === 'head') add('head', 1)
    else if (region === 'band') trunk(1)
    else if (region === 'skirt') {
      // Keep the blend between legs narrow enough to follow the trailing calf.
      const blend = smooth(0.5 + (x - middle) / (0.5 * Math.abs(hip.x - middle)))
      const front = smooth((point.z - hip.z) / 0.09)
      const swing = smooth((hip.y + 0.045 + 0.072 * front - y) / 0.19)
      for (const [end, share, hinge] of [
        ['_l', blend, left],
        ['_r', 1 - blend, right],
      ] as const) {
        const calf = joint('calf' + end)
        const bend = Math.max(hinge.knee(point), smooth((calf.y + 0.03 - y) / 0.11))
        add('thigh' + end, swing * share * (1 - bend))
        add('calf' + end, swing * share * bend)
      }
      trunk(1 - swing)
    } else if (region === 'foot') {
      const { shin, foot } = bindShoe(smooth((y - 0.45 * ankle.y) / (0.75 * ankle.y)), y, ankle.y)
      const bend = smooth((along! - toes + 0.02) / 0.045) * foot
      add('calf' + suffix, shin)
      add('ball' + suffix, bend)
      add('foot' + suffix, foot - bend)
    } else if (region === 'arm') {
      const arm = smooth((along! + 0.032 - 0.006 * depth) / 0.1)
      const bend = limb.elbow(point)
      yoke(1 - arm)
      add('upperarm' + suffix, arm * (1 - bend))
      add('lowerarm' + suffix, arm * bend)
    } else if (region === 'torso' && y > shoulder.y - 0.12) {
      const arm =
        0.8 *
        smooth((across - (shoulder.x - middle) + 0.015 - 0.004 * depth) / 0.075) *
        smooth((y - shoulder.y + 0.1) / 0.08)
      add('upperarm' + suffix, arm)
      yoke(1 - arm)
    } else {
      // Below the crotch each trouser leg follows its own thigh, even beside the inseam.
      const parted = region === 'leg' ? smooth((hip.y - 0.09 - y) / 0.06) : 0
      const front = 0.035 * smooth((point.z - hip.z) / 0.09)
      const swing = smooth((hip.y + 0.045 + front - y) / 0.17) * Math.max(smooth(across / 0.07), parted)
      const lower = region === 'leg' ? limb.knee(point) : 0
      add('thigh' + suffix, swing * (1 - lower))
      add('calf' + suffix, swing * lower)
      trunk(1 - swing)
    }
    const top = [...sums].toSorted((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, 4)
    const total = top.reduce((sum, [, share]) => sum + share, 0)
    return Array.from({ length: 4 }, (_, slot) => ({
      joint: top[slot]?.[0] ?? 0,
      weight: (top[slot]?.[1] ?? 0) / total,
    }))
  }
}
