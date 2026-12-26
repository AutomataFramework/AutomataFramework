import {
  addModel,
  drawScene,
  drawPlane,
  drawBox,
  drawFigure,
  clear3D,
  camera as drawCamera,
} from '@automataframework/3d'
import { pose, shoulderShot, type ShoulderCamera } from '@automataframework/3d/scene'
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
  return (renderer: Renderer, camera: ShoulderCamera, simulation: SimulationView) => {
    if (!loaded.has(renderer)) {
      for (const [id, model] of Object.entries(world.models)) addModel(renderer, id, model)
      loaded.add(renderer)
    }
    clear3D(renderer, colour('wall'))
    drawCamera(renderer, shoulderShot(camera, settings.cameras, motionLevel(renderer)))
    drawPlane(renderer, {
      position3D: { x: 0, y: -1.25, z: -15 },
      scale3D: { x: 160, y: 1, z: 160 },
      color: colour('mooring'),
    })
    for (const sector of sectors)
      drawBox(renderer, {
        position3D: { ...sector.position3D, y: -0.7 },
        scale3D: { ...sector.size3D, y: 1.4 },
        color: colour(sector.id === 'hall' ? 'wall' : 'steps'),
      })
    drawScene(renderer, scene)
    drawBox(renderer, { position3D: gate.position3D, scale3D: gate.size3D, color: colour('crate') })
    drawFigure(renderer, 'keeper', simulation.query(pose)[0]!, { owner: 82 })
  }
}
