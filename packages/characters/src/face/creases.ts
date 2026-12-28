import { clamp, cosine, multiplyQuaternions, sine, type Quaternion, type Vector3D } from '@automataframework/core'
import { transform, type Matrix4 } from '@automataframework/3d/scene'
import type { FacePose } from '../gait/motion-intent.ts'

export type Landmarks = { eye: Vector3D; lips: Vector3D; skinColor: string }

function shade(skin: string, amount: number) {
  return skin.replace(/[\da-f]{2}/gi, (channel) =>
    Math.floor(parseInt(channel, 16) * (1 - amount) + 0.5)
      .toString(16)
      .padStart(2, '0'),
  )
}

export function creases(skin: Matrix4, rotation: Quaternion, pose: FacePose, { eye, lips, skinColor }: Landmarks) {
  const parts = []
  const span = eye.y - lips.y
  for (const sign of [-1, 1]) {
    const stroke = (
      across: number,
      above: number,
      depth: number,
      width: number,
      height: number,
      tilt: number,
      color: string,
      mouth = false,
    ) => ({
      mouth,
      position3D: transform(skin, { x: lips.x + sign * across, y: lips.y + above, z: depth }),
      scale3D: { x: width, y: height, z: 0.004 },
      rotation3D: multiplyQuaternions(rotation, { x: 0, y: 0, z: sign * sine(tilt / 2), w: cosine(tilt / 2) }),
      color,
    })
    const folds = [
      { strength: clamp(-pose.brows), x: eye.x * 0.22, y: span * 1.28, z: lips.z, tilt: -0.18 },
      { strength: clamp(pose.cheeks), x: eye.x * 0.75, y: span * 0.24, z: lips.z, tilt: 0.42 },
    ]
    for (const { strength, x, y, z, tilt } of folds) {
      if (!strength) continue
      const height = span * 0.23 * strength
      parts.push(stroke(x, y, z, 0.003, height, tilt, shade(skinColor, 0.42 * strength)))
      parts.push(stroke(x + 0.003, y, z + 0.002 * strength, 0.004, height, tilt, skinColor))
    }
    if (pose.brows)
      parts.push(stroke(eye.x, span * 1.37 + pose.brows * 0.012, eye.z, eye.x, 0.003, pose.brows * -0.4, '#4c2b24'))
    if (pose.corners)
      parts.push(stroke(eye.x * 0.48, pose.corners * 0.006, lips.z, 0.024, 0.002, pose.corners * 0.55, '#843f39', true))
  }
  return parts
}
