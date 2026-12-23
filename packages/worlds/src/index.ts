import { brainLinks3D } from './agents/links.ts'
export { sees3D, hears3D, senseFacts3D } from './agents/senses.ts'
export { registerWalkAction3D } from './agents/walk.ts'
import type { LinkCheck } from '@automataframework/core'
import { areaLinks3D } from './play/links.ts'

export { toMap2D, fromMap2D } from './agents/plane.ts'
export type { MapPlane } from './agents/plane.ts'
export { createPathMap3D, nextPlace3D } from './agents/paths.ts'
export type { PathMap3D, NextPlace3D } from './agents/paths.ts'
export { createWalker3D, walkerFor3D, settleWalker3D } from './agents/walker.ts'
export type { Walker3D } from './agents/walker.ts'
export { updateMap3D, pinMap3D, mapPlace3D } from './agents/maps.ts'

import { environmentSchema3D } from './environment/schema.ts'
import { environmentCheck3D } from './environment/check.ts'
export { craftPiece3D, type CraftedPiece3D } from './environment/craft.ts'
export { environment3D, environmentSchema3D, type Environment3D } from './environment/schema.ts'
export { compileEnvironment3D } from './environment/compile.ts'
export const worldKinds3D = { environment3D: environmentSchema3D }
export { worldComponents3D, fairGrow3D, type Area3D } from './play/area.ts'
export const worldLinks3D: readonly LinkCheck[] = Object.freeze([environmentCheck3D, brainLinks3D, areaLinks3D])
export { worldQuestions3D } from './play/questions.ts'
export { readBuiltWorld3D, type BuiltWorld3D } from './play/read.ts'
