import { yaw3D } from '../camera-angles/angles.ts'
import { faceFrom, hasListener3D, listenFrom3D, normalize3D, subtract3D } from '@automataframework/core'
import type { Shot3D } from '../camera/camera.ts'

export function listenFromShot3D({ position3D, target3D, up3D = { x: 0, y: 1, z: 0 } }: Shot3D) {
  const forward3D = subtract3D(target3D, position3D)
  faceFrom({ position2D: { x: position3D.x, y: position3D.z }, degrees: yaw3D(forward3D) })
  if (!hasListener3D()) listenFrom3D(position3D, normalize3D(forward3D), up3D)
}
