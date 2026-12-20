export type { Matrix4, Quaternion3D } from './features/maths/matrix.ts'
export { compose3D, multiply3D, transform3D } from './features/maths/matrix.ts'
export type { Shot3D, Projected3D } from './features/camera/camera.ts'
export { projection3D, project3D } from './features/camera/camera.ts'
export { cell3D } from './features/grid/grid.ts'
export { readGlb3D, type Model3D, type Mesh3D } from './features/gltf-meshes/model.ts'
export { readModel3D, readSplats3D, type Splats3D } from './features/gltf-splats/read.ts'
export { twoBone3D } from './features/two-bone/two-bone.ts'
export {
  scene3D,
  sceneKind3D,
  sceneKinds3D,
  type Scene3D,
  type SceneObject3D,
  type SceneChange3D,
} from './features/scene-schema/schema.ts'
export {
  resolveScene3D,
  openScene3D,
  changeObject3D,
  type ResolvedScene3D,
  type SceneState3D,
} from './features/scene-resolve/resolve.ts'
export { writeScene3D } from './features/scene-resolve/write.ts'
export { sceneCheck3D } from './features/scene-check/check.ts'
export {
  cameras3D,
  camerasKind3D,
  type CameraSettings3D,
  type CameraTarget3D,
} from './features/camera-settings/settings.ts'
export { controls3D, missingControls3D } from './features/controls/controls.ts'
export {
  forward3D,
  yaw3D,
  pitch3D,
  angleBetween3D,
  shorterTurn3D,
  compassTurned3D,
} from './features/camera-angles/angles.ts'
export { readLook3D, lookTurns3D, type LookInput3D } from './features/look-input/look.ts'
export { readSkin3D, type Skin3D, type SkinModel3D } from './features/gltf-skins/read.ts'
export { readClips3D, type RawClip3D } from './features/gltf-clips/read.ts'
export { boneNames3D, humanoidBoneNames3D, type BoneNames3D } from './features/bone-names/names.ts'
export { rig3D, readRig3D, remapJoints3D, type RigJoint3D, type Rig3D } from './features/rig/rig.ts'
export { cameraSweep3D } from './features/camera-collision/sweep.ts'
export { springArm3D, type SpringArm3D } from './features/spring-arm/arm.ts'

export { effects3D, effectKinds3D, type EffectFile3D } from './features/effect-schema/schema.ts'
export { readEffects3D, type EffectSettings3D, effectQuality3D } from './features/effect-settings/settings.ts'
export { bindClip3D, type Clip3D, type ClipTrack3D } from './features/clips/clips.ts'
export { pose3D, clips3D, poseFigure3D, clipLayer3D, jointWorld3D } from './features/pose/pose.ts'
export type { LocalPose3D, PoseLayer3D, ClipLayer3D } from './features/pose/pose.ts'
export { figure3D, figureKinds3D, type FigureFile3D } from './features/figure-schema/schema.ts'
export { readFigure3D, loadFigures3D, type Figure3D, type Figures3D } from './features/figure-read/read.ts'
export { giveFigures3D, stepFigures3D, spawnFigure3D } from './features/figure-read/play.ts'
export { playClip3D, placeFigure3D, type FigurePlacement3D } from './features/figure-read/play.ts'
export { figureCheck3D, figureModelProblems3D } from './features/figure-check/check.ts'
export * from './features/pose-solver/solver.ts'
