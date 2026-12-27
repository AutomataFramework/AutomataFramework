import {
  createEngine,
  createSimulation,
  drawFrame,
  openRenderer,
  type Manifest,
  type Renderer,
} from '@automataframework/core'
import { openRenderOwner } from '@automataframework/core/render'
import { module2D, drawOnPlane2D, drawSprite2D, type Scene2D } from '@automataframework/2d'
import { lightModule2D, drawLight2D, drawOccluder2D, lightReport2D } from '@automataframework/2d/light'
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
  drawOnPlane2D(renderer, 'far', () => drawSprite2D(renderer, 'far', 0, 0))
  drawSprite2D(renderer, 'cellar', 0, 0)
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
  const canvas = document.createElement('canvas')
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  if (api && owner.gpu.api !== api) throw Error('Expected ' + api + ', got ' + owner.gpu.api)
  const images = new Map(Object.entries(artwork()))
  const manifest: Manifest = {
    format: 1,
    id: 'cellar',
    name: 'Cellar',
    languages: ['en'],
    start: 'play',
    size: [640, 360],
    assets: [...images.keys()].map((id) => ({ id, kind: 'image', path: id + '.png' })),
    content: [{ id: scene.id, kind: scene.kind, path: 'room.json' }],
  }
  let reach: 'scene' | 'plane' = 'scene'
  const { plan, content } = await createEngine()
    .add(module2D({ scene: scene.id, shading: 'lit', pixelArt: true }), lightModule2D())
    .systems({ onDraw: [(renderer) => cellar(renderer, reach)] })
    .build({
      read: async (path) => new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? manifest : scene)),
    })
  const renderer = await openRenderer(plan, {
    canvas,
    parent: document.body,
    manifest,
    read: async (path) => images.get(path.slice(0, -4))!,
  })
  const simulation = createSimulation(plan, content, { players: 1, seed: 8 })
  const draw = () => drawFrame(simulation, renderer)
  const toggle = () => {
    reach = reach === 'scene' ? 'plane' : 'scene'
    draw()
  }
  const viewport = document.createElement('meta')
  viewport.name = 'viewport'
  viewport.content = 'width=device-width, initial-scale=1'
  document.head.append(viewport)
  document.body.style.cssText = 'display:grid;place-items:center;margin:0;height:100vh;background:#100e1a'
  canvas.tabIndex = 0
  canvas.setAttribute('role', 'button')
  canvas.setAttribute('aria-label', 'Toggle lamp light on the far wall')
  canvas.addEventListener('click', toggle)
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') toggle()
  })
  document.body.append(canvas)
  function fit() {
    const { clientWidth, clientHeight } = document.documentElement
    const room = Math.min(clientWidth / 640, clientHeight / 360)
    const scale = room >= 1 ? Math.floor(room) : room
    canvas.style.width = 640 * scale + 'px'
    canvas.style.height = 360 * scale + 'px'
  }
  fit()
  window.addEventListener('resize', fit)
  window.addEventListener(
    'pagehide',
    () => {
      window.removeEventListener('resize', fit)
      simulation.destroy()
      renderer.destroy()
    },
    { once: true },
  )
  draw()
  return { backend: owner.gpu.api, report: lightReport2D(renderer) }
}
