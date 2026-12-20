import {
  addModel3D,
  drawScene3D,
  drawPlane3D,
  drawBox3D,
  drawCapsule3D,
  clear3D,
  camera3D,
} from '@automataframework/3d'
import { shoulderShot3D, type ShoulderCamera3D } from '@automataframework/3d/scene'
import { motionLevel } from '@automataframework/core'
import { bodyPosition3D } from '@automataframework/physics'
import type { Harbour } from '../world/harbour.ts'
import type { Settings } from '../settings/settings.ts'

export function view(world: Harbour, settings: Settings) {
  for (const [id, model] of Object.entries(world.models)) addModel3D(id, model)
  const { gate, scene, sectors } = world
  const colour = (name: string) => {
    const piece = world.pieces[name]!
    if (!('parts' in piece)) throw new Error('Expected a crafted piece.')
    return piece.parts[0]!.color
  }
  return (camera: ShoulderCamera3D) => {
    clear3D(colour('wall'))
    camera3D(shoulderShot3D(camera, settings.cameras, motionLevel()))
    drawPlane3D({ position3D: { x: 0, y: -1.25, z: -15 }, scale3D: { x: 160, y: 1, z: 160 }, color: colour('mooring') })
    for (const sector of sectors)
      drawBox3D({
        position3D: { ...sector.position3D, y: -0.7 },
        scale3D: { ...sector.size3D, y: 1.4 },
        color: colour(sector.id === 'hall' ? 'wall' : 'steps'),
      })
    drawScene3D(scene)
    drawBox3D({ position3D: gate.position3D, scale3D: gate.size3D, color: colour('crate') })
    drawCapsule3D({ position3D: bodyPosition3D('keeper'), scale3D: { x: 0.7, y: 0.7, z: 0.7 } })
  }
}
