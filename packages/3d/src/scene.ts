export { cutsceneCheck } from './camera-content/links.ts'
export { lookNotes } from './look/notes.ts'
export * from './geometry/index.ts'
export * from './cameras/projection.ts'
export { cell } from './geometry/grid.ts'
export { readGlb, type Model, type Mesh } from './models/model.ts'
export { readModel, readSplats, type Splats } from './models/splats.ts'
export { twoBone } from './geometry/two-bone.ts'
export * from './scene/schema-entry.ts'
export { atmosphereVolume, type AtmosphereVolume } from './scene/volumes/atmosphere.ts'
export { resolveAtmosphere, type AtmosphereOverride } from './atmosphere-views/resolve.ts'
export { physicalEV100 } from './camera-physical/exposure.ts'
export { type PhysicalCamera } from './camera-physical/schema.ts'
export { fogVolume, type FogVolume } from './scene/volumes/fog.ts'
export { lightVolume, type LightVolume } from './scene/volumes/light.ts'
export { lightPortal } from './scene/placed/portal.ts'
export { fracture, mirror, type Mirror, reflectionProbe } from './scene/placed/index.ts'
export { decodeShards, type Shard } from './built-scene/shards.ts'
export { paintedLightStroke } from './scene/paint/strokes.ts'
export * from './scene/resolve-entry.ts'
export { cameraCheck, sceneCameras } from './camera-content/scene.ts'
export { sceneCheck } from './scene/check.ts'
export * from './cameras/options.ts'
export { controls, missingControls } from './cameras/controls.ts'
export * from './cameras/angles-entry.ts'
export { readLook, lookTurns, type LookInput } from './cameras/look.ts'
export { readSkin, type Skin, type SkinModel } from './models/skins.ts'
export { readClips, type RawClip } from './models/clips.ts'
export { humanJoints, type BoneMap, type HumanBone } from './rig/human.ts'
export { boneNames, humanoidBoneNames, type BoneNames } from './rig/names.ts'
export { jointLimit } from './geometry/rows.ts'
export { attachTo, detach, socketPose } from './figure-content/sockets.ts'
export { rig, readRig, remapJoints, type RigJoint, type Rig } from './rig/rig.ts'
export { alignRigs, fitPose, type FitAlignment } from './rig-fit/fit.ts'
export { bindClip, type Clip3D, type ClipTrack } from './rig/clips.ts'
export { modifierLayer } from './animation/modifiers.ts'
export { strideLayer, pose, clips, poseFigure, clipLayer, jointWorld } from './rig/pose.ts'
export type { LocalPose, PoseLayer, ClipLayer } from './rig/pose.ts'
import { figureKinds as figures } from './figure-content/schema.ts'
import { motionKinds3D } from './figure-content/motion.ts'
export { figure, type BoneSocket, type FigureFile } from './figure-content/schema.ts'
export type { PoseFile, ClipFile } from './figure-content/motion.ts'
/** Groups figure and animation content definitions. */
export const figureKinds = { ...figures, ...motionKinds3D }
export { readFigure, loadFigures, type Figure, type Figures } from './figure-content/read.ts'
export { giveFigures, stepFigures, spawnFigure } from './figure-content/play.ts'
export { playClip3D, placeFigure, type FigurePlacement } from './figure-content/play.ts'
export { figureCheck, figureModelProblems } from './figure-content/check.ts'
export {
  createPoseSolver,
  poseSolverLayer,
  type PoseSolverSettings,
  type PoseSolverState,
  type PoseIntent,
} from './pose/solver.ts'
export { cameraSweep, fadeSweep } from './cameras/sweep.ts'
export {
  openPhotoCamera,
  flyPhotoCamera,
  setPhotoCamera,
  type PhotoCamera,
  type PhotoPush,
} from './cameras/photo/photo.ts'
export { springArm, type SpringArm } from './cameras/arm.ts'
export { effects, effectKinds, type EffectFile } from './effects/schema.ts'
export { readEffects, type EffectSettings } from './effects/settings.ts'
export * from './camera-modes/index.ts'
export * from './effects/scene.ts'
import { makeEffectCheck3D } from './effects/check.ts'
import { areaAt } from './light/areas.ts'
export { areaAt, regionDepth, modeAt } from './light/areas.ts'
/** Checks references between scene effects and content. */
export const effectCheck = makeEffectCheck3D(areaAt)
export { type AimTarget, cameraCommand } from './cameras/aim.ts'
export { fadeable, aimTargets, cameraComponents } from './cameras/targets.ts'
export * from './light/retro.ts'
export { wallFade, type WallFades } from './cameras/fade.ts'
export { builtScene } from './light/built-scene.ts'
export { readBuiltScene } from './built-scene/read.ts'
export type { BuiltMesh, BuiltScene } from './built-scene/types.ts'
export { readLightField, irradianceAt, harmonics, type LightField } from './light/field.ts'
export { surfaceMaterial, surfaceMaterials } from './built-scene/material.ts'
export * from './look/grade.ts'

export * from './look/appearance-settings.ts'
export { sunDirection } from './sky/clock/sun.ts'
export * from './figure-draw/index.ts'
export { isFigureBatch, type FigureBatch } from './draw/figure.ts'
export * from './scene/sectors/sectors.ts'
export {
  signedArea2D,
  crosses2D,
  intersects2D,
  type Point2D,
  type Polygon2D,
  cross as crossProduct2D,
  edges as loopEdges2D,
  insideLoop as insideLoop2D,
  loopsMeet as loopsMeet2D,
  onSegment as onSegment2D,
} from './scene/sectors/loops.ts'

export {
  cameraFacing3D,
  cameraFades,
  type CameraDirector3D,
  cameraRig3D,
  useCamera3D,
  releaseCamera3D,
} from './camera-rig/rig.ts'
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
export { readSkinnedCloud } from './skinned-cloud/read.ts'
export { addCameraTargetSource, figureCameraView, type CameraTargetSource } from './camera-rig/targets/index.ts'
export { setPhysicalPose3D, type BonePose3D } from './animation/solvers/physical-bone.ts'
