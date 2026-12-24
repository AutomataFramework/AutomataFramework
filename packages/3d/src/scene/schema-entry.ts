export { scene3D, sceneKind3D, type Scene3D, type SceneObject3D, type SceneChange3D } from './schema.ts'
import { sceneKinds3D as scenes } from './schema.ts'
import { prop3D } from './prop.ts'
import { blueprint3D } from '../blueprints/schema.ts'
export { prop3D, type PropFile3D } from './prop.ts'
export * from '../blueprints/schema.ts'
import { material3D } from '../materials/material.ts'
import { shader } from '../materials/shader.ts'
export { material3D, shader }
export { shaderKind, type ShaderFile } from '../materials/shader.ts'
export { lightSchema3D, type Light3D } from '../materials/light.ts'
export type { Material3D, PhysicalMaterial3D, RetroMaterial3D } from '../materials/material.ts'
export type { LinearColour3D } from '../materials/colour.ts'
export const sceneKinds3D = { ...scenes, prop3D, blueprint3D, material3D, shader }
