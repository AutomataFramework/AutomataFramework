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
export * from './features/camera-settings/settings.ts'
export { controls3D, missingControls3D } from './features/controls/controls.ts'
export * from './features/camera-angles/angles.ts'
export { readLook3D, lookTurns3D, type LookInput3D } from './features/look-input/look.ts'
export { readSkin3D, type Skin3D, type SkinModel3D } from './features/gltf-skins/read.ts'
export { readClips3D, type RawClip3D } from './features/gltf-clips/read.ts'
export { boneNames3D, humanoidBoneNames3D, type BoneNames3D } from './features/bone-names/names.ts'
export { rig3D, readRig3D, remapJoints3D, type RigJoint3D, type Rig3D } from './features/rig/rig.ts'
export { cameraSweep3D } from './features/camera-collision/sweep.ts'
export { springArm3D, type SpringArm3D } from './features/spring-arm/arm.ts'

export { effects3D, effectKinds3D, type EffectFile3D } from './features/effect-schema/schema.ts'
export { readEffects3D, type EffectSettings3D, effectQuality3D } from './features/effect-settings/settings.ts'
export { createShoulderCamera3D, updateShoulderCamera3D } from './features/shoulder-camera/shoulder.ts'
export { shoulderShot3D, moveDirection3D, type ShoulderCamera3D } from './features/shoulder-camera/shoulder.ts'
export { effectComponents3D, sceneLighting3D } from './features/effect-scene/lighting.ts'
export type { SceneLighting3D, LightArea3D } from './features/effect-scene/lighting.ts'
import { makeEffectCheck3D } from './features/effect-check/check.ts'
import { areaAt3D } from './features/light-areas/areas.ts'
export { areaAt3D, regionDepth3D, modeAt3D } from './features/light-areas/areas.ts'
export const effectCheck3D = makeEffectCheck3D(areaAt3D)
export { type AimTarget3D, cameraCommand3D } from './features/aim-help/aim.ts'
export { railPoint3D, nearestOnRail3D, type Rail3D } from './features/rail/rail.ts'
export * from './features/rail-camera/camera.ts'
export { cameraCheck3D } from './features/camera-scene/check.ts'
export * from './features/camera-scene/targets.ts'
export { orbitCamera3D, createOrbitCamera3D, updateOrbitCamera3D } from './features/orbit-camera/orbit.ts'
export { orbitShot3D, type OrbitCamera3D, type OrbitSettings3D } from './features/orbit-camera/orbit.ts'
export * from './features/camera-blend/blend.ts'
export * from './features/camera-director/director.ts'
export * from './features/cutscene-camera/camera.ts'
export * from './features/cutscene-steps/steps.ts'
import { resolveScene3D } from './features/scene-resolve/resolve.ts'
import { makeCutsceneLinks3D } from './features/cutscene-check/check.ts'
export const cutsceneLinks3D = makeCutsceneLinks3D(resolveScene3D)
