import type { Spring, Vector3D } from '@automataframework/core'
import { compose, multiply, type Matrix4, type Quaternion } from '../geometry/matrix.ts'
/** Specifies stance, gaze and hand targets for a procedural pose. */
export type PoseIntent = {
  stance: 'stand' | 'walk'
  velocity3D?: Vector3D
  lookAt3D?: Vector3D
  reach?: { hand: 'left' | 'right'; target3D: Vector3D; grip3D?: Quaternion }
}
/** Tunes hip drop, ankle height and stride length. */
export type PoseSolverSettings = { hipDropMost?: number; ankleHeight?: number; strideLength?: number }
export type Plant3D = { target3D: Vector3D; normal3D: Vector3D }
/** Retains pose solver state between updates. */
export type PoseSolverState = {
  phase: number
  previous3D?: Vector3D
  feet?: Record<number, Spring>
  plants?: Record<number, Plant3D>
  look?: Spring
  lookAt3D?: Vector3D
  arms: Record<string, { weight: Spring; reach: NonNullable<PoseIntent['reach']>; grip: Spring; turn?: Quaternion }>
}
/** Creates initial state for the pose solver. */
export function createPoseSolver(): PoseSolverState {
  return { phase: 0, arms: {} }
}
export type Chain = [number, number, number]
export type Frame = {
  parent: (index: number) => number
  world: (index: number) => Matrix4
  turn: (index: number, rotation: Quaternion, weight: number) => void
  bones: (chain: Chain, changes: { upper: Quaternion; lower: Quaternion }, weight: number) => void
}
export function vector(values: ArrayLike<number>, start = 12) {
  return { x: values[start]!, y: values[start + 1]!, z: values[start + 2]! }
}
export function inverse({ x, y, z, w }: Quaternion) {
  return { x: -x, y: -y, z: -z, w }
}
export function append(parent: Matrix4, position: Vector3D, rotation: Quaternion, scale: Vector3D) {
  return multiply(parent, compose(position, rotation, scale))
}
