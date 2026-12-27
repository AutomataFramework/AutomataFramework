import type { Vector3D } from '@automataframework/core'
import { transform, type Matrix4 } from '@automataframework/3d/scene'
import type { MotionFeet } from '../gait/motion-intent.ts'

const at = (x: number, y: number, z: number) => ({ x, y, z })

type Landmarks = { eye: Vector3D; lips: Vector3D; skinColor: string }

/**
 * Capsule placements for painted features without lid or jaw joints. Eye x is the distance from the lip centre.
 * @param skin - Skin transform.
 * @param face - Animated facial state.
 */
export function paintedFace(skin: Matrix4, face: MotionFeet['face'], { eye, lips, skinColor }: Landmarks) {
  const parts = []
  for (const side of ['left', 'right'] as const) {
    const amount = face.lids[side]
    if (!amount) continue
    const x = lips.x + (side === 'left' ? eye.x : -eye.x)
    const y = eye.y + 0.012 * (1 - amount)
    parts.push({
      mouth: false,
      position3D: transform(skin, at(x, y, eye.z)),
      scale3D: at(0.054, 0.014 * amount, 0.016),
      color: skinColor,
    })
    parts.push({
      mouth: false,
      position3D: transform(skin, at(x, y - 0.008 * amount, eye.z + 0.008)),
      scale3D: at(0.045, 0.0018, 0.004),
      color: '#4c2b24',
    })
  }
  if (!face.mouth) return parts
  const cavity = { position3D: transform(skin, lips), mouth: true }
  const width = 0.05 - face.round * 0.014
  parts.push({ ...cavity, scale3D: at(width, 0.016 * face.jawDrop, 0.018), color: '#9e564a' })
  parts.push({ ...cavity, scale3D: at(width - 0.01, 0.012 * face.jawDrop, 0.021), color: '#69383b' })
  return parts
}
