import { clamp, secondsFromTicks, trait, type Vector3D } from '@automataframework/core'
import type { Quaternion3D } from '@automataframework/3d/scene'

export type MotionAction3D = 'wave' | 'reach' | 'point' | 'guard' | 'recoil' | 'balance' | 'fall' | 'recover'
export type GroundQuery3D = (point: Vector3D) => number | null
export type Finger3D = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky'
export type Sides3D = { left: number; right: number }
export type HandIntent3D = {
  strength?: number
  target3D?: Vector3D
  orientation3D?: Quaternion3D
  grip: number
  /** Curl from 0 to 1. Unnamed fingers follow grip. */
  fingers?: Partial<Record<Finger3D, number>>
  /** From -1 together to 1 fanned. */
  spread?: number
}
export type FaceIntent3D = {
  blinkSeed?: number
  jawDrop?: number
  round?: number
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
  legLength?: number
  jump?: { airborne: boolean; velocityY: number; ticks: number }
  idle: number
  breath: number
  shift: number
  shoulderDrop?: number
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
    left: { grip: 0.19 },
    right: { grip: 0.19 },
    face: restFace(),
  }
}
function foot() {
  return { down: false, plant3D: { x: 0, y: 0, z: 0 } }
}
export function restFeet3D() {
  const face = {
    ...restFace(),
    jawDrop: 0,
    round: 0,
    eyeGaze: { x: 0, y: 0 },
    lids: { left: 0, right: 0 },
    browLift: { left: 0, right: 0 },
  }
  return { tick: 0, restPhase: null as number | null, left: foot(), right: foot(), face }
}
export type MotionFeet3D = ReturnType<typeof restFeet3D>
export const motion3D = trait('motion3D', () => ({ intent: restIntent3D(), feet: restFeet3D() }))

export function smoothMotion3D(value: number) {
  const amount = clamp(value)
  return amount * amount * (3 - 2 * amount)
}

export function stride3D(speed: number, legLength: number) {
  const height = legLength * 2.1
  const run = smoothMotion3D((speed / height - 0.91) / 0.72)
  const weight = smoothMotion3D(speed / (0.65 * height))
  return { run, weight, length: speed ? legLength * (0.72 + 0.62 * weight + 0.52 * run) : 0 }
}

/** Advance once per fixed tick, starting at the actor's spawn position. */
export function advanceMotion3D(intent: MotionIntent3D, position: Vector3D, legLength = 0.81) {
  if (!(legLength > 0) || !Number.isFinite(legLength)) throw Error('Use a positive leg length in metres.')
  const x = position.x - intent.position3D.x,
    z = position.z - intent.position3D.z
  const distance = Math.sqrt(x * x + z * z)
  intent.position3D = { x: position.x, y: position.y, z: position.z }
  intent.legLength = legLength
  intent.speed = distance / secondsFromTicks(1)
  if (!distance) return
  intent.travel3D = { x: x / distance, y: 0, z: z / distance }
  const stride = stride3D(intent.speed, legLength)
  intent.phase += distance / stride.length
}

export function jumpMotion3D(intent: MotionIntent3D, grounded: boolean, velocityY: number) {
  const previous = intent.jump
  if (!previous && grounded) return
  const ticks = previous && previous.airborne === !grounded ? previous.ticks + 1 : 0
  if (grounded && ticks >= 22) delete intent.jump
  else intent.jump = { airborne: !grounded, velocityY, ticks }
}
