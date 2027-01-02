export type { UpscaleMode } from './appearance/later/passes.ts'
export { addDecal3D, clearDecals3D, type Decal3D } from './decals/pool.ts'
export { chromaticAberrationFilter } from './lens/filters/aberration.ts'
export { lensFlareFilter } from './lens/filters/flare.ts'
export { addEnvironmentLoaders, type EnvironmentMap } from './environment/loaders.ts'
export { filterEnvironment, type FilteredEnvironment } from './environment/filter.ts'
export { selectDetail, detailAssets, boxEdges } from './built-scene/card.ts'
export { addImpostor, addModel } from './draw/models.ts'
export * from './module/index.ts'
export { createRenderTexture, renderView, releaseView } from './views/texture.ts'
export type { SecondView } from './views/types.ts'
export { mirror, type Mirror } from './scene/placed/mirror.ts'
export { lightVolume, type LightVolume } from './scene/volumes/light.ts'
export { fogVolume, type FogVolume } from './scene/volumes/fog.ts'
export { setClosedBoxes3D } from './light-volumes/closed.ts'
export { material, lightSchema, type Light, type Material, type LinearColour } from './scene/schema-entry.ts'
export * from './draw/index.ts'
export type { Placement, DrawLight, Surface } from './surfaces/surfaces.ts'
export type { StencilState } from './materials/material.ts'
export type {
  InstanceUniforms,
  Targets,
  Geometry,
  GeometryDescription,
  TextureSource,
  Texture,
} from './geometry/batches.ts'
export * from './geometry/rows.ts'
export * from './draw/list.ts'
export {
  createFollowLookCamera,
  stepFollowLookCamera,
  followLookShot,
  followTarget,
  switchFollowLookMode,
  upgradeFollowLookCamera,
  type FollowLookCamera,
  type FollowLookInput,
  createTurntableCamera,
  stepTurntableCamera,
  turntableShot,
  type TurntableCamera,
  type TurntableSettings,
  createOrbitCamera,
  stepOrbitCamera,
  orbitShot,
  updateOrbitCamera,
  createShoulderCamera,
  stepShoulderCamera,
  shoulderShot,
  updateShoulderCamera,
  createFirstPersonCamera,
  stepFirstPersonCamera,
  firstPersonShot,
  firstPersonHiddenRegions,
} from './camera-modes/index.ts'
export type { Projected } from './cameras/camera.ts'
export { listenFromShot, type FrameHooks } from './stage/frame/listener.ts'
export { materialTextures, loadMaterialPictures, loadStockTextures } from './look/textures.ts'
export { drawLandingMark } from './draw/landing.ts'
export { drawPuff } from './draw/puff.ts'
export {
  setFigureOverlay,
  paintFigureOverlay,
  wearGarment,
  type SurfaceOverlay,
} from './figure-draw/overlays/overlays.ts'
export {
  setSecondaryMotion,
  type SecondaryMotion,
  type SecondaryFigure,
  type ClothCollider,
} from './figure-draw/deform/secondary.ts'
export { addFigureDeformer } from './figure-draw/deform/deformers.ts'
export type { FigureDeformer, DeformFrame, DeformPoint } from './figure-draw/deform/types.ts'
export { applyFlexion } from './figure-draw/deform/flexion.ts'
export { setFigureCloth, type FigureClothLattice } from './figure-draw/cloth/lattice.ts'
export {
  clothParticleSchema,
  type ClothParticle,
  figureCloth,
  type FigureCloth,
  type JointCollider,
} from './figure-draw/cloth/binding.ts'
export {
  drawFigure,
  type FigurePose,
  type FigureOptions,
  type Colour,
  figureTextureCache,
} from './figure-draw/submit.ts'
export * from './draw/beautify.ts'
export type { FadedFrame } from './geometry/batches.ts'
export { readBuiltScene } from './built-scene/read.ts'
export { readLightField, irradianceAt, harmonics, type LightField } from './light/field.ts'
export { surfaceMaterial, surfaceMaterials } from './built-scene/material.ts'
export * from './look/appearance-settings.ts'
export { sunDirection } from './sky/clock/sun.ts'
export * from './look/grade.ts'
export * from './figure-draw/index.ts'
export { derived, own, dispose, type Lifetime } from './geometry/lifetime.ts'
export { loadScene } from './scene-loading/load.ts'
export {
  animation3D,
  type AnimationFile3D,
  type BlendSpace,
  type SkeletonModifier,
  type ModifierTarget,
  playAnimation3D,
  setAnimation3D,
  clipMarker3D,
  type Effector3D,
  type EffectorShape3D,
  setEffector3D,
  addEffectorEffect3D,
  type Interact3D,
} from '@automataframework/core'

export { blendWeights } from './animation/blend.ts'
export * from './primitives/meshes.ts'
export * from './primitives/rays.ts'
export { editorRay } from './picking/editor.ts'
export * from './editor/gizmos.ts'
export { addCameraTargetSource, type CameraTargetSource } from './camera-rig/targets/index.ts'
export { setPhysicalPose3D } from './animation/solvers/physical-bone.ts'
