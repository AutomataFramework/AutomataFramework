import { createEngine, createSimulation, drawFrame, editorPanes, openRenderer, picking } from '@automataframework/core'
import { files } from './planes.ts'
import { drawOnPlane2D, module2D, drawSprite2D, editorModule2D, drawGizmoBox2D } from '../../src/index.ts'
import { addTexture } from '../../src/draw/sprites.ts'
import { started } from '../../src/renderer/renderer.ts'

export async function pickCards() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 96, height: 32 })
  document.body.append(canvas)
  let kind: 'solid' | 'blend' | 'raw' = 'solid'
  let order = 1
  let layered = false
  const plane = { parallax: 0.5, depth: 1, castsShadow: false, receivesLight: false, haze: 0, id: 'near' }
  const { plan, content } = await createEngine()
    .add(module2D({ canvas, scene: 'yard' }), editorModule2D())
    .systems({
      onPrepare: [
        (_, renderer) => {
          drawSprite2D(renderer, 'wall', 0, 0, { owner: 4097, scale: 32, cutout: 0.5 })
          if (layered) {
            drawOnPlane2D(renderer, 'near', () => {
              drawSprite2D(renderer, 'wall', 0, 0, { owner: 11, scale: 32, cutout: 0, order: 1 })
              drawSprite2D(renderer, 'wall', 0, 0, { owner: 12, scale: 32, shading: 'raw', order: 2 })
            })
            return
          }
          drawSprite2D(renderer, 'mask', 0, 0, {
            owner: 513,
            scale: 32,
            order,
            cutout: kind === 'blend' ? 0 : 0.5,
            shading: kind === 'raw' ? 'raw' : 'unlit',
          })
        },
      ],
    })
    .build(files({ format: 1, id: 'yard', kind: 'scene2D', objects: [], planes: [plane] }))
  using renderer = await openRenderer(plan, { parent: document.body })
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const image = Object.assign(document.createElement('canvas'), { width: 2, height: 1 })
  const context = image.getContext('2d')!
  context.fillRect(0, 0, 2, 1)
  addTexture(renderer, 'wall', image)
  context.clearRect(1, 0, 1, 1)
  addTexture(renderer, 'mask', image)
  const picks = renderer.shared(picking)
  let time = 0
  const draw = () => drawFrame(simulation, renderer, (time += 100))
  async function sample() {
    draw()
    return Promise.all([16, 48].map(async (x) => (await picks.at(x, 16, { layers: ['object'] }))?.id))
  }
  const solid = await sample()
  kind = 'blend'
  const blend = await sample()
  order = -1
  const behind = await sample()
  kind = 'raw'
  const hidden = await sample()
  order = 1
  const raw = await sample()
  drawGizmoBox2D(renderer, { x: 15, y: 10 }, { x: 45, y: 25 }, { id: 'corner' })
  draw()
  const gizmo = (await picks.at(15, 16))?.id
  draw()
  const next = (await picks.at(15, 16))?.layer
  const button = document.createElement('button')
  button.id = 'pause'
  const rect = canvas.getBoundingClientRect()
  Object.assign(button.style, {
    position: 'fixed',
    left: rect.left + 'px',
    top: rect.top + 'px',
    width: '48px',
    height: '32px',
  })
  document.body.append(button)
  const control = await picks.at(16, 16)
  button.remove()
  editorPanes(renderer, [
    {
      id: 'flat',
      area: { left: 0, top: 0, width: 96, height: 32 },
      view: { type: 'flat', view: { position2D: { x: 80, y: 16 }, zoom: 1 } },
      resolution: 0.5,
      framesPerSecond: 30,
      show: [],
    },
  ])
  kind = 'solid'
  draw()
  const pane = (await picks.at(16, 16, { pane: 'flat' }))?.id
  const hover = picks.hovered()?.id
  layered = true
  editorPanes(renderer, [
    {
      id: 'layers',
      area: { left: 0, top: 0, width: 96, height: 32 },
      view: { type: 'layers', view: { position2D: { x: 48, y: 16 }, zoom: 1 }, spread: 1 },
      resolution: 1,
      framesPerSecond: 30,
      show: [],
    },
  ])
  draw()
  const layers = (await picks.at(48, 16, { pane: 'layers' }))?.id
  return {
    api: started(renderer).cards.owner.gpu.api,
    solid,
    blend,
    behind,
    hidden,
    raw,
    gizmo,
    next,
    control: control?.id,
    pane,
    hover,
    layers,
  }
}
