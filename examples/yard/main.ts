import type { Renderer } from '@automataframework/core'
import { drawSprite2D, type Scene2D } from '@automataframework/2d'
import { drawLight2D } from '@automataframework/2d/light'
import { rooms, showRoom } from '../cellar/stage.ts'
import { artwork } from './art.ts'

const figures = [
  ['wanderer', 320, 195, 3],
  ['cat', 420, 175, 2],
  ['barrel', 153, 259, 2],
  ['barrel', 191, 274, 2],
] as const
const scene: Scene2D = {
  format: 1,
  kind: 'scene2D',
  id: 'yard',
  objects: figures.map(([picture, x, y, scale], index) => ({
    id: picture + index,
    position2D: { x, y },
    components: {
      sprite2D: { picture, scale, pivot: [0.5, 1] },
      groundShadow2D: { opacity: 0.55, contact: 0.9 },
    },
  })),
}
function dusk(renderer: Renderer, _alternate: boolean, step: number) {
  for (const { x, y, band, column } of rooms(renderer, 1600, 620)) {
    drawSprite2D(renderer, column === 0 && !band ? 'garden' : 'hills', x, y, { order: -1 })
  }
  const angle = ((step - 3) * Math.PI) / 4
  const x = Math.round(320 + 151 * Math.cos(angle)),
    y = Math.round(195 + 93 * Math.sin(angle))
  drawLight2D(renderer, { type: 'ambient', id: 'evening', colour: '#abb1ea', intensity: 0.85 }, { x: 0, y: 0 })
  drawLight2D(
    renderer,
    { type: 'point', id: 'lantern', colour: '#ffc885', radius: 410, height: 80, intensity: 0.95 },
    { x, y },
  )
  drawSprite2D(renderer, 'lantern', x - 16, y - 24, { scale: 2, shading: 'unlit', order: y > 195 ? 1 : 0 })
}
export function yard(api?: 'webgpu' | 'webgl2') {
  return showRoom(api, scene, artwork(), 'Move the lantern around the wanderer', dusk)
}
