import { length2D, scale2D, stepSecondOrder2D, type Vector2D } from '@automataframework/core'

export type SteerState = { acceleration2D: Vector2D; previousTarget2D: Vector2D }
export function steerState(): SteerState {
  return { acceleration2D: { x: 0, y: 0 }, previousTarget2D: { x: 0, y: 0 } }
}
type SteerSupport = { supported: boolean; recent: boolean }
type SteerRules = {
  dynamics: 'linear' | 'secondOrder'
  responseFrequency: number
  dampingRatio: number
  airSteer: number
  groundedDampingMultiplier: number
  groundedInitialResponse: number
  airDampingMultiplier: number
  groundFriction: number
  airFriction: number
  acceleration: number
  deceleration: number
  airDeceleration: number
}

export function steeringResponse(rules: SteerRules, recent: boolean) {
  return {
    frequency: rules.responseFrequency * (recent ? 1 : rules.airSteer),
    dampingRatio: recent
      ? rules.dampingRatio * rules.groundedDampingMultiplier
      : Math.max(0.7, rules.dampingRatio * rules.airDampingMultiplier),
    initialResponse: recent ? rules.groundedInitialResponse : 0,
  }
}

export function steerPlanar(
  velocity2D: Vector2D,
  wish2D: Vector2D,
  { supported, recent }: SteerSupport,
  rules: SteerRules,
  state: SteerState,
  seconds: number,
) {
  const target = length2D(wish2D)
  function friction(current: Vector2D) {
    const speed = length2D(current)
    if (!target || speed <= target) return current
    const rate = supported ? rules.groundFriction : rules.airFriction
    return scale2D(current, Math.max(target / speed, 1 - rate * seconds))
  }
  if (rules.dynamics === 'secondOrder' && target) {
    const next = stepSecondOrder2D(
      {
        value2D: velocity2D,
        velocity2D: state.acceleration2D,
        previousTarget2D: state.previousTarget2D,
      },
      wish2D,
      steeringResponse(rules, recent),
      seconds,
    )
    return {
      velocity2D: friction(next.value2D),
      state: { acceleration2D: next.velocity2D, previousTarget2D: next.previousTarget2D },
    }
  }
  const current = friction(velocity2D)
  const linear = (target ? rules.acceleration : rules.deceleration) * (supported ? 1 : rules.airSteer)
  const rate = rules.dynamics === 'linear' ? linear : supported ? rules.deceleration : rules.airDeceleration
  const x = wish2D.x - current.x,
    y = wish2D.y - current.y
  const distance = Math.sqrt(x * x + y * y)
  const share = distance ? Math.min(1, (rate * seconds) / distance) : 0
  return { velocity2D: { x: current.x + x * share, y: current.y + y * share }, state: steerState() }
}
