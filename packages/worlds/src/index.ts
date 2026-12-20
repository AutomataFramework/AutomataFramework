import type { LinkCheck } from '@automataframework/core'
import type { ZodType } from 'zod'

export { toMap2D, fromMap2D } from './features/map-plane/plane.ts'
export type { MapPlane } from './features/map-plane/plane.ts'
export { createPathMap3D, nextPlace3D } from './features/paths-3d/paths.ts'
export type { PathMap3D, NextPlace3D } from './features/paths-3d/paths.ts'
export { updateMap3D, pinMap3D, mapPlace3D } from './features/maps-3d/maps.ts'

export const worldKinds3D: Record<string, ZodType> = {}
export const worldComponents3D: Record<string, ZodType> = {}
export const worldLinks3D: readonly LinkCheck[] = []
