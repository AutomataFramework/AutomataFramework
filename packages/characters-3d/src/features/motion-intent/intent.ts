import { trait, type Vector3D } from '@automataframework/core'
import type { Quaternion3D } from '@automataframework/3d/scene'

export type MotionAction3D = 'wave' | 'reach' | 'point' | 'guard' | 'recoil' | 'balance' | 'fall' | 'recover'
export type GroundQuery3D = (point: Vector3D) => number | null
export type Finger3D = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky'
export type Sides3D = { left: number; right: number }
export type HandIntent3D = {
  target3D?: Vector3D
  orientation3D?: Quaternion3D
  grip: number
  /** Curl from 0 to 1. Unnamed fingers follow grip. */
  fingers?: Partial<Record<Finger3D, number>>
  /** From -1 together to 1 fanned. */
  spread?: number
}
export type FaceIntent3D = {
  blink: number
  brows: number
  mouth: number
  gaze: { x: number; y: number }
  /** From 0 open to 1 closed. Defaults to blink. */
  lids?: Sides3D
  /** From -1 lowered to 1 raised. Defaults to brows. */
  browLift?: Sides3D
  /** Share of gaze taken by the eyes, from 0 (default) to 1. */
  eyeLead?: number
}
export type MotionIntent3D = {
  position3D: Vector3D
  facing3D: Vector3D
  travel3D: Vector3D
  speed: number
  phase: number
  idle: number
  breath: number
  shift: number
  lean: number
  crouch: number
  react: number
  lookAt3D?: Vector3D
  left: HandIntent3D
  right: HandIntent3D
  face: FaceIntent3D
  action?: { kind: MotionAction3D; progress: number }
}
const restFace = () => ({ blink: 0, brows: 0, mouth: 0, gaze: { x: 0, y: 0 } })
export function restIntent3D(): MotionIntent3D {
  return {
    position3D: { x: 0, y: 0, z: 0 },
    facing3D: { x: 0, y: 0, z: 1 },
    travel3D: { x: 0, y: 0, z: 1 },
    speed: 0,
    phase: 0,
    idle: 1,
    breath: 1,
    shift: 0,
    lean: 0,
    crouch: 0,
    react: 0,
    left: { grip: 0 },
    right: { grip: 0 },
    face: restFace(),
  }
}
function foot() {
  return { down: false, plant3D: { x: 0, y: 0, z: 0 } }
}
export function restFeet3D() {
  const face = {
    ...restFace(),
    eyeGaze: { x: 0, y: 0 },
    lids: { left: 0, right: 0 },
    browLift: { left: 0, right: 0 },
  }
  return { tick: 0, left: foot(), right: foot(), face }
}
export type MotionFeet3D = ReturnType<typeof restFeet3D>
export const motion3D = trait('motion3D', () => ({ intent: restIntent3D(), feet: restFeet3D() }))
