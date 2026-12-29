import type { Renderer, SimulationView } from '@automataframework/core'
import type { Quad } from '@automataframework/core/render'
import { gameArea } from '../camera/projection.ts'
import type { Occluder2D } from '../composition/types.ts'
import { started, stage2D } from '../renderer/renderer.ts'
import { drawObjects } from '../draw/objects.ts'
import { drawTilemap2D } from '../draw/tiles.ts'
import type { Placed } from '../objects/resolve.ts'

export function worldPosition3D(renderer: Renderer, x: number, y: number, layer: Quad['layer']) {
  const live = started(renderer)
  const main = gameArea(live)
  const plane = gameArea(live, layer?.parallax)
  return renderer
    .shared(stage2D)
    .stageToWorld({ x: x + main.left - plane.left, y: y + main.top - plane.top }, layer?.depth)
}

export function drawScene(
  renderer: Renderer,
  simulation: SimulationView,
  objects: Placed[],
  tilemaps: readonly string[] = [],
) {
  for (const map of tilemaps) drawTilemap2D(renderer, map)
  started(renderer).lights = stageLights(renderer, objects)
  drawObjects(renderer, simulation, objects)
}

function stageLights(renderer: Renderer, objects: Placed[]) {
  const live = started(renderer)
  if (live.composed)
    live.occluders = objects.flatMap((item) => {
      const shape = item.components?.occluder2D as Occluder2D | undefined
      if (!shape || !item.visible) return []
      return [
        {
          ...shape,
          position3D: location(item),
          rotation: (item.rotation * Math.PI) / 180,
          scale: item.scale / renderer.shared(stage2D).pixelsPerUnit,
        },
      ]
    })
  return objects.flatMap((item) => {
    const component: unknown = item.components?.light3D
    if (!item.visible || !component) return []
    if (!live.composed) throw Error('Add module3D with a look to use light3D in a 2D scene.')
    return [{ component, position3D: location(item) }]
  })
  function location({ position2D, plane }: Placed) {
    const layer = plane ? live.planes.layers.get(plane) : live.planes.player
    if (plane && !layer) throw Error('Unknown plane "' + plane + '".')
    return worldPosition3D(renderer, position2D?.x ?? 0, position2D?.y ?? 0, layer)
  }
}
