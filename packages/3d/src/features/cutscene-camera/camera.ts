import { ticksPerSecond, type Vector3D, type WorldQuery3D } from '@automataframework/core'
import type { ResolvedScene3D } from '../scene-resolve/resolve.ts'
import type { Shot3D } from '../camera/camera.ts'
import type { CameraSettings3D, CameraTarget3D } from '../camera-settings/settings.ts'
import { blendShot3D } from '../camera-blend/blend.ts'
import { camerasShot3D, createCameras3D, updateCameras3D, type Cameras3D } from '../camera-director/director.ts'

export type CutsceneShot3D = { position3D: Vector3D; target3D: Vector3D; fieldOfView: number }
export type CutsceneCamera3D = {
  shot: CutsceneShot3D | null
  letGo: { ticks: number; elapsed: number } | null
  holder: number | 'all' | null
}
export type CutsceneScene3D = {
  resolved: ResolvedScene3D
  target: CameraTarget3D
  query: WorldQuery3D | null
  tick: number
  settings?: CameraSettings3D
}

export function createCutsceneCamera3D(): CutsceneCamera3D {
  return { shot: null, letGo: null, holder: null }
}

export function cutsceneShot3D({ shot, letGo }: CutsceneCamera3D, playShot: Shot3D): Shot3D {
  if (!shot) return playShot
  return letGo ? blendShot3D(shot, playShot, letGo.elapsed, letGo.ticks) : shot
}

export function cutsceneView3D(
  cutscene: CutsceneCamera3D,
  cameras: Cameras3D,
  settings?: CameraSettings3D,
): CutsceneShot3D {
  const { position3D, target3D, fieldOfView = 50 } = cutsceneShot3D(cutscene, camerasShot3D(cameras, settings))
  return { position3D: { ...position3D }, target3D: { ...target3D }, fieldOfView }
}

export function cutsceneRunning3D({ holder }: CutsceneCamera3D, runs: readonly { player?: number }[]): boolean {
  return holder !== null && runs.some(({ player }) => player === (holder === 'all' ? undefined : holder))
}

const settleTicks = ticksPerSecond
export function settleCameras3D(cameras: Cameras3D, scene: CutsceneScene3D): void {
  const fresh = createCameras3D(scene.resolved, scene.settings)
  fresh.forced = cameras.forced
  const zero = { x: 0, y: 0 }
  const look = { stick: zero, mouse: zero, drag: zero }
  const target = { ...scene.target, velocity3D: { x: 0, y: 0, z: 0 }, landed: 0 }
  for (let elapsed = 0; elapsed < settleTicks; elapsed++) {
    updateCameras3D(fresh, { target, look, move: zero, recenter: elapsed === 0 }, scene.query, scene.tick + elapsed)
  }
  Object.assign(cameras, fresh)
}

export function endCutscene3D(
  cutscene: CutsceneCamera3D,
  cameras: Cameras3D,
  running: boolean,
  scene: CutsceneScene3D,
): void {
  const { letGo, holder } = cutscene
  if (letGo && ++letGo.elapsed >= letGo.ticks) {
    cutscene.shot = null
    cutscene.letGo = null
  }
  if (holder !== null && !running) {
    Object.assign(cutscene, createCutsceneCamera3D())
    cameras.forced = null
    settleCameras3D(cameras, scene)
  }
}
