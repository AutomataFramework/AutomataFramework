import type { PoseSolverState } from '../rig/pose-state.ts'
export type { PoseSolverState, PoseSolverSettings, PoseIntent, Plant3D } from '../rig/pose-state.ts'
import type { Vector3D } from '@automataframework/core'
import { compose, multiply, type Matrix4, type Quaternion } from '../geometry/matrix.ts'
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
