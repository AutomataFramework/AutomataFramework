import type { Vector3D } from '@automataframework/core'
export type Wind = (tick: number) => number | Vector3D
export const velocity = (value: number | Vector3D): Vector3D =>
  typeof value === 'number' ? { x: value, y: 0, z: 0 } : value
