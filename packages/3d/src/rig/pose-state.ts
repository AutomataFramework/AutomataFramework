import type { Spring, Vector3D } from '@automataframework/core'
import type { Quaternion } from '../geometry/matrix.ts'

export type PoseWeight = Spring & { previousTarget?: number }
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
  feet?: Record<number, PoseWeight>
  plants?: Record<number, Plant3D>
  look?: PoseWeight
  lookAt3D?: Vector3D
  arms: Record<
    string,
    { weight: PoseWeight; reach: NonNullable<PoseIntent['reach']>; grip: PoseWeight; turn?: Quaternion }
  >
}
