// `@automataframework/physics`: deterministic 3D physics (Rapier) for a game's `update`, saved with the game. Its own
// package, so a 2D game never downloads Rapier. Formats may change.
export { addBox, bodyAt, bodySpeed, loadPhysics, physicsWorld, startPhysics } from './features/world/world.ts'
export { sceneQuery } from './features/query/query.ts'
