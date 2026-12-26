import type { Vector3D } from '@automataframework/core'
import type { Sector } from '@automataframework/3d/scene'

export type SurfaceSpan3D = {
  id: string
  owner: number
  region: string
  material: string
  condition: NonNullable<Sector['surfaces']['floor']['condition']>
  points: Vector3D[]
  normal: Vector3D
  uv: number[]
}
