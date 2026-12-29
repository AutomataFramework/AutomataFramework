import {
  type Vector3D,
  arcCosine,
  angleOf,
  clamp,
  cosine,
  length3D,
  subtract3D,
  sine,
  normalize3D,
} from '@automataframework/core'
import { transform } from '@automataframework/3d/scene'
import { smoothMotion as smooth, type MotionFeet, type MotionIntent, type GroundQuery } from './motion-intent.ts'
import type { Frame3D } from './frame.ts'
import type { Cycle } from './cycle.ts'

function ceiling(a: number, b: number, width: number) {
  const distance = a < b ? b - a : a - b
  const overlap = clamp(1 - distance / width)
  return (a < b ? a : b) - (width * overlap * overlap) / 4
}

function shortenStep(target3D: Vector3D, hip3D: Vector3D, span: number, groundChange: number, leg: number) {
  // Reserve vertical reach for a normal stride, leaving the pelvis free to follow changes in terrain.
  const vertical = hip3D.y - target3D.y + groundChange - 0.09 * leg
  const radiusSquared = clamp(span * span - vertical * vertical, 0, (0.7 * leg) ** 2)
  const x = target3D.x - hip3D.x,
    z = target3D.z - hip3D.z
  const distanceSquared = x * x + z * z
  if (distanceSquared <= radiusSquared) return
  const scale = Math.sqrt(radiusSquared / distanceSquared)
  target3D.x = hip3D.x + x * scale
  target3D.z = hip3D.z + z * scale
}

function approachLanding(target3D: Vector3D, previous3D: Vector3D, travel: number, leg: number, down: boolean) {
  const delta3D = subtract3D(target3D, previous3D)
  const distance = length3D(delta3D)
  if (distance <= travel || distance >= 2 * leg) return false
  const share = travel / distance
  target3D.x = previous3D.x + delta3D.x * share
  target3D.z = previous3D.z + delta3D.z * share
  target3D.y = previous3D.y + delta3D.y * share + (down ? 0.018 * leg : 0)
  return true
}

export function gait(
  frame: Frame3D,
  intent: MotionIntent,
  feet: MotionFeet,
  ground: GroundQuery,
  cycle: Cycle,
  previousMatrices: readonly number[],
) {
  const { run, weight, length, leg, air, tuck } = cycle
  const stance = 0.6 - 0.22 * run
  const direction = normalize3D(intent.travel3D)
  const forward = transform(frame.root, { x: 0, y: 0, z: 1 }, 0)
  const limits: number[] = []
  function step(side: 'Left' | 'Right', hold = false) {
    const offset = side === 'Left' ? 0 : 0.5
    const foot = side === 'Left' ? feet.left : feet.right
    const ankle = 'foot' + side,
      bind = frame.bind(ankle)
    const phase = cycle.phase + offset - Math.floor(cycle.phase + offset)
    const last3D =
      feet.tick && length && !air && previousMatrices.length ? frame.previous3D(ankle, previousMatrices) : undefined
    const down = !length || phase < stance || hold
    const anchor = transform(frame.root, { x: bind[12]!, y: 0, z: bind[14]! })
    const swing = down ? 0 : (phase - stance) / (1 - stance)
    const reach = intent.action?.kind === 'reach' ? (intent.right.strength ?? 0) : 0
    const stagger = (offset ? 0.34 : -0.28) * reach * leg
    anchor.x += forward.x * stagger
    anchor.z += forward.z * stagger
    const advance = (stance / 2 - phase - 0.13 * run) * length
    function along(distance: number) {
      return { x: anchor.x + direction.x * distance, y: anchor.y, z: anchor.z + direction.z * distance }
    }
    // A plant stays fixed in world space. After a turn it can be a full step behind the new stride.
    const expected3D = along(advance)
    const missSquared = (expected3D.x - foot.plant3D.x) ** 2 + (expected3D.z - foot.plant3D.z) ** 2
    const stale = cycle.start === 1 && swing < 0.5 && missSquared > (0.3 * leg) ** 2
    if (hold && last3D) foot.plant3D = { x: last3D.x, y: anchor.y, z: last3D.z }
    else if (!length || (!foot.down && down) || !feet.tick || stale) foot.plant3D = expected3D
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
    const pitch =
      hold && last3D
        ? slope + clamp((last3D.y - (floor ?? anchor.y) - bind[13]!) / (0.19 * leg), 0, 0.32)
        : slope + roll * weight
    // The rounded heel meets the floor closer to the ankle at the steeper walking angle.
    const edge = (!hold && roll < 0 ? -0.012 - 0.048 * run : 0.19) * leg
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
    if (last3D) {
      if (missSquared > (0.1 * leg) ** 2 || forward.x * direction.x + forward.z * direction.z < 0.99)
        shortenStep(target, hip, span, (floor ?? anchor.y) - anchor.y, leg)
      const travel = leg * (hold ? 0.15 : 0.12 + 0.12 * run)
      if (approachLanding(target, last3D, travel, leg, down)) foot.down = false
    }
    const square = span * span - (target.x - hip.x) ** 2 - (target.z - hip.z) ** 2
    limits.push(target.y + Math.sqrt(square > 0 ? square : 0) - hip.y)
    return () => {
      frame.limb('Leg', 'foot', side, target, { x: 0, y: 0, z: 1 })
      frame.reset(ankle)
      frame.rotate(ankle, 'x', pitch * (1 - air) + 0.68 * air)
    }
  }
  // Give the landing foot time to catch up before the other foot leaves the ground.
  const leftFirst = cycle.phase - Math.floor(cycle.phase) < 0.5
  const landing = step(leftFirst ? 'Left' : 'Right')
  const hold = !!landing && !run && !air && !(leftFirst ? feet.left : feet.right).down
  const trailing = step(leftFirst ? 'Right' : 'Left', hold)
  const limit = ceiling(limits[0] ?? leg, limits[1] ?? leg, 0.06 * leg)
  frame.move(1, clamp(ceiling(0, limit, 0.03 * leg), -0.29 * leg, 0))
  landing?.()
  trailing?.()
}
