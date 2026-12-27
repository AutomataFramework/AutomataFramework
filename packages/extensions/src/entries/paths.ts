import type { Extension } from '@automataframework/core'
import { pathsKind } from '../paths/schema.ts'
import { actions } from '../paths/actions.ts'
import { check } from '../brains/check.ts'
export * from '../paths/schema.ts'
export * from '../paths/search.ts'
export * from '../paths/grid.ts'
export { graphNeighbours } from '../paths/graph.ts'
export type { Graph } from '../paths/graph.ts'
export * from '../paths/map.ts'
export { createWalk, requestRoute, followRoute2D } from '../paths/walk.ts'
export type { Walk } from '../paths/walk.ts'
/** Adds route planning and path blockers. */
export const paths: Extension = { check, name: 'paths', prefixes: ['paths.'], kinds: { paths: pathsKind }, actions }
