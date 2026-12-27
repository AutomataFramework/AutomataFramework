import { createEngine, createSimulation, drawFrame, openRenderer, type Manifest } from '@automataframework/core'
import { openRenderOwner } from '@automataframework/core/render'
import { started } from '../../src/renderer/renderer.ts'
import { module2D, drawRect2D } from '../../src/index.ts'
import {
  lightModule2D,
  lightReport2D,
  drawLight2D,
  drawOccluder2D,
  drawGroundShadow2D,
  setLightQuality2D,
} from '../../src/light/index.ts'

const manifest: Manifest = {
  format: 1,
  id: 'yard',
  name: 'Yard',
  languages: ['en'],
  start: 'play',
  size: [64, 64],
  assets: [],
  content: [{ id: 'room', kind: 'scene2D', path: 'room.json' }],
}
const point = { type: 'point', id: 'lamp', radius: 48, colour: '#ff9933' } as const
const scene = {
  format: 1,
  id: 'room',
  kind: 'scene2D',
  objects: [
    { id: 'post', position2D: { x: 12, y: 12 }, components: { light2D: point } },
    { id: 'hidden', visible: false, components: { light2D: { ...point, id: 'hidden' } } },
  ],
}
const polygon = [
  { x: 0, y: 0 },
  { x: 4, y: 0 },
  { x: 4, y: 4 },
  { x: 0, y: 4 },
]
export async function frames(api: 'webgpu' | 'webgl2') {
  const canvas = document.createElement('canvas')
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  if (owner.gpu.api !== api) throw Error('Expected ' + api + ', got ' + owner.gpu.api)
  let hand = true
  const { plan, content } = await createEngine()
    .add(
      module2D({ scene: 'room', shading: 'lit' }),
      lightModule2D({ quality: 'low', presets: { low: { maximumLights: 1 } } }),
    )
    .systems({
      onDraw: [
        (renderer) => {
          drawRect2D(renderer, 0, 0, 64, 64)
          if (!hand) return
          drawLight2D(renderer, { ...point, id: 'torch' }, { x: 13, y: 12 })
          drawOccluder2D(renderer, { polygon }, { x: 28, y: 10 })
          drawGroundShadow2D(renderer, 'hero', { x: 22, y: 30 })
        },
      ],
    })
    .build({
      read: async (path) => new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? manifest : scene)),
    })
  using renderer = await openRenderer(plan, { canvas, parent: document.body, manifest })
  using simulation = createSimulation(plan, content, { players: 1, seed: 8 })
  function frame() {
    drawFrame(simulation, renderer)
    return lightReport2D(renderer)
  }
  const calls: string[] = []
  const { cards } = started(renderer)
  cards.step = {
    before() {
      calls.push('before')
    },
    after(picture) {
      calls.push(picture.description.width + 'x' + picture.description.height)
      return picture
    },
  }
  const limited = frame()
  cards.step = undefined
  setLightQuality2D(renderer, 'high')
  const both = frame()
  hand = false
  return { calls, reports: [limited, both, frame()] }
}
