import type { Renderer } from '@automataframework/core'
import { drawSprite2D, drawTilemap2D } from '@automataframework/2d'
import { drawLight2D } from '@automataframework/2d/light'
import { rooms, showRoom } from '../cellar/stage.ts'
import { artwork } from './art.ts'
import { dungeonMap } from './map.ts'

function illuminate(renderer: Renderer, nextRoom: boolean) {
  for (const { x, y, column, band } of rooms(renderer, 360)) {
    drawSprite2D(renderer, column || Math.abs(band) > 1 ? 'outer' : 'brick', x, y)
  }
  drawTilemap2D(renderer, 'masonry')
  drawSprite2D(renderer, 'iron', 0, 0)
  drawSprite2D(renderer, 'scout', 168, 146)
  const torch = nextRoom ? { x: 576, y: 232 } : { x: 176, y: 236 }
  drawSprite2D(renderer, 'fire', torch.x - 3, torch.y - 8, { shading: 'unlit' })
  drawLight2D(renderer, { id: 'night', type: 'ambient', colour: '#3a4370', intensity: 0.55 }, { x: 0, y: 0 })
  drawLight2D(
    renderer,
    { id: 'torch', type: 'point', colour: '#ffa452', intensity: 1.75, radius: 300, falloff: 'smooth' },
    torch,
  )
}

export async function dungeon(api?: 'webgpu' | 'webgl2') {
  const map = dungeonMap()
  return showRoom(
    api,
    {
      format: 1,
      kind: 'scene2D',
      id: 'dungeon',
      objects: [{ id: 'stonework', components: { tilemapOccluder2D: { tilemap: map.id } } }],
    },
    new Map(Object.entries(artwork())),
    'Move the torch between the two dungeon rooms',
    illuminate,
    map,
  )
}
