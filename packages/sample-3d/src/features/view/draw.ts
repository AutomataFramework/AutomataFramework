import { addModel3D, drawScene3D, drawPlane3D, drawBox3D, drawFigure3D, clear3D, camera3D } from '@automataframework/3d'
import { pose3D, shoulderShot3D, type ShoulderCamera3D } from '@automataframework/3d/scene'
import { motionLevel, type SimulationView, type Renderer } from '@automataframework/core'
import type { Harbour } from '../world/harbour.ts'
import type { Settings } from '../settings/settings.ts'

export function view(world: Harbour, settings: Settings) {
  const loaded = new WeakSet<Renderer>()
  const { gate, scene, sectors } = world
  const colour = (name: string) => {
    const piece = world.pieces[name]!
    if (!('parts' in piece)) throw new Error('Expected a crafted piece.')
    return piece.parts[0]!.color
  }
  return (renderer: Renderer, camera: ShoulderCamera3D, simulation: SimulationView) => {
    if (!loaded.has(renderer)) {
      for (const [id, model] of Object.entries(world.models)) addModel3D(renderer, id, model)
      loaded.add(renderer)
    }
    clear3D(renderer, colour('wall'))
    camera3D(renderer, shoulderShot3D(camera, settings.cameras, motionLevel(renderer)))
    drawPlane3D(renderer, {
      position3D: { x: 0, y: -1.25, z: -15 },
      scale3D: { x: 160, y: 1, z: 160 },
      color: colour('mooring'),
    })
    for (const sector of sectors)
      drawBox3D(renderer, {
        position3D: { ...sector.position3D, y: -0.7 },
        scale3D: { ...sector.size3D, y: 1.4 },
        color: colour(sector.id === 'hall' ? 'wall' : 'steps'),
      })
    drawScene3D(renderer, scene)
    drawBox3D(renderer, { position3D: gate.position3D, scale3D: gate.size3D, color: colour('crate') })
    drawFigure3D(renderer, 'keeper', simulation.query(pose3D)[0]!, { owner: 82 })
  }
}
