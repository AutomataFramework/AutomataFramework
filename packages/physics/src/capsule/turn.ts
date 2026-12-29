import {
  angleOf,
  arcCosine,
  clamp,
  cosine,
  sine,
  stepSecondOrder,
  stepSecondOrderAngle,
  wrapAngle,
  type Vector3D,
} from '@automataframework/core'

const radians = Math.PI / 180
type TurnRules = {
  dynamics: 'linear' | 'secondOrder'
  turnRate: number
  turnFrequency: number
  turnDampingRatio: number
}
type Turn = { turnVelocity: number; turnTarget: number | null }

export function turnFacing(facing: Vector3D, direction: Vector3D, turn: Turn, rules: TurnRules, seconds: number) {
  const { x, z } = direction
  const length = Math.sqrt(x * x + z * z)
  const rate = rules.turnRate * radians
  if (!rate) return { facing, turnVelocity: 0, turnTarget: null }
  if (rules.dynamics === 'linear') {
    if (length <= 0.1) return { facing, turnVelocity: 0, turnTarget: null }
    const angle = angleOf(facing.z * x - facing.x * z || 0, facing.x * x + facing.z * z)
    const step = rate * seconds
    const side = sine(step) * (angle < 0 ? -1 : 1)
    const next =
      Math.abs(angle) <= step
        ? { x: x / length, y: 0, z: z / length }
        : {
            x: facing.x * cosine(step) + facing.z * side,
            y: 0,
            z: facing.z * cosine(step) - facing.x * side,
          }
    return { facing: next, turnVelocity: 0, turnTarget: angleOf(next.x, next.z) }
  }
  const turnTarget = length > 0.1 ? angleOf(x, z) : turn.turnTarget
  if (turnTarget === null) return { facing, turnVelocity: 0, turnTarget: null }
  const next = stepSecondOrderAngle(
    {
      value: angleOf(facing.x, facing.z),
      velocity: clamp(turn.turnVelocity, -rate, rate),
      previousTarget: turn.turnTarget ?? turnTarget,
    },
    turnTarget,
    { frequency: rules.turnFrequency, dampingRatio: rules.turnDampingRatio },
    seconds,
  )
  const settled = Math.abs(wrapAngle(next.value - turnTarget)) < 0.25 * radians && Math.abs(next.velocity) < radians
  const yaw = settled ? turnTarget : next.value
  return {
    facing: { x: sine(yaw), y: 0, z: cosine(yaw) },
    turnVelocity: settled ? 0 : clamp(next.velocity, -rate, rate),
    turnTarget: settled && length <= 0.1 ? null : turnTarget,
  }
}

type LeanRules = { leanFrequency: number; leanDampingRatio: number; leanMost: number; leanShare: number }
export function slopeLean(
  lean: { value: number; velocity: number; previousTarget?: number },
  normal: Vector3D | null,
  recent: boolean,
  rules: LeanRules,
  seconds: number,
) {
  const previousTarget = lean.previousTarget ?? lean.value
  const target = normal
    ? Math.min(rules.leanMost * radians, arcCosine(clamp(normal.y, -1, 1)) * rules.leanShare)
    : recent
      ? previousTarget
      : 0
  return stepSecondOrder(
    { ...lean, previousTarget },
    target,
    { frequency: rules.leanFrequency, dampingRatio: rules.leanDampingRatio },
    seconds,
  )
}
