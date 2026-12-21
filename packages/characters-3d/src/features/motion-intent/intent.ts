import { trait, type Vector3D } from '@automataframework/core'
import type { Quaternion3D } from '@automataframework/3d/scene'

export type MotionAction3D = 'wave' | 'reach' | 'point' | 'guard' | 'recoil' | 'balance' | 'fall' | 'recover'
export type GroundQuery3D = (point: Vector3D) => number | null
export type HandIntent3D = { target3D?: Vector3D; orientation3D?: Quaternion3D; grip: number }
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
  face: { blink: number; brows: number; mouth: number; gaze: { x: number; y: number } }
  action?: { kind: MotionAction3D; progress: number }
}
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
    face: { blink: 0, brows: 0, mouth: 0, gaze: { x: 0, y: 0 } },
  }
}
function foot() {
  return { down: false, plant3D: { x: 0, y: 0, z: 0 } }
}
export function restFeet3D() {
  return { tick: 0, left: foot(), right: foot(), face: restIntent3D().face }
}
export type MotionFeet3D = ReturnType<typeof restFeet3D>
export const motion3D = trait('motion3D', () => ({ intent: restIntent3D(), feet: restFeet3D() }))
