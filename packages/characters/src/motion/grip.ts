import { add3D, cross, dot, length3D, normalize3D, scale3D, subtract3D, type Vector3D } from '@automataframework/core'
import type { PoseLayer } from '@automataframework/3d/scene'
import { frame3D, type Frame3D } from '../gait/frame.ts'
import type { ConvexSupport } from '../gait/motion-intent.ts'
import { fingers, palmNormal } from './hands.ts'

const reached = (distance: number) => distance >= 0 && distance <= 0.0005
export function socket(frame: Frame3D, hand: 'left' | 'right') {
  const left = hand === 'left'
  const suffix = left ? '_l' : '_r'
  const index = frame.place('index_01' + suffix)
  const pinky = frame.place('pinky_01' + suffix)
  const span = subtract3D(index, pinky)
  const normal = scale3D(palmNormal(frame, left ? 'Left' : 'Right', suffix), left ? 1 : -1)
  const across = normalize3D(span)
  const along = cross(normal, across)
  const center = add3D(scale3D(add3D(index, pinky), 0.5), scale3D(normal, length3D(span) * 0.55))
  function direction(ray: Vector3D) {
    return normalize3D({ x: dot(ray, across), y: dot(ray, along), z: dot(ray, normal) })
  }
  return { center, direction, suffix }
}

/**
 * Curls the fingers around a prop centred half a palm width above the knuckles.
 * Apply to an open hand. Unreachable pads keep their closest pose.
 * @param hand - Hand that holds the prop.
 * @param prop - Radial distances at the prop midpoint. X points to the index finger, Z out of the palm.
 */
export function gripPose(hand: 'left' | 'right', prop: ConvexSupport): PoseLayer {
  return (local, rig) => {
    const frame = frame3D(local, rig, { x: 0, y: 0, z: 0 }, 0)
    const suffix = hand === 'left' ? '_l' : '_r'
    if (!frame.has('pinky_01' + suffix) || !frame.has('index_01' + suffix)) return
    const { center, direction } = socket(frame, hand)
    for (const finger of fingers) {
      const joints = [3, 2, 1].map((number) => finger + '_0' + number + suffix)
      if (!joints.every(frame.has)) continue
      const tip = joints[0]!
      const pad = scale3D(rig.joints.find((joint) => joint.name === tip)!.position3D, 0.7)
      const place = () => frame.place(tip, pad)
      function gap(point = place()) {
        const ray = subtract3D(point, center)
        return length3D(ray) - prop.reach(direction(ray), 0.5)
      }
      // The radial distance gradient also lets a pad that starts inside back out.
      let distance = gap()
      for (let pass = 0; pass < 32 && !reached(distance); pass++) {
        const before = distance
        for (const joint of joints) {
          const point = place()
          const slope = (key: keyof Vector3D) =>
            gap({ ...point, [key]: point[key] + 0.00001 }) - gap({ ...point, [key]: point[key] - 0.00001 })
          const normal = { x: slope('x'), y: slope('y'), z: slope('z') }
          const axis = cross(subtract3D(point, frame.place(joint)), normal)
          if (!length3D(axis)) continue
          const turn = normalize3D(axis)
          let angle = distance < 0 ? 0.16 : -0.16
          const start = local.rotations.slice()
          for (let step = 0; step < 14; step++) {
            frame.rotateAround(joint, turn, angle)
            const next = gap()
            if (distance < 0 ? next > distance : next >= 0 && next < distance) {
              distance = next
              break
            }
            local.rotations = start.slice()
            angle *= 0.5
          }
          if (reached(distance)) break
        }
        if (distance === before) break
      }
    }
  }
}
