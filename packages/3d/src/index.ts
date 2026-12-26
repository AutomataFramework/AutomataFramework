export { selectDetail3D, detailAssets3D, boxEdges3D } from './built-scene/card.ts'
export { addImpostor3D, addModel3D } from './draw/models.ts'
export * from './module/index.ts'
export {
  material3D,
  lightSchema3D,
  type Light3D,
  type Material3D,
  type PhysicalMaterial3D,
  type RetroMaterial3D,
  type LinearColour3D,
} from './scene/schema-entry.ts'

export * from './draw/index.ts'
export type { Placement3D, DrawLight3D, Surface3D } from './surfaces/surfaces.ts'
export type { StencilState3D } from './materials/material.ts'
export type {
  InstanceUniforms3D,
  Targets3D,
  Geometry3D,
  GeometryDescription3D,
  TextureSource3D,
  Texture3D,
} from './geometry/batches.ts'
export * from './geometry/rows.ts'
export * from './draw/list.ts'
export type { FrameHooks3D } from './stage/listener.ts'
export type { Projected3D } from './cameras/camera.ts'
export { listenFromShot3D } from './stage/listener.ts'
export { materialTextures3D, loadMaterialPictures3D } from './look/textures.ts'
export { drawLandingMark3D } from './draw/landing.ts'
export { drawPuff3D } from './draw/puff.ts'
export { figureCloth3D, type FigureCloth3D } from './figure-draw/cloth.ts'
export {
  drawFigure3D,
  type FigurePose3D,
  type FigureOptions3D,
  type Colour3D,
  figureTextureCache3D,
} from './figure-draw/submit.ts'
export * from './draw/beautify.ts'
export type { FadedFrame3D } from './geometry/batches.ts'
export { readBuiltScene3D } from './built-scene/read.ts'
export { readLightField3D, irradianceAt3D, harmonics3D, type LightField3D } from './light/field.ts'
export { surfaceMaterial3D, surfaceMaterials3D } from './built-scene/material.ts'
export * from './look/appearance-settings.ts'
export * from './look/grade.ts'
export * from './figure-draw/index.ts'
export { derived3D, own3D, dispose3D, type Lifetime3D } from './geometry/lifetime.ts'
export { loadScene3D } from './scene-loading/load.ts'
export {
  animation3D,
  type AnimationFile3D,
  type BlendSpace3D,
  type SkeletonModifier3D,
  type ModifierTarget3D,
  playAnimation3D,
  setAnimation3D,
  clipMarker3D,
} from '@automataframework/core'
export {
  type Effector3D,
  type EffectorShape3D,
  setEffector3D,
  addEffectorEffect3D,
  type Interact3D,
} from '@automataframework/core'

export { blendWeights3D } from './animation/blend.ts'
export * from './primitives/meshes.ts'
export * from './primitives/rays.ts'
export { editorRay3D } from './picking/editor.ts'
export * from './editor/gizmos.ts'
