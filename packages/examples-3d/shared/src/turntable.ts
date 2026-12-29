import { secondsFromTicks, type Vector2D } from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'

export const degreesPerRadian = 180 / Math.PI
const look = scene.cameras3D().look

export function startTurntable(settings: scene.TurntableSettings) {
  return { ...scene.createTurntableCamera(settings), speed: { x: 0, y: 0 } }
}

export function turnView(
  input: scene.LookInput,
  camera: scene.TurntableCamera & { speed: Vector2D },
  settings: scene.TurntableSettings,
  sensitivity = look,
) {
  const turns = scene.lookTurns(camera.speed, input, sensitivity, secondsFromTicks(1))
  for (const turn of Object.values(turns)) Object.assign(camera, scene.stepTurntableCamera(camera, turn, settings))
}

// These stages keep a fixed horizontal radius while the eye rises or falls.
export function shotAtHeight(yaw: number, height: number, settings: scene.TurntableSettings) {
  const shot = scene.turntableShot({ yaw, pitch: 0 }, settings)
  shot.position3D.y = height
  return shot
}
