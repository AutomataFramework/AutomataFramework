import type { Vector3D } from '@automataframework/core'
export type Particle3D = { position: Vector3D; previous: Vector3D; pinned: boolean }
export const scaled3D = ({ x, y, z }: Vector3D, scale: number) => ({ x: x * scale, y: y * scale, z: z * scale })
