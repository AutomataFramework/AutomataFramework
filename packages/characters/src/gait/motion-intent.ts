import {
  type ModifierTarget,
  type Quaternion,
  smoothStep,
  clamp,
  secondsFromTicks,
  trait,
  type Vector3D,
} from '@automataframework/core'

/** A convex section measured in metres from the axis, with along in joint spans. */
export type ConvexSupport = {
  readonly joints: readonly [string, string]
  reach(direction3D: Vector3D, along: number): number
}

/** The eyes turn up to maxDegrees (25 by default) before the head follows. */
export type Gaze = { target: ModifierTarget; maxDegrees?: number }

/** Signed controls from -1 to 1. Positive values raise brows, close lids, lift cheeks and turn mouth corners up. */
export type FacePose = { brows: number; lids: number; cheeks: number; corners: number }

/** Names a gesture or movement an actor can perform. */
export type MotionAction = 'wave' | 'reach' | 'point' | 'guard' | 'recoil' | 'balance' | 'fall' | 'recover'
/** Returns ground height at a world position or null when no surface is found. */
export type GroundQuery = (point: Vector3D) => number | null
/** Identifies a finger for hand posing. */
export type Finger = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky'
/** Pairs numeric controls for the left and right sides. */
export type Sides = { left: number; right: number }
/** Specifies how a character should pose a hand. */
export type HandIntent = {
  strength?: number
  target3D?: Vector3D
  orientation3D?: Quaternion
  grip: number
  /** Curl from 0 to 1. Unnamed fingers follow grip. */
  fingers?: Partial<Record<Finger, number>>
  /** From -1 together to 1 fanned. */
  spread?: number
}
/** Specifies the desired facial expression. */
export type FaceIntent = {
  pose?: FacePose
  /** Iris size from 0 to 1. */
  pupil?: number
  blinkSeed?: number
  jawDrop?: number
  round?: number
  blink: number
  brows: number
  mouth: number
  gaze: { x: number; y: number }
  /** From 0 open to 1 closed. Defaults to blink. */
  lids?: Sides
  /** From -1 lowered to 1 raised. Defaults to brows. */
  browLift?: Sides
  /** Share of gaze taken by the eyes, from 0 (default) to 1. */
  eyeLead?: number
}
/** Combines travel, posture and gesture inputs for an actor. */
export type MotionIntent = {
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
  gaze?: Gaze
  left: HandIntent
  right: HandIntent
  face: FaceIntent
  action?: { kind: MotionAction; progress: number }
}
const restFace = (): Pick<FaceIntent, 'blink' | 'brows' | 'mouth' | 'gaze' | 'pose' | 'pupil'> => ({
  blink: 0,
  brows: 0,
  mouth: 0,
  gaze: { x: 0, y: 0 },
})
/** Creates an actor's resting motion intent. */
export function restIntent(): MotionIntent {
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
/** Creates initial foot placement state. */
export function restFeet() {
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
/** Retains foot placement and expression state across poses. */
export type MotionFeet = ReturnType<typeof restFeet>
/**
 * Adds motion intent and foot state to an entity.
 * @param params - Initial field overrides for this trait.
 */
export const motion = trait('motion3D', () => ({ intent: restIntent(), feet: restFeet() }))

/**
 * Clamps a blend fraction and smooths its endpoints.
 * @param value - Fraction to ease.
 */
export function smoothMotion(value: number) {
  const amount = clamp(value)
  return smoothStep(amount)
}

/**
 * Estimates stride length and running weight from body scale and speed.
 * @param speed - Travel speed.
 * @param legLength - Leg length in metres.
 */
export function stride(speed: number, legLength: number) {
  const height = legLength * 2.1
  const run = smoothMotion((speed / height - 0.91) / 0.72)
  const weight = smoothMotion(speed / (0.65 * height))
  return { run, weight, length: speed ? legLength * (0.72 + 0.62 * weight + 0.52 * run) : 0 }
}

/**
 * Advance once per fixed tick, starting at the actor's spawn position.
 * @param intent - Motion state to advance.
 * @param position - Actor's current world position.
 * @param legLength - Leg length in metres.
 */
export function advanceMotion(intent: MotionIntent, position: Vector3D, legLength = 0.81) {
  if (!(legLength > 0) || !Number.isFinite(legLength)) throw Error('Use a positive leg length in metres.')
  const x = position.x - intent.position3D.x,
    z = position.z - intent.position3D.z
  const distance = Math.sqrt(x * x + z * z)
  intent.position3D = { x: position.x, y: position.y, z: position.z }
  intent.legLength = legLength
  intent.speed = distance / secondsFromTicks(1)
  if (!distance) return
  intent.travel3D = { x: x / distance, y: 0, z: z / distance }
  const step = stride(intent.speed, legLength)
  intent.phase += distance / step.length
}

/**
 * Updates airborne motion from ground contact and vertical speed.
 * @param intent - Actor motion to update.
 * @param grounded - Whether the actor has ground contact.
 * @param velocityY - Vertical velocity.
 */
export function jumpMotion(intent: MotionIntent, grounded: boolean, velocityY: number) {
  const previous = intent.jump
  if (!previous && grounded) return
  const ticks = previous && previous.airborne === !grounded ? previous.ticks + 1 : 0
  if (grounded && ticks >= 22) delete intent.jump
  else intent.jump = { airborne: !grounded, velocityY, ticks }
}
