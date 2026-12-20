import type { LinkCheck } from '@automataframework/core'
import type { ZodType } from 'zod'

export * from './features/map-plane/plane.ts'
export * from './features/paths-3d/paths.ts'
export * from './features/maps-3d/maps.ts'

export const worldKinds3D: Record<string, ZodType> = {}
export const worldComponents3D: Record<string, ZodType> = {}
export const worldLinks3D: readonly LinkCheck[] = []
