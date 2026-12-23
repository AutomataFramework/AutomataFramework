import type { Spring, Vector3D } from '@automataframework/core'
import { compose3D, multiply3D, type Matrix4, type Quaternion3D } from '../geometry/matrix.ts'
export type PoseIntent3D = {
  stance: 'stand' | 'walk'
  velocity3D?: Vector3D
  lookAt3D?: Vector3D
  reach?: { hand: 'left' | 'right'; target3D: Vector3D; grip3D?: Quaternion3D }
}
export type PoseSolverSettings3D = { hipDropMost?: number; ankleHeight?: number; strideLength?: number }
export type Plant3D = { target3D: Vector3D; normal3D: Vector3D }
export type PoseSolverState3D = {
  phase: number
  previous3D?: Vector3D
  feet?: Record<number, Spring>
  plants?: Record<number, Plant3D>
  look?: Spring
  lookAt3D?: Vector3D
  arms: Record<string, { weight: Spring; reach: NonNullable<PoseIntent3D['reach']>; grip: Spring; turn?: Quaternion3D }>
}
export function createPoseSolver3D(): PoseSolverState3D {
  return { phase: 0, arms: {} }
}
export type Chain = [number, number, number]
export type Frame = {
  parent: (index: number) => number
  world: (index: number) => Matrix4
  turn: (index: number, rotation: Quaternion3D, weight: number) => void
  bones: (chain: Chain, changes: { upper: Quaternion3D; lower: Quaternion3D }, weight: number) => void
}
export function vector(values: ArrayLike<number>, start = 12) {
  return { x: values[start]!, y: values[start + 1]!, z: values[start + 2]! }
}
export function product(a: Quaternion3D, b: Quaternion3D) {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  }
}
export function inverse({ x, y, z, w }: Quaternion3D) {
  return { x: -x, y: -y, z: -z, w }
}
export function append(parent: Matrix4, position: Vector3D, rotation: Quaternion3D, scale: Vector3D) {
  return multiply3D(parent, compose3D(position, rotation, scale))
}
