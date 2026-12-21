import { arcCosine, angleOf, clamp, cosine, length3D, subtract3D, sine, normalize3D } from '@automataframework/core'
import { transform3D } from '@automataframework/3d/scene'
import {
  smoothMotion3D as smooth,
  type MotionFeet3D,
  type MotionIntent3D,
  type GroundQuery3D,
} from '../motion-intent/intent.ts'
import type { Frame3D } from './frame.ts'
import type { Cycle } from './cycle.ts'

function ceiling(a: number, b: number, width: number) {
  const distance = a < b ? b - a : a - b
  const overlap = clamp(1 - distance / width)
  return (a < b ? a : b) - (width * overlap * overlap) / 4
}

export function gait(frame: Frame3D, intent: MotionIntent3D, feet: MotionFeet3D, ground: GroundQuery3D, cycle: Cycle) {
  const { run, weight, length, leg, air, tuck } = cycle
  const stance = 0.6 - 0.22 * run
  const direction = normalize3D(intent.travel3D)
  const forward = transform3D(frame.root, { x: 0, y: 0, z: 1 }, 0)
  const limits: number[] = []
  function step(side: string, foot: MotionFeet3D['left'], offset: number) {
    const ankle = 'foot' + side,
      bind = frame.bind(ankle)
    const phase = cycle.phase + offset - Math.floor(cycle.phase + offset)
    const down = !length || phase < stance
    const anchor = transform3D(frame.root, { x: bind[12]!, y: 0, z: bind[14]! })
    const swing = down ? 0 : (phase - stance) / (1 - stance)
    const reach = intent.action?.kind === 'reach' ? (intent.right.strength ?? 0) : 0
    const stagger = (offset ? 0.34 : -0.28) * reach * leg
    anchor.x += forward.x * stagger
    anchor.z += forward.z * stagger
    const advance = (stance / 2 - phase - 0.13 * run) * length
    function along(distance: number) {
      return { x: anchor.x + direction.x * distance, y: anchor.y, z: anchor.z + direction.z * distance }
    }
    if (!length || (!foot.down && down) || !feet.tick) foot.plant3D = along(advance)
    const plant = foot.plant3D
    const end = along(advance + length)
    const mix = smooth(swing) * cycle.start
    const target = { x: plant.x + (end.x - plant.x) * mix, y: anchor.y, z: plant.z + (end.z - plant.z) * mix }
    const floor = ground(target)
    foot.down = !air && down && floor !== null
    if (floor === null && !air) return
    const ahead = ground({ x: target.x + forward.x * 0.13, y: anchor.y, z: target.z + forward.z * 0.13 })
    const rise = ahead !== null && floor !== null ? ahead - floor : 0
    const slope = rise > -0.06 && rise < 0.06 ? -angleOf(rise, 0.13) : 0
    const beat = phase / stance
    const strike = 0.38 - 0.227 * run
    const roll = down
      ? -strike * (1 - smooth((beat - 0.05) / 0.16)) + 0.82 * smooth((beat - 0.68) / 0.32)
      : 0.82 - (0.82 + strike) * smooth((swing - 0.16) / 0.72)
    const pitch = slope + roll * weight
    // The rounded heel meets the floor closer to the ankle at the steeper walking angle.
    const edge = (roll < 0 ? -0.012 - 0.048 * run : 0.19) * leg
    const lift = sine(arcCosine(-1) * swing)
    const height = bind[13]!
    const drift = height * sine(pitch) + edge * (cosine(slope) - cosine(pitch))
    const drive = weight * run * lift * leg * smooth((swing - 0.3) / 0.44) * 0.64
    target.x += direction.x * drive
    target.z += direction.z * drive
    target.x += forward.x * drift
    target.z += forward.z * drift
    target.y =
      (floor ?? anchor.y) +
      height * cosine(pitch) +
      edge * (sine(pitch) - sine(slope)) +
      leg * weight * lift * (0.085 + run * (0.12 + 0.62 * swing))
    if (air) {
      const forwardKnee = leg * (0.14 + offset * 0.16)
      target.x += (anchor.x + forward.x * forwardKnee - target.x) * air
      target.z += (anchor.z + forward.z * forwardKnee - target.z) * air
      target.y += (anchor.y + height - target.y) * air + leg * (0.1 * air + 0.48 * tuck)
    }
    const hip = frame.place('upperLeg' + side),
      knee = frame.place('lowerLeg' + side)
    const span = length3D(subtract3D(hip, knee)) + length3D(subtract3D(knee, frame.place(ankle))) - 0.007 * leg
    const square = span * span - (target.x - hip.x) ** 2 - (target.z - hip.z) ** 2
    limits.push(target.y + Math.sqrt(square > 0 ? square : 0) - hip.y)
    return () => {
      frame.limb('Leg', 'foot', side, target, { x: 0, y: 0, z: 1 })
      frame.reset(ankle)
      frame.rotate(ankle, 'x', pitch * (1 - air) + 0.68 * air)
    }
  }
  const left = step('Left', feet.left, 0),
    right = step('Right', feet.right, 0.5)
  const limit = ceiling(limits[0] ?? leg, limits[1] ?? leg, 0.06 * leg)
  frame.move(1, clamp(ceiling(0, limit, 0.03 * leg), -0.29 * leg, 0))
  left?.()
  right?.()
}
