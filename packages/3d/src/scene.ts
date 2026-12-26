export { cutsceneCheck3D } from './camera-content/links.ts'
export { lookNotes3D } from './look/notes.ts'
export * from './geometry/index.ts'
export * from './cameras/projection.ts'
export { cell3D } from './geometry/grid.ts'
export { readGlb3D, type Model3D, type Mesh3D } from './models/model.ts'
export { readModel3D, readSplats3D, type Splats3D } from './models/splats.ts'
export { twoBone3D } from './geometry/two-bone.ts'
export * from './scene/schema-entry.ts'
export * from './scene/resolve-entry.ts'
export { cameraCheck3D, sceneCameras3D } from './camera-content/scene.ts'
export { sceneCheck3D } from './scene/check.ts'
export * from './cameras/options.ts'
export { controls3D, missingControls3D } from './cameras/controls.ts'
export * from './cameras/angles-entry.ts'
export { readLook3D, lookTurns3D, type LookInput3D } from './cameras/look.ts'
export { readSkin3D, type Skin3D, type SkinModel3D } from './models/skins.ts'
export { readClips3D, type RawClip3D } from './models/clips.ts'
export { humanJoints3D, type BoneMap3D, type HumanBone3D } from './rig/human.ts'
export { boneNames3D, humanoidBoneNames3D, type BoneNames3D } from './rig/names.ts'
export { jointLimit3D } from './geometry/rows.ts'
export { attachTo3D, detach3D, socketPose3D } from './figure-content/sockets.ts'
export { rig3D, readRig3D, remapJoints3D, type RigJoint3D, type Rig3D } from './rig/rig.ts'
export { bindClip3D, type Clip3D, type ClipTrack3D } from './rig/clips.ts'
export { strideLayer3D, pose3D, clips3D, poseFigure3D, clipLayer3D, jointWorld3D } from './rig/pose.ts'
export type { LocalPose3D, PoseLayer3D, ClipLayer3D } from './rig/pose.ts'
import { figureKinds3D as figures } from './figure-content/schema.ts'
import { motionKinds3D } from './figure-content/motion.ts'
export { figure3D, type BoneSocket3D, type FigureFile3D } from './figure-content/schema.ts'
export type { PoseFile3D, ClipFile3D } from './figure-content/motion.ts'
export const figureKinds3D = { ...figures, ...motionKinds3D }
export { readFigure3D, loadFigures3D, type Figure3D, type Figures3D } from './figure-content/read.ts'
export { giveFigures3D, stepFigures3D, spawnFigure3D } from './figure-content/play.ts'
export { playClip3D, placeFigure3D, type FigurePlacement3D } from './figure-content/play.ts'
export { figureCheck3D, figureModelProblems3D } from './figure-content/check.ts'
export {
  createPoseSolver3D,
  poseSolverLayer3D,
  type PoseSolverSettings3D,
  type PoseSolverState3D,
  type PoseIntent3D,
} from './pose/solver.ts'
export { fadeSweep3D } from './cameras/sweep.ts'
export { cameraSweep3D } from './cameras/collision.ts'
export { springArm3D, type SpringArm3D } from './cameras/arm.ts'
export { effects3D, effectKinds3D, type EffectFile3D } from './effects/schema.ts'
export { readEffects3D, type EffectSettings3D } from './effects/settings.ts'
export * from './camera-modes/index.ts'
export * from './effects/scene.ts'
import { makeEffectCheck3D } from './effects/check.ts'
import { areaAt3D } from './light/areas.ts'
export { areaAt3D, regionDepth3D, modeAt3D } from './light/areas.ts'
export const effectCheck3D = makeEffectCheck3D(areaAt3D)
export { type AimTarget3D, cameraCommand3D } from './cameras/aim.ts'
export { fadeable3D, aimTargets3D, cameraComponents3D } from './cameras/targets.ts'
export * from './light/retro.ts'
export * from './camera-modes/orbit.ts'
export { wallFade3D, type WallFades3D } from './cameras/fade.ts'
export { builtScene3D } from './light/built-scene.ts'
export { readBuiltScene3D } from './built-scene/read.ts'
export type { BuiltMesh3D, BuiltScene3D } from './built-scene/types.ts'
export { readLightField3D, irradianceAt3D, harmonics3D, type LightField3D } from './light/field.ts'
export { surfaceMaterial3D, surfaceMaterials3D } from './built-scene/material.ts'
export * from './look/grade.ts'

export * from './look/appearance-settings.ts'
export * from './figure-draw/index.ts'
export { isFigureBatch3D, type FigureBatch3D } from './draw/figure.ts'
export * from './scene/sectors.ts'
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
} from './scene/loops.ts'

export { cameraFades3D, type CameraDirector3D, cameraRig3D, useCamera3D, releaseCamera3D } from './camera-rig/rig.ts'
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
