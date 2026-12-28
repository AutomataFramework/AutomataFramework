import type { Object2D } from '@automataframework/2d'
import { waterShader2D } from '@automataframework/2d/shaders'

export const reflection = {
  format: 1,
  id: 'reflection',
  kind: 'shader',
  use: 'filter',
  source: waterShader2D.name,
  fields: [],
}

export function effects(effect: string | null): Object2D[] {
  if (effect === 'group')
    return [
      { id: 'mist', plane: 'shore', components: { group2D: { opacity: 0.5 } } },
      ...[22, 43, 58].map((x, index) => ({
        id: 'cloud-' + index,
        parent: 'mist',
        position2D: { x, y: index === 1 ? 36 : 42 },
        components: { sprite2D: { picture: 'cloud' } },
      })),
    ]
  if (effect === 'water')
    return [
      {
        id: 'reflection',
        plane: 'shore',
        position2D: { x: -160, y: 118 },
        components: { backBuffer2D: {}, sprite2D: { picture: 'water', shader: 'reflection', colour: '#799ad5' } },
      },
    ]
  if (effect === 'shadow' || effect === 'radial')
    return [
      {
        id: 'gull',
        plane: effect === 'radial' ? 'island' : 'shore',
        position2D: effect === 'radial' ? { x: 103, y: 68 } : { x: 96, y: 88 },
        components: {
          occluder2D: {
            polygon: [
              { x: 0, y: 0 },
              { x: 7, y: 1 },
              { x: 12, y: 5 },
              { x: 18, y: 1 },
              { x: 24, y: 0 },
              { x: 17, y: 5 },
              { x: 12, y: 11 },
              { x: 6, y: 5 },
            ],
          },
        },
      },
    ]
  return []
}

export function surface(id: string) {
  if (id === 'water') {
    const water = new OffscreenCanvas(500, 250)
    const brush = water.getContext('2d')!
    brush.fillStyle = '#ffffff'
    brush.fillRect(0, 0, water.width, water.height)
    brush.clearRect(0, 0, water.width, 2)
    for (let row = 3; row < 90; row += 3) {
      for (let x = 0; x < water.width; x += 43)
        brush.clearRect(x + Math.round(13 * Math.sin(row + x)), row, 4 + (row % 7), 1)
    }
    return water.convertToBlob()
  }
  const cloud = new OffscreenCanvas(53, 19)
  const brush = cloud.getContext('2d')!
  brush.fillStyle = '#ffedce'
  brush.fillRect(0, 12, 53, 4)
  brush.fillRect(5, 9, 42, 5)
  brush.fillRect(10, 6, 12, 5)
  brush.fillRect(15, 3, 19, 9)
  brush.fillRect(19, 0, 10, 4)
  brush.fillRect(32, 7, 9, 5)
  brush.fillRect(12, 17, 32, 2)
  return cloud.convertToBlob()
}
