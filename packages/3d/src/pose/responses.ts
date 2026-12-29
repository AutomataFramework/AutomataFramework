import { type SecondOrderSettings, type Spring, secondsFromTicks, stepSecondOrder } from '@automataframework/core'

export const footPlant = { frequency: 4.7, dampingRatio: 1, initialResponse: 0 }
export const armReach = { frequency: 4, dampingRatio: 0.9, initialResponse: 0 }
export const headLook = { frequency: 3.5, dampingRatio: 0.85, initialResponse: 0.2 }

export type PoseWeight = Spring & { previousTarget?: number }

export function ease(weight: PoseWeight, on: boolean, response: SecondOrderSettings) {
  const { value, velocity, previousTarget = value } = weight
  const next = stepSecondOrder({ value, velocity, previousTarget }, on ? 1 : 0, response, secondsFromTicks(1))
  Object.assign(weight, next)
  return next.value
}
