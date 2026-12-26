import { quadCard, quadState } from '../../packages/core/src/render/shaders/quad-card.ts'
import { cardFixture } from '../../packages/3d/tests/features/render-graph/cards.ts'
export const { forward, post } = cardFixture(quadCard, quadState)

import {
  createEngine,
  createSimulation,
  drawFrame,
  openRenderer,
  type Renderer,
  type Manifest,
} from '@automataframework/core'
import { openRenderOwner } from '@automataframework/core/render'
import { module2D, drawSprite2D } from '@automataframework/2d'
import { module3D, render3D } from '@automataframework/3d'
import { vintageLook3D } from '@automataframework/3d/vintage'
import { modernLook3D } from '@automataframework/3d/modern'

async function stageCard(api: 'webgpu' | 'webgl2', tone: 'post' | 'forward' | 'none') {
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 })
  await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  const source = new OffscreenCanvas(1, 1)
  const brush = source.getContext('2d')!
  brush.fillStyle = '#ad2e5b'
  brush.fillRect(0, 0, 1, 1)
  const manifest: Manifest = {
    format: 1,
    id: 'card',
    name: 'Card',
    languages: ['en'],
    start: 'play',
    size: [64, 64],
    content: [],
    assets: [{ id: 'card', kind: 'image', path: 'card.png' }],
  }
  const alone = tone === 'none'
  const engine = createEngine().add(module2D({ shading: 'raw' }))
  if (!alone) engine.add(module3D({ looks: [tone === 'post' ? vintageLook3D() : modernLook3D()] }))
  const draw = (renderer: Renderer) =>
    drawSprite2D(renderer, 'card', 0, 0, { scale: 64, ...(alone && { shading: 'lit' }) })
  const { plan, content } = await engine.systems({ onDraw: [draw] }).build()
  using renderer = await openRenderer(plan, {
    parent: document.body,
    canvas,
    manifest,
    read: async () => source.convertToBlob(),
  })
  using simulation = createSimulation(plan, content, { seed: 1, players: 1 })
  Object.assign(renderer, { development: true })
  drawFrame(simulation, renderer)
  drawFrame(simulation, renderer)
  if (!alone) return Array.from((await renderer.shared(render3D).readScreen3D()).slice(0, 4))
  brush.drawImage(canvas, 0, 0, 1, 1)
  return Array.from(brush.getImageData(0, 0, 1, 1).data)
}
export const standalone = (api: 'webgpu' | 'webgl2') => stageCard(api, 'none')
export const rawForward = (api: 'webgpu' | 'webgl2') => stageCard(api, 'forward')
export const rawPost = (api: 'webgpu' | 'webgl2') => stageCard(api, 'post')
