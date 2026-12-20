import { brainLinks3D } from './features/brains-3d/links.ts'
export { sees3D, hears3D, senseFacts3D } from './features/brains-3d/senses.ts'
export { registerWalkAction3D } from './features/brains-3d/walk.ts'
import type { LinkCheck } from '@automataframework/core'
import { areaLinks3D } from './features/area-schema/links.ts'

export { toMap2D, fromMap2D } from './features/map-plane/plane.ts'
export type { MapPlane } from './features/map-plane/plane.ts'
export { createPathMap3D, nextPlace3D } from './features/paths-3d/paths.ts'
export type { PathMap3D, NextPlace3D } from './features/paths-3d/paths.ts'
export { createWalker3D, walkerFor3D, settleWalker3D } from './features/walker-3d/walker.ts'
export type { Walker3D } from './features/walker-3d/walker.ts'
export { updateMap3D, pinMap3D, mapPlace3D } from './features/maps-3d/maps.ts'

import { environmentSchema3D } from './features/environment-schema/schema.ts'
import { environmentCheck3D } from './features/environment-check/check.ts'
export { craftPiece3D, type CraftedPiece3D } from './features/solid-parts/craft.ts'
export { environment3D, environmentSchema3D, type Environment3D } from './features/environment-schema/schema.ts'
export { compileEnvironment3D } from './features/environment-compile/compile.ts'
export const worldKinds3D = { environment3D: environmentSchema3D }
export { worldComponents3D, fairGrow3D, type Area3D } from './features/area-schema/area.ts'
export const worldLinks3D: readonly LinkCheck[] = [environmentCheck3D, brainLinks3D, areaLinks3D]
export { worldQuestions3D } from './features/world-questions/questions.ts'
export { readBuiltWorld3D, type BuiltWorld3D } from './features/built-world/read.ts'
