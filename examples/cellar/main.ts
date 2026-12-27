import type { Renderer } from '@automataframework/core'
import { drawOnPlane2D, drawSprite2D, type Scene2D } from '@automataframework/2d'
import { drawLight2D, drawOccluder2D } from '@automataframework/2d/light'
import { rooms, showRoom } from './stage.ts'
import { artwork } from './art.ts'

const layer = { haze: 0, castsShadow: false, receivesLight: true }
const scene: Scene2D = {
  format: 1,
  kind: 'scene2D',
  id: 'room',
  objects: [],
  planes: [
    { ...layer, id: 'far', parallax: 0.5 },
    { ...layer, id: 'cellar', parallax: 1 },
    { ...layer, id: 'front', parallax: 1.5, receivesLight: false },
  ],
}

function lightRoom(renderer: Renderer, reach: 'plane' | 'scene') {
  drawLight2D(renderer, { id: 'dusk', type: 'ambient', colour: '#3a4370', intensity: 0.36 }, { x: 0, y: 0 })
  drawLight2D(
    renderer,
    {
      id: 'torch',
      type: 'point',
      colour: '#ffa452',
      intensity: 1.75,
      radius: 240,
      falloff: 'smooth',
      bands: 4,
      reach: 'plane',
    },
    { x: 170, y: 150 },
  )
  drawLight2D(
    renderer,
    { id: 'lamp', type: 'point', colour: '#ffd59a', intensity: 1.05, radius: 230, falloff: 'smooth', reach },
    { x: 520, y: 92 },
  )
  function block(x: number, y: number, width: number, height: number) {
    const polygon = [
      { x: 0, y: 0 },
      { x: width, y: 0 },
      { x: width, y: height },
      { x: 0, y: height },
    ]
    drawOccluder2D(renderer, { polygon, litInside: true }, { x, y })
  }
  block(250, 104, 32, 196)
  block(-400, 300, 1440, 72)
  block(-400, -40, 1440, 66)
  const barrel = [
    [56, 268],
    [92, 268],
    [96, 276],
    [96, 296],
    [92, 300],
    [56, 300],
    [52, 296],
    [52, 276],
  ] as const
  drawOccluder2D(renderer, { polygon: barrel.map(([x, y]) => ({ x, y })), litInside: true }, { x: 0, y: 0 })
}
function cellar(renderer: Renderer, reach: 'scene' | 'plane') {
  for (const { x, y, column, band } of rooms(renderer, 360)) {
    if (band) {
      drawSprite2D(renderer, band < 0 ? 'upper' : 'lower', x, y)
      continue
    }
    drawOnPlane2D(renderer, 'far', () => drawSprite2D(renderer, 'far', x, y))
    drawSprite2D(renderer, column ? 'chamber' : 'cellar', x, y)
    if (column) drawOnPlane2D(renderer, 'front', () => drawSprite2D(renderer, 'slab', x, 336))
  }
  const unlit = { shading: 'unlit' } as const
  drawSprite2D(renderer, 'fire', 167, 141, unlit)
  drawSprite2D(renderer, 'smoke', 165, 93, { ...unlit, alpha: 0.3 })
  drawSprite2D(renderer, 'glass', 516, 84, unlit)
  drawSprite2D(renderer, 'wick', 518, 85, unlit)
  drawSprite2D(renderer, 'potion', 304, 233, unlit)
  drawSprite2D(renderer, 'jar', 318, 236)
  drawSprite2D(renderer, 'crystal', 332, 237, unlit)
  drawSprite2D(renderer, 'bottle', 112, 262, { ...unlit, alpha: 0.6 })
  drawSprite2D(renderer, 'cup', 126, 272)
  drawOnPlane2D(renderer, 'front', () => drawSprite2D(renderer, 'front', 0, 0))
  lightRoom(renderer, reach)
}

export async function farWall(api?: 'webgpu' | 'webgl2') {
  return showRoom(
    api,
    scene,
    new Map(Object.entries(artwork())),
    'Toggle lamp light on the far wall',
    (renderer, alternate) => cellar(renderer, alternate ? 'plane' : 'scene'),
  )
}
