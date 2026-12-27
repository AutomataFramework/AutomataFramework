export {
  prefab,
  prefabKind,
  type Prefab,
  scene3D,
  sceneKind3D,
  type Scene3D,
  type SceneObject,
  type SceneChange3D,
} from './schema.ts'
import { sceneKinds as scenes } from './schema.ts'
import { prop } from './prop.ts'
import { blueprint } from '../blueprints/schema.ts'
export { prop, type PropFile } from './prop.ts'
export * from '../blueprints/schema.ts'
import { material } from '../materials/material.ts'
export { material }
export { lightSchema, type Light } from '../materials/light.ts'
export type { Material, PhysicalMaterial, RetroMaterial } from '../materials/material.ts'
export type { LinearColour } from '../materials/colour.ts'
import { look, atmosphere } from '../appearance/schema.ts'
/** Lists content kinds for scenes and their dependencies. */
export const sceneKinds = {
  ...scenes,
  look3D: look,
  atmosphere3D: atmosphere,
  prop3D: prop,
  blueprint3D: blueprint,
  material3D: material,
}
