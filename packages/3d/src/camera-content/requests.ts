import type { DeepReadonly, Projection, Subject, Vector3D } from '@automataframework/core'

/** Selects how a 3D camera follows or frames its subject. */
export type CameraMode = 'orbit' | 'shoulder' | 'firstPerson' | 'rail' | 'fixed' | 'photo'
/** Describes a camera's position, aim, lens and orientation. */
export type CameraPose = {
  position3D: Vector3D
  target3D: Vector3D
  up3D?: Vector3D
  projection: Projection
  yaw: number
  pitch: number
}
/** Pairs a named camera mode with its current pose. */
export type CameraRig = import('../camera-physical/schema.ts').CameraPresentation & {
  readonly id: string
  mode: CameraMode
  readonly pose: DeepReadonly<CameraPose>
}
/** Frames a camera shot with explicit coordinates or a named scene object. */
export type CameraShot =
  | { position3D: Vector3D; target3D: Vector3D; projection?: Projection | undefined }
  | { object: string; projection?: Projection | undefined }
/** Places or moves a camera along a named path. */
export type CameraRail =
  { id: string; at: number | 'follow' } | { id: string; from?: number; to?: number; ticks: number; aim3D?: Vector3D }
/** Requests a camera mode, target or shot from the director. */
export type CameraRequest3D = {
  mode?: CameraMode
  target?: Subject
  camera?: string
  shot?: CameraShot
  orbit?: { centre3D: Vector3D; degrees: number; ticks: number }
  rail?: CameraRail
  blendTicks?: number
  ease?: 'smooth' | 'straight'
  priority?: number
}
/** Names a predefined starting view. */
export type CameraPreset = 'isometric' | 'topDown' | 'overShoulder' | 'firstPerson' | 'fixedAngle'
/** Configures the camera mode and lens at startup. */
export type CameraStart = Readonly<{
  mode: CameraMode
  projection: Projection
  pitch?: number
  yaw?: number
  turns?: boolean
}>
/** Maps preset names to starting camera settings. */
export const cameraPresets: Readonly<Record<CameraPreset, CameraStart>> = {
  isometric: { mode: 'orbit', projection: { type: 'orthographic', height: 10 }, pitch: -35.264, yaw: 45, turns: false },
  topDown: { mode: 'orbit', projection: { type: 'orthographic', height: 10 }, pitch: -89, yaw: 0, turns: false },
  overShoulder: { mode: 'shoulder', projection: { type: 'perspective', fieldOfView: 52 } },
  firstPerson: { mode: 'firstPerson', projection: { type: 'perspective', fieldOfView: 68 } },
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
