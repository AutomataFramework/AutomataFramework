import { clamp, type Quaternion, type Vector3D } from '@automataframework/core'
import { creases, type Landmarks } from '../face/creases.ts'
import { iris, faceRotation } from '../face/gaze.ts'
import { transform, type Matrix4 } from '@automataframework/3d/scene'
import type { FacePose, MotionFeet } from '../gait/motion-intent.ts'

const at = (x: number, y: number, z: number) => ({ x, y, z })

/** Named facial expressions. */
export type Expression = 'neutral' | 'joy' | 'anger' | 'sorrow' | 'surprise' | 'fear' | 'disgust'
/** Facial controls for each expression. */
export const expressions: Readonly<Record<Expression, FacePose>> = {
  neutral: { brows: 0, lids: 0, cheeks: 0, corners: 0 },
  joy: { brows: 0.35, lids: 0.35, cheeks: 1, corners: 1 },
  anger: { brows: -1, lids: 0.4, cheeks: 0.1, corners: -0.55 },
  sorrow: { brows: 0.45, lids: 0.3, cheeks: -0.4, corners: -1 },
  surprise: { brows: 1, lids: -1, cheeks: 0, corners: 0.1 },
  fear: { brows: 0.8, lids: -0.8, cheeks: -0.6, corners: -0.65 },
  disgust: { brows: -0.55, lids: 0.55, cheeks: 0.85, corners: -0.75 },
}

/** Blend positive weights in a fixed order. Empty mixes give neutral.
 * @param weights - Relative share of each expression.
 */
export function mixExpressions(weights: Readonly<Partial<Record<Expression, number>>>): FacePose {
  const result = { ...expressions.neutral }
  let total = 0
  for (const name of Object.keys(expressions) as Expression[]) {
    const weight = weights[name] ?? 0
    if (!Number.isFinite(weight) || weight < 0) throw Error('Use finite, nonnegative expression weights.')
    if (!weight) continue
    total += weight
    for (const key of Object.keys(result) as (keyof FacePose)[])
      result[key] += (expressions[name][key] - result[key]) * (weight / total)
  }
  return result
}

/**
 * Capsule placements for painted features without lid or jaw joints. Eye x is the distance from the lip centre.
 * @param skin - Skin transform.
 * @param face - Animated facial state.
 */
export function paintedFace(skin: Matrix4, face: MotionFeet['face'], { eye, lips, skinColor }: Landmarks) {
  const rotation = face.pupil !== undefined || face.pose ? faceRotation(skin) : undefined
  const parts: {
    mouth: boolean
    position3D: ReturnType<typeof transform>
    scale3D: Vector3D
    rotation3D?: Quaternion
    color: string
  }[] = face.pose && rotation ? creases(skin, rotation, face.pose, { eye, lips, skinColor }) : []
  for (const side of ['left', 'right'] as const) {
    const amount = face.lids[side]
    const x = lips.x + (side === 'left' ? eye.x : -eye.x)
    if (rotation && face.pupil !== undefined && amount < 1) {
      const opening = (1 - amount) * (0.01 - 0.004 * clamp(face.pose?.lids ?? 0, -1, 0))
      parts.push(...iris(skin, rotation, { ...eye, x }, face.eyeGaze, face.pupil, opening))
      if (amount) {
        parts.push({
          mouth: false,
          rotation3D: rotation,
          position3D: transform(skin, at(x, eye.y + opening + 0.0018, eye.z + 0.002)),
          scale3D: at(0.045, 0.0018, 0.004),
          color: '#4c2b24',
        })
      }
      continue
    }
    if (!amount) continue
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
