import type { Renderer } from '@automataframework/core'
import { drawSprite2D } from '@automataframework/2d'
import { drawLight2D, drawOccluder2D } from '@automataframework/2d/light'
import { rooms, showRoom } from '../cellar/stage.ts'
import { artwork, octagon, pillars, walls } from './art.ts'

function illuminate(renderer: Renderer, alternate: boolean) {
  for (const { x, y, column, band } of rooms(renderer, 600, 120)) {
    const tile = band ? 'passage' : column < 0 ? 'west' : column > 0 ? 'east' : 'room'
    drawSprite2D(renderer, tile, x, y)
  }
  drawSprite2D(renderer, 'scout', 70, 88)
  drawSprite2D(renderer, 'lens', 85, 101, { shading: 'unlit' })
  drawSprite2D(renderer, 'flame', 118, 277, { shading: 'unlit' })
  drawLight2D(renderer, { id: 'night', type: 'ambient', colour: '#3a4370', intensity: 0.38 }, { x: 0, y: 0 })
  drawLight2D(
    renderer,
    {
      id: 'flashlight',
      type: 'spot',
      direction: 4,
      innerAngle: alternate ? 12 : 32,
      outerAngle: 32,
      radius: 560,
      falloff: 'linear',
      colour: '#d6e8ff',
      intensity: 1.55,
    },
    { x: 90, y: 103 },
  )
  drawLight2D(
    renderer,
    {
      id: 'lamp',
      type: 'point',
      colour: '#ffc785',
      intensity: 1.6,
      radius: 230,
      falloff: 'smooth',
      softness: alternate ? 0 : 6,
    },
    { x: 120, y: 283 },
  )
  for (const pillar of pillars) drawOccluder2D(renderer, { polygon: octagon, litInside: true }, pillar)
  for (const [x, y, width, height] of walls) {
    const polygon = [
      { x: 0, y: 0 },
      { x: width, y: 0 },
      { x: width, y: height },
      { x: 0, y: height },
    ]
    drawOccluder2D(renderer, { polygon, litInside: true }, { x, y })
  }
}
export async function corridor(api?: 'webgpu' | 'webgl2') {
  return showRoom(
    api,
    { format: 1, kind: 'scene2D', id: 'corridor', objects: [] },
    new Map(Object.entries(artwork())),
    'Toggle the flashlight cone and lamp shadow between hard and soft edges',
    illuminate,
  )
}
