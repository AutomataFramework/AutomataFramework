import { length3D, subtract3D, type Vector3D } from '@automataframework/core'
import { landmarks3D, type BodyMesh } from '../garment-fit/garment-fit.ts'
import { smooth } from '../cloth-tube/tube.ts'
import { bindShoe } from '../boot-last/last.ts'

const spine = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'spine_04', 'spine_05', 'neck_01', 'neck_02']
/** `along` is metres from the shoulder on a sleeve and metres ahead of the ankle on a boot. */
export type Place3D = { region: 'torso' | 'arm' | 'leg' | 'foot'; side: number; along?: number }

/**
 * Smooth joint weights from bind-space position alone. Layers that touch share one weight field, so an inner layer
 * cannot pass an outer one. `depth` counts layers from the skin out and moves the sleeve head into the arm.
 */
export function clothWeights3D(body: BodyMesh, depth = 0) {
  const joint = landmarks3D(body)
  const index = new Map(body.rig.joints.map(({ name }, i) => [name, i]))
  const middle = joint('pelvis').x
  const shoulder = joint('upperarm_l'),
    hip = joint('thigh_l'),
    knee = joint('calf_l')
  const ankle = joint('foot_l'),
    ball = joint('ball_l')
  const toes = length3D({ x: ball.x - ankle.x, y: 0, z: ball.z - ankle.z })
  const upper = length3D(subtract3D(joint('lowerarm_l'), shoulder))
  const centers = spine.map((name, i) => (joint(name).y + joint(spine[i + 1] ?? name).y) / 2)
  return ({ x, y }: Vector3D, { region, side, along }: Place3D) => {
    const sums = new Map<number, number>()
    const add = (name: string, share: number) => {
      if (share > 0) sums.set(index.get(name)!, (sums.get(index.get(name)!) ?? 0) + share)
    }
    const suffix = (region === 'torso' ? x - middle : side) > 0 ? '_l' : '_r'
    const across = Math.abs(x - middle)
    function trunk(share: number) {
      const high = centers.findIndex((center) => center > y)
      if (high < 1) return add(high ? 'neck_02' : 'pelvis', share)
      const t = smooth((y - centers[high - 1]!) / (centers[high]! - centers[high - 1]!))
      add(spine[high - 1]!, share * (1 - t))
      add(spine[high]!, share * t)
    }
    function yoke(share: number) {
      const lift = smooth((y - shoulder.y + 0.13) / 0.12) * smooth((across - 0.03) / 0.12)
      const carried = 0.92 * lift * smooth((joint('neck_01').y + 0.045 - y) / 0.05 + across / 0.1)
      add('clavicle' + suffix, share * carried)
      trunk(share * (1 - carried))
    }
    if (region === 'foot') {
      const { shin, foot } = bindShoe(smooth((y - 0.45 * ankle.y) / (0.75 * ankle.y)), y, ankle.y)
      const bend = smooth((along! - toes + 0.02) / 0.045) * foot
      add('calf' + suffix, shin)
      add('ball' + suffix, bend)
      add('foot' + suffix, foot - bend)
    } else if (region === 'arm') {
      const arm = smooth((along! + 0.032 - 0.006 * depth) / 0.1)
      const bend = smooth((along! - upper + 0.045) / 0.09)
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
      const swing = smooth((hip.y + 0.045 - y) / 0.17) * smooth(across / 0.07 + 0.12)
      const bend = smooth((knee.y + 0.075 - y) / 0.15)
      const lower = region === 'leg' ? bend : 0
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
