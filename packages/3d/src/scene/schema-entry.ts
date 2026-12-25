export {
  prefab3D,
  prefabKind3D,
  type Prefab3D,
  scene3D,
  sceneKind3D,
  type Scene3D,
  type SceneObject3D,
  type SceneChange3D,
} from './schema.ts'
import { sceneKinds3D as scenes } from './schema.ts'
import { prop3D } from './prop.ts'
import { blueprint3D } from '../blueprints/schema.ts'
export { prop3D, type PropFile3D } from './prop.ts'
export * from '../blueprints/schema.ts'
import { material3D } from '../materials/material.ts'
export { material3D }
export { lightSchema3D, type Light3D } from '../materials/light.ts'
export type { Material3D, PhysicalMaterial3D, RetroMaterial3D } from '../materials/material.ts'
export type { LinearColour3D } from '../materials/colour.ts'
import { look3D, atmosphere3D } from '../appearance/schema.ts'
export const sceneKinds3D = { ...scenes, look3D, atmosphere3D, prop3D, blueprint3D, material3D }
