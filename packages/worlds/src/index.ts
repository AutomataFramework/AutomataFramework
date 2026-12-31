import { brainLinks3D } from './agents/links.ts'
export { sees, hears, senseFacts } from './agents/senses.ts'
export { registerWalkAction3D } from './agents/walk.ts'
import type { LinkCheck } from '@automataframework/core'
import { areaLinks3D } from './play/links.ts'

export { toMap2D, fromMap2D } from './agents/plane.ts'
export type { MapPlane } from './agents/plane.ts'
export { createPathMap3D, nextPlace } from './agents/paths.ts'
export type { PathMap3D, NextPlace } from './agents/paths.ts'
export { steer } from './agents/steer/steer.ts'
export type { Steered, Round } from './agents/steer/planes.ts'
export { createWalker, walkerFor, settleWalker } from './agents/walker.ts'
export type { Walker3D } from './agents/walker.ts'
export { updateMap3D, pinMap3D, mapPlace } from './agents/maps.ts'

export { createSectorOcclusionIndex, sectorSoundOcclusion, type SectorOcclusionIndex } from './occlusion/index.ts'

import { environmentKind3D } from './environment/schema.ts'
import { environmentCheck3D } from './environment/check.ts'
export { craftPiece, type CraftedPiece } from './environment/craft.ts'
export { environment, environmentSchema, type Environment } from './environment/schema.ts'
export { compileEnvironment } from './environment/compile.ts'
/** Registers environment content for world modules. */
export const worldKinds = { environment3D: environmentKind3D }
export { worldComponents, fairGrow, type Area } from './environment/area.ts'
/** Checks links among environments, brains and areas. */
export const worldLinks: readonly LinkCheck[] = Object.freeze([environmentCheck3D, brainLinks3D, areaLinks3D])
export { breakPiece3D, detachPart3D } from './play/detach.ts'
export { worldQuestions } from './agents/questions.ts'
export { readBuiltWorld, type BuiltWorld } from './play/read.ts'
export { loadEnvironment, crossPortal, environmentLoader } from './play/load.ts'
export { landingFeelEntries } from './landing/landing.ts'

export {
  readNavigation,
  type LinkType,
  type NavigationRoutes,
  type PathFlags,
  type PathStep,
} from './navigation/links.ts'
export { findPath } from './navigation/search.ts'
