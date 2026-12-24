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
export const sceneKinds3D = { ...scenes, prop3D, blueprint3D }
