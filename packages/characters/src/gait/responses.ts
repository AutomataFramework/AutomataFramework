import { secondsFromTicks, type SecondOrderState, type SecondOrderState2D } from '@automataframework/core'
import type { MotionFeet } from './motion-intent.ts'

export const eyeSteps = 4
export const eyeSeconds = secondsFromTicks(1) / eyeSteps
export const eyes = { frequency: 12, dampingRatio: 0.95, initialResponse: 0.5 }
export const headGaze = { frequency: 3.5, dampingRatio: 0.85, initialResponse: 0 }
export const expression = { frequency: 5, dampingRatio: 0.9, initialResponse: 0 }
export const gaitIntent = { frequency: 5, dampingRatio: 0.85, initialResponse: 0 }

export type ExpressionChannel = 'brows' | 'left' | 'right' | 'poseBrows' | 'cheeks' | 'corners'
type FaceResponses = Record<ExpressionChannel, SecondOrderState> & {
  eyes: SecondOrderState2D
  head: SecondOrderState2D
}

export type MotionState = MotionFeet & {
  face: { responses?: FaceResponses }
  posture?: Record<'lean' | 'crouch' | 'shift' | 'react', SecondOrderState>
}
