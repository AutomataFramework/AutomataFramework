import { editorPanes, picking, type Renderer } from '@automataframework/core'
import { drawSprite2D } from '../../src/index.ts'
import { drawGroundShadow2D, drawLight2D } from '../../src/light/index.ts'

export function drawPane(renderer: Renderer) {
  editorPanes(renderer, [
    {
      id: 'flat',
      area: { left: 0, top: 0, width: 96, height: 96 },
      view: { type: 'flat', view: { position2D: { x: 48, y: 48 }, zoom: 1 } },
      resolution: 1,
      framesPerSecond: 30,
      show: [],
    },
  ])
  const at = { x: 32, y: 16 }
  drawLight2D(renderer, { id: 'sun', type: 'sun', direction: 90, elevation: 45, colour: '#000000' }, at)
  drawSprite2D(renderer, 'tile', 16, 48, { owner: 17, shading: 'unlit' })
  drawGroundShadow2D(renderer, 'tile', at, { facing: 'card', contact: 0 })
}

export async function paneHits(renderer: Renderer) {
  const picks = renderer.shared(picking)
  const hit = (x: number) => picks.at(x, 56, { pane: 'flat', layers: ['object'] })
  return { floor: (await hit(40))?.id, empty: await hit(56) }
}
