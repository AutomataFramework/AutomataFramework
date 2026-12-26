import type { DeepReadonly, Projection, Subject, Vector3D } from '@automataframework/core'

export type CameraMode3D = 'orbit' | 'shoulder' | 'firstPerson' | 'rail' | 'fixed'
export type CameraPose3D = {
  position3D: Vector3D
  target3D: Vector3D
  projection: Projection
  yaw: number
  pitch: number
}
export type CameraRig3D = { readonly id: string; mode: CameraMode3D; readonly pose: DeepReadonly<CameraPose3D> }
export type CameraShot3D =
  | { position3D: Vector3D; target3D: Vector3D; projection?: Projection | undefined }
  | { object: string; projection?: Projection | undefined }
export type CameraRail3D =
  { id: string; at: number | 'follow' } | { id: string; from?: number; to?: number; ticks: number; aim3D?: Vector3D }
export type CameraRequest3D = {
  mode?: CameraMode3D
  target?: Subject
  camera?: string
  shot?: CameraShot3D
  orbit?: { centre3D: Vector3D; degrees: number; ticks: number }
  rail?: CameraRail3D
  blendTicks?: number
  ease?: 'smooth' | 'straight'
  priority?: number
}
export type CameraPreset3D = 'isometric' | 'topDown' | 'overShoulder' | 'firstPerson' | 'fixedAngle'
export type CameraStart3D = Readonly<{
  mode: CameraMode3D
  projection: Projection
  pitch?: number
  yaw?: number
  turns?: boolean
}>
export const cameraPresets3D: Readonly<Record<CameraPreset3D, CameraStart3D>> = {
  isometric: { mode: 'orbit', projection: { type: 'orthographic', height: 10 }, pitch: -35.264, yaw: 45, turns: false },
  topDown: { mode: 'orbit', projection: { type: 'orthographic', height: 10 }, pitch: -89, yaw: 0, turns: false },
  overShoulder: { mode: 'shoulder', projection: { type: 'perspective', fieldOfView: 52 } },
  firstPerson: { mode: 'firstPerson', projection: { type: 'perspective', fieldOfView: 52 } },
  fixedAngle: { mode: 'fixed', projection: { type: 'perspective', fieldOfView: 50 } },
}

export function conflicting(request: Pick<CameraRequest3D, 'mode' | 'camera' | 'orbit' | 'shot'> & { rail?: unknown }) {
  const { mode, camera, orbit, shot, rail } = request
  if (
    [mode ?? rail, camera, orbit, shot].filter((value) => value !== undefined).length > 1 ||
    (rail !== undefined && mode !== undefined && mode !== 'rail')
  )
    return 'Choose one camera mode, scene camera, shot or orbit. Only rail mode can name a rail.'
}
