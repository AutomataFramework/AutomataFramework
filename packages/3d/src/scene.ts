export type { Matrix4, Quaternion3D } from './features/maths/matrix.ts'
export { compose3D, multiply3D, transform3D } from './features/maths/matrix.ts'
export { readGlb3D, readModel3D, type Model3D, type Mesh3D } from './features/gltf-meshes/model.ts'
export type { Shot3D, Projected3D } from './features/camera/camera.ts'
export { projection3D, project3D } from './features/camera/camera.ts'
export { cell3D } from './features/grid/grid.ts'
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
