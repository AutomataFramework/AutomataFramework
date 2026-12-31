// Turns what Saffi is doing into a turn for each joint.
import { type Quaternion, clamp } from '@automataframework/core'
import { compose, multiply } from '@automataframework/3d/scene'
import { joint, joints } from './saffi.ts'
import { type Matrix, posed, still, turned } from './shape.ts'

export type Doing = {
  kind: 'stand' | 'run' | 'skid' | 'rise' | 'fall' | 'hurt' | 'cheer' | 'throw'
  /** Metres a second along the way she faces. */
  pace: number
  /** Turns of the legs. */
  stride: number
  seconds: number
  /** 1 as she lands, fading to 0. */
  squash: number
  /** Metres a second upwards. */
  climb: number
  /** How far her arm is drawn back, and how far the throw has gone, each 0 to 1. */
  wind?: number
  toss?: number
}
type Turns = Partial<Record<number, readonly [number, number, number]>>
const {
  hips,
  chest,
  head,
  armFar,
  foreFar,
  armNear,
  foreNear,
  thighFar,
  shinFar,
  footFar,
  thighNear,
  shinNear,
  footNear,
  tail,
  scarf,
} = joint
const circle = Math.PI * 2

function run({ pace, stride }: Doing): Turns {
  const effort = clamp(pace / 17)
  const dash = clamp((pace - 13) / 5)
  const phase = stride * circle
  const reach = 0.35 + effort * 0.66 + dash * 0.2
  const leg = (turn: number) => {
    const swing = Math.sin(turn)
    const lift = Math.max(0, Math.cos(turn))
    return [
      0.12 + effort * 0.2 + swing * reach,
      -(0.16 + lift ** 0.8 * (0.55 + effort * 1.25)),
      0.05 - Math.min(swing, 0) * -0.5 * effort + lift * 0.15,
    ] as const
  }
  const [near, far] = [leg(phase), leg(phase + Math.PI)]
  const lean = -(0.06 + effort * 0.26 + dash * 0.36)
  // Flat out, her arms stream behind her.
  const arm = (turn: number) =>
    -Math.sin(turn) * (0.4 + effort * 0.75) * (1 - dash) + dash * -(1.75 + Math.sin(turn) * 0.1)
  const elbow = (0.5 + effort * 1.05) * (1 - dash) + dash * 0.18
  const twist = Math.sin(phase) * 0.24 * effort * (1 - dash * 0.6)
  return {
    [hips]: [0, -twist * 0.6, lean * 0.55],
    [chest]: [0, twist * 1.6, lean * 0.6],
    [head]: [0, -twist, -lean * 0.72 + Math.sin(phase * 2) * 0.035],
    [armNear]: [-0.18 - dash * 0.25, 0, arm(phase)],
    [armFar]: [0.18 + dash * 0.25, 0, arm(phase + Math.PI)],
    [foreNear]: [0, 0, elbow],
    [foreFar]: [0, 0, elbow],
    [thighNear]: [0, 0, near[0]],
    [shinNear]: [0, 0, near[1]],
    [footNear]: [0, 0, near[2]],
    [thighFar]: [0, 0, far[0]],
    [shinFar]: [0, 0, far[1]],
    [footFar]: [0, 0, far[2]],
  }
}
function stand({ seconds }: Doing): Turns {
  const breath = Math.sin(seconds * 2.6)
  // She taps a foot and looks round when nothing happens.
  const tap = Math.max(0, Math.sin(seconds * 9)) * (Math.sin(seconds * 0.9) > 0.2 ? 1 : 0)
  return {
    [hips]: [0, 0, 0.03],
    [chest]: [0, 0, -0.05 + breath * 0.02],
    [head]: [0, -0.35 + Math.sin(seconds * 0.7) * 0.3, 0.04 - breath * 0.015],
    [armNear]: [-0.42, 0, -0.2],
    [armFar]: [0.42, 0, 0.1],
    [foreNear]: [0.5, 0, 1.0 + breath * 0.04],
    [foreFar]: [-0.5, 0, 0.9],
    [thighNear]: [-0.1, 0, 0.1],
    [shinNear]: [0.05, 0, -0.12],
    [footNear]: [0, -0.25, tap * 0.4],
    [thighFar]: [0.1, 0, -0.08],
    [shinFar]: [0, 0, -0.06],
    [footFar]: [0, 0.1, 0.14],
  }
}
const skid = ({ seconds }: Doing): Turns => ({
  [hips]: [0, -0.35, 0.42],
  [chest]: [0, 0.1, 0.1],
  [head]: [0, 0.1, -0.35],
  [armNear]: [-0.9, 0, 0.9 + Math.sin(seconds * 40) * 0.06],
  [armFar]: [0.7, 0, -0.9],
  [foreNear]: [0, 0, 0.5],
  [foreFar]: [0, 0, 0.7],
  [thighNear]: [0, 0, 0.55],
  [shinNear]: [0, 0, -0.18],
  [footNear]: [0, 0, 0.3],
  [thighFar]: [0, 0, 0.05],
  [shinFar]: [0, 0, -0.95],
  [footFar]: [0, 0, 0.35],
})
const rise = ({ seconds }: Doing): Turns => ({
  [hips]: [0, seconds * 11, 0],
  [chest]: [0, 0.1, -0.06],
  [head]: [0, 0, 0.3],
  [armNear]: [-2.75, 0, 0.1],
  [armFar]: [2.75, 0, 0.1],
  [foreNear]: [-0.15, 0, 0.1],
  [foreFar]: [0.15, 0, 0.1],
  [thighNear]: [0, 0, 0.1],
  [shinNear]: [0, 0, -0.2],
  [footNear]: [0, 0, -0.7],
  [thighFar]: [0, 0, 0.75],
  [shinFar]: [0, 0, -1.5],
  [footFar]: [0, 0, -0.5],
})
function fall({ seconds }: Doing): Turns {
  const flap = Math.sin(seconds * 21)
  return {
    [hips]: [0, -0.2, -0.16],
    [chest]: [0, 0, 0.02],
    [head]: [0, -0.1, -0.12],
    [armNear]: [-1.75 + flap * 0.22, 0, 0.35],
    [armFar]: [1.75 + flap * 0.22, 0, 0.35],
    [foreNear]: [-0.35, 0, 0.3],
    [foreFar]: [0.35, 0, 0.3],
    [thighNear]: [-0.1, 0, 0.85],
    [shinNear]: [0, 0, -0.95],
    [footNear]: [0, 0, 0.2],
    [thighFar]: [0.1, 0, -0.05],
    [shinFar]: [0, 0, -0.75],
    [footFar]: [0, 0, -0.3],
  }
}
const hurt = ({ seconds }: Doing): Turns => ({
  [hips]: [0, -0.5, 0.75],
  [chest]: [0, 0, -0.35],
  [head]: [0, -0.3, -0.45],
  [armNear]: [-1.1, 0, 1.5],
  [armFar]: [1.1, 0, 1.4],
  [foreNear]: [0, 0, 0.3 + Math.sin(seconds * 30) * 0.12],
  [foreFar]: [0, 0, 0.4],
  [thighNear]: [-0.3, 0, 1.15],
  [shinNear]: [0, 0, -0.4],
  [footNear]: [0, 0, 0.4],
  [thighFar]: [0.3, 0, 0.7],
  [shinFar]: [0, 0, -0.3],
  [footFar]: [0, 0, 0.4],
})
function cheer({ seconds }: Doing): Turns {
  const wave = Math.sin(seconds * 9)
  return {
    ...stand({ seconds } as Doing),
    [hips]: [0, -0.8, wave * 0.05],
    [head]: [0, -0.4, 0.15],
    [armNear]: [-2.5, 0, 0.2],
    [foreNear]: [-0.3 + wave * 0.4, 0, 0],
    [armFar]: [2.5, 0, 0.2],
    [foreFar]: [0.3 + wave * 0.4, 0, 0],
  }
}
/** Overarm: weight back on the far leg, then all of her goes after the ember. */
const throwing = ({ wind = 0, toss = 0 }: Doing): Turns => ({
  [hips]: [0, 0.25 * wind - 0.35 * toss, 0.22 * wind - 0.3 * toss],
  [chest]: [0, 0.35 * wind - 0.4 * toss, 0.2 * wind - 0.34 * toss],
  [head]: [0, -0.2 * wind, -0.1 * wind + 0.4 * toss],
  [armNear]: [-0.35, 0, 0.3 + 3.5 * wind + 1.1 * toss],
  [foreNear]: [0, 0, 0.5 + 0.6 * wind - 0.4 * toss],
  [armFar]: [0.4, 0, 0.3 + 1.3 * wind - 1.4 * toss],
  [foreFar]: [0, 0, 0.3],
  [thighNear]: [0, 0, -0.1 + 0.9 * wind + 0.55 * toss],
  [shinNear]: [0, 0, -0.9 * wind - 0.25 * toss],
  [footNear]: [0, 0, -0.25 * toss],
  [thighFar]: [0, 0, 0.15 * wind - 0.45 * toss],
  [shinFar]: [0, 0, -0.3 * wind - 0.35 * toss],
  [footFar]: [0, 0, 0.3 * toss],
})
const poses = { throw: throwing, stand, run, skid, rise, fall, hurt, cheer }

/** The tail and the scarf follow whatever the body does. */
function trailing(doing: Doing, lean: number): Turns {
  const { pace, seconds, climb, kind } = doing
  const wind = clamp(Math.abs(pace) / 15)
  const flying = kind === 'rise' || kind === 'fall' || kind === 'hurt'
  const made: Record<number, [number, number, number]> = {}
  for (let index = 0; index < 5; index++) {
    const sway = Math.sin(seconds * (2 + wind * 12) - index * 0.8) * (0.09 + wind * 0.07)
    made[tail + index] = [
      0,
      sway * (1 - wind),
      sway * wind +
        (index ? -0.05 - wind * 0.05 : -lean * 0.7 + 0.1 - wind * 0.3) +
        (flying ? clamp(climb / 40, -0.3, 0.3) : 0),
    ]
  }
  // Still air lets the cloth hang, and falling lifts it.
  const hang = flying ? clamp(climb / 14, -1.25, 1.1) : (1 - wind) * 1.28
  for (const which of [0, 1])
    for (let index = 0; index < 6; index++) {
      const wave = Math.sin(seconds * (3 + wind * 19) - index * 1.05 + which * 1.7)
      const loose = (0.05 + wind * 0.2) * (0.35 + index * 0.17)
      made[scarf + which * 6 + index] = [0, which ? -0.05 : 0.05, (index ? -hang * 0.03 : hang - lean) + wave * loose]
    }
  return made
}

const high = (matrix: Matrix, x: number, y: number, z: number) =>
  matrix[1]! * x + matrix[5]! * y + matrix[9]! * z + matrix[13]!
/** Her joints in her own space, with her lowest foot on the ground. */
export function poseSaffi(doing: Doing): Matrix[] {
  const turns: Turns = poses[doing.kind](doing)
  const lean = (turns[hips]?.[2] ?? 0) + (turns[chest]?.[2] ?? 0)
  const all = { ...turns, ...trailing(doing, lean) }
  const crouch = doing.squash * 0.55
  const list: Quaternion[] = joints.map((_, index) => {
    const turn = all[index]
    if (!turn) return still
    const bend =
      index === thighNear || index === thighFar
        ? crouch
        : index === shinNear || index === shinFar
          ? -crouch * 1.9
          : index === footNear || index === footFar
            ? crouch * 0.9
            : 0
    return turned([turn[0], turn[1], turn[2] + bend])
  })
  const root = compose({ x: 0, y: 0, z: 0 })
  const made = posed(joints, root, list)
  const grounded = doing.kind !== 'rise' && doing.kind !== 'fall' && doing.kind !== 'hurt'
  if (!grounded) return made
  const low = Math.min(
    ...[footNear, footFar].flatMap((foot) => [-0.08, 0.2].map((x) => high(made[foot]!, x, 0.0, joints[foot]!.at[2]))),
  )
  // At a run both feet leave the ground for a moment between steps.
  const hop =
    doing.kind === 'run' ? Math.max(0, Math.sin(doing.stride * circle * 2 + 0.6)) * 0.07 * clamp(doing.pace / 14) : 0
  const lift = compose({ x: 0, y: hop - low, z: 0 })
  return made.map((matrix) => multiply(lift, matrix))
}
