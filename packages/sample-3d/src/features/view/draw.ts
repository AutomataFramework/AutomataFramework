import {
  light3D,
  addModel3D,
  drawScene3D,
  drawPlane3D,
  drawBox3D,
  drawCapsule3D,
  clear3D,
  camera3D,
} from '@automataframework/3d'
import { shoulderShot3D, type ShoulderCamera3D } from '@automataframework/3d/scene'
import { posts } from '../lanterns/light.ts'
import type { watchman } from '../watchman/patrol.ts'
import { motionLevel, flagOf, type RuleMemory } from '@automataframework/core'
import { bodyPosition3D } from '@automataframework/physics'
import type { Harbour } from '../world/harbour.ts'
import type { Settings } from '../settings/settings.ts'

export function view(world: Harbour, settings: Settings) {
  for (const [id, model] of Object.entries(world.models)) addModel3D(id, model)
  const { gate, scene, sectors } = world
  const colour = (name: string, index = 0) => {
    const piece = world.pieces[name]!
    if (!('parts' in piece)) throw new Error('Expected a crafted piece.')
    return piece.parts[index]!.color
  }
  const lamps = posts(world)
  return (camera: ShoulderCamera3D, memory: RuleMemory, guard: ReturnType<typeof watchman> | null) => {
    const keeper = bodyPosition3D('keeper')
    const hall = keeper.z < -5 && keeper.z > -15
    light3D({
      sunDirection3D: { x: 0.42, y: 0.82, z: 0.38 },
      ambient: hall ? (flagOf(memory, 'goal.hall.done') ? 0.83 : 0.12) : 0.38,
    })
    clear3D(guard ? colour('wall') : colour('mooring', 1))
    camera3D(shoulderShot3D(camera, settings.cameras, motionLevel()))
    drawPlane3D({ position3D: { x: 0, y: -1.25, z: -15 }, scale3D: { x: 160, y: 1, z: 160 }, color: colour('mooring') })
    for (const sector of sectors)
      drawBox3D({
        position3D: { ...sector.position3D, y: -0.7 },
        scale3D: { ...sector.size3D, y: 1.4 },
        color: colour(sector.id === 'hall' ? 'wall' : 'steps'),
      })
    drawScene3D(scene)
    for (const { position3D, id } of lamps)
      if (flagOf(memory, 'goal.' + id + '.done'))
        drawBox3D({ position3D, scale3D: { x: 0.58, y: 0.69, z: 0.58 }, color: colour('mooring', 1) })
    if (guard) {
      const { position3D, facing3D } = guard
      drawCapsule3D({ position3D, scale3D: { x: 0.8, y: 0.8, z: 0.8 }, color: colour('beam') })
      drawBox3D({
        position3D: { x: position3D.x + 0.36 * facing3D.x, y: 1.5, z: position3D.z + 0.36 * facing3D.z },
        scale3D: { x: 0.25, y: 0.16, z: 0.25 },
        color: colour('mooring', 1),
      })
    }
    if (!flagOf(memory, 'open'))
      drawBox3D({ position3D: gate.position3D, scale3D: gate.size3D, color: colour('crate') })
    drawCapsule3D({ position3D: keeper, scale3D: { x: 0.7, y: 0.7, z: 0.7 } })
  }
}
