// Turns a few plain numbers about the flight into a turn for every joint.
import { type Quaternion, type Vector3D, multiplyQuaternions } from '@automataframework/core'
import { compose, multiply } from '@automataframework/3d/scene'
import { joints } from './model.ts'

export type Wings = {
  /** Where the wings are in their beat, in turns. */
  beat: number
  /** How hard they beat: 0 for a glide. */
  effort: number
  /** 0 spread, 1 folded for a dive. */
  tuck: number
  /** Which way the bird turns, -1 to 1, and climbs or dives, -1 to 1. */
  turn: number
  climb: number
}
const about = (axis: 'x' | 'y' | 'z', angle: number): Quaternion => ({
  x: 0,
  y: 0,
  z: 0,
  w: Math.cos(angle / 2),
  [axis]: Math.sin(angle / 2),
})
const both = (first: Quaternion, second: Quaternion) => multiplyQuaternions(first, second)

function turns({ beat, effort, tuck, turn, climb }: Wings): Quaternion[] {
  const wave = beat * Math.PI * 2
  // The hand follows the arm, so the wing rolls like a whip and not like a board.
  const lift = 0.12 + effort * (0.12 + 0.62 * Math.cos(wave))
  const bend = effort * (0.1 - 0.5 * Math.cos(wave - 0.9)) - 0.06
  const whip = effort * (0.05 - 0.55 * Math.cos(wave - 1.5)) - 0.05
  const fold = tuck + effort * 0.22 * Math.max(0, Math.sin(-wave))
  const wing = (side: number) => {
    // Positive about Z lifts the right wing and drops the left one.
    const arm = both(
      about('z', side * (lift * (1 - tuck * 0.7) + turn * -side * 0.1)),
      about('y', side * -0.35 * fold * -1),
    )
    const twist = about('x', effort * 0.28 * Math.sin(wave) + side * turn * -0.12)
    return [
      both(arm, twist),
      both(about('z', side * bend * (1 - tuck * 0.6)), about('y', side * 0.55 * fold)),
      both(about('z', side * whip * (1 - tuck)), about('y', side * -1.25 * fold)),
    ]
  }
  const nod = both(about('y', turn * -0.28), about('x', climb * 0.22 + 0.04))
  const steer = both(both(about('x', climb * 0.3 - 0.03), about('z', turn * -0.42)), about('y', turn * 0.16))
  return [about('x', effort * 0.05 * Math.sin(wave)), nod, steer, ...wing(-1), ...wing(1)]
}

const point = ([x, y, z]: readonly number[]): Vector3D => ({
  x: x!,
  y: y!,
  z: z!,
})
const back = joints.map(({ at }) => compose({ x: -at[0], y: -at[1], z: -at[2] }))

/** One matrix for each joint, with the bird at a place, facing a way. */
export function poseBird(position3D: Vector3D, facing: Quaternion, size: number, wings: Wings): { matrices: number[] } {
  const root = compose(position3D, facing, { x: size, y: size, z: size })
  const made: Float32Array<ArrayBuffer>[] = []
  for (const [index, turn] of turns(wings).entries()) {
    const { parent, at } = joints[index]!
    const local = multiply(compose(point(at), turn), back[index]!)
    made.push(multiply(parent < 0 ? root : made[parent]!, local))
  }
  return { matrices: made.flatMap((matrix) => Array.from(matrix)) }
}
export const rig = {
  joints: joints.map(({ name }) => {
    const still = compose({ x: 0, y: 0, z: 0 })
    return {
      name,
      parent: -1,
      position3D: { x: 0, y: 0, z: 0 },
      rotation3D: { x: 0, y: 0, z: 0, w: 1 },
      scale3D: { x: 1, y: 1, z: 1 },
      inverseBind: still,
      bind: still,
    }
  }),
}
