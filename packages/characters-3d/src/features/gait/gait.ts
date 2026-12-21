import { arcCosine, angleOf, clamp, length3D, subtract3D, sine, normalize3D } from '@automataframework/core'
import { transform3D } from '@automataframework/3d/scene'
import type { MotionFeet3D, MotionIntent3D, GroundQuery3D } from '../motion-intent/intent.ts'
import type { Frame3D } from './frame.ts'

export function gait(frame: Frame3D, intent: MotionIntent3D, feet: MotionFeet3D, ground: GroundQuery3D) {
  const run = clamp((intent.speed - 1.6) / 2, 0, 1)
  const stance = 0.6 - 0.22 * run
  const stride = clamp(intent.speed * (1 - 0.32 * run), 0, 2.1)
  const direction = normalize3D(intent.travel3D)
  let drop = 0
  function step(side: string, foot: MotionFeet3D['left'], offset: number) {
    const ankle = 'foot' + side,
      bind = frame.bind(ankle)
    const phase = intent.phase + offset - Math.floor(intent.phase + offset)
    const down = !stride || phase < stance
    const anchor = transform3D(frame.root, { x: bind[12]!, y: 0, z: bind[14]! })
    const swing = down ? 0 : (phase - stance) / (1 - stance)
    const lead = (stance / 2 + (1 - stance) * (1 - swing)) * stride
    const end = { x: anchor.x + direction.x * lead, y: anchor.y, z: anchor.z + direction.z * lead }
    if (!stride || (!foot.down && down) || !feet.tick) {
      const advance = down ? (stance / 2 - phase) * stride : 0
      foot.plant3D = { x: anchor.x + direction.x * advance, y: anchor.y, z: anchor.z + direction.z * advance }
    }
    const mix = swing * swing * (3 - 2 * swing)
    const plant = foot.plant3D
    const target = { x: plant.x + (end.x - plant.x) * mix, y: anchor.y, z: plant.z + (end.z - plant.z) * mix }
    const floor = ground(target)
    foot.down = down && floor !== null
    if (floor === null) return
    target.y = floor + bind[13]! + sine(swing * arcCosine(-1)) * (0.12 + 0.13 * run)
    const hip = frame.place('upperLeg' + side),
      knee = frame.place('lowerLeg' + side)
    const reach = length3D(subtract3D(hip, knee)) + length3D(subtract3D(knee, frame.place(ankle)))
    const square = reach * reach - (target.x - hip.x) ** 2 - (target.z - hip.z) ** 2
    const limit = target.y + Math.sqrt(square > 0 ? square : 0) - hip.y - 0.002
    if (limit < drop) drop = limit
    return () => {
      const orientation = frame.limb('Leg', 'foot', side, target, { x: 0, y: 0, z: 1 })
      frame.set(ankle, orientation)
      const toes = frame.place('toes' + side)
      const ahead = ground(toes)
      if (ahead !== null) {
        const rise = ahead - floor
        if (rise > -0.06 && rise < 0.06) frame.rotate(ankle, 'x', -angleOf(rise, length3D(subtract3D(toes, target))))
      }
    }
  }
  const left = step('Left', feet.left, 0),
    right = step('Right', feet.right, 0.5)
  frame.move(1, clamp(drop, -0.42, 0))
  left?.()
  right?.()
}
