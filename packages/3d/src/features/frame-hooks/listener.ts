import { hasListener3D, listenFrom3D, normalize3D, subtract3D } from '@automataframework/core'
import type { Shot3D } from '../camera/camera.ts'

export function listenFromShot3D({ position3D, target3D, up3D = { x: 0, y: 1, z: 0 } }: Shot3D) {
  if (!hasListener3D()) listenFrom3D(position3D, normalize3D(subtract3D(target3D, position3D)), up3D)
}
export { fadePass3D } from '../fade/pass.ts'
