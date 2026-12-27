import {
  createEngine,
  createSimulation,
  drawFrame,
  openRenderer,
  type Manifest,
  type Renderer,
} from '@automataframework/core'
import { openRenderOwner } from '@automataframework/core/render'
import { module2D, type Scene2D } from '@automataframework/2d'
import { lightModule2D, lightReport2D } from '@automataframework/2d/light'

export async function showRoom(
  api: 'webgpu' | 'webgl2' | undefined,
  scene: Scene2D,
  images: Map<string, Promise<Blob>>,
  label: string,
  paint: (renderer: Renderer, alternate: boolean) => void,
) {
  const canvas = document.createElement('canvas')
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  if (api && owner.gpu.api !== api) throw Error('Expected ' + api + ', got ' + owner.gpu.api)
  const manifest: Manifest = {
    format: 1,
    id: scene.id,
    name: label,
    languages: ['en'],
    start: 'play',
    size: [640, 360],
    assets: [...images.keys()].map((id) => ({ id, kind: 'image', path: id + '.png' })),
    content: [{ id: scene.id, kind: scene.kind, path: 'room.json' }],
  }
  let alternate = false
  const { plan, content } = await createEngine()
    .add(module2D({ scene: scene.id, shading: 'lit', pixelArt: true }), lightModule2D())
    .systems({ onDraw: [(renderer) => paint(renderer, alternate)] })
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
    alternate = !alternate
    draw()
  }
  const viewport = document.createElement('meta')
  viewport.name = 'viewport'
  viewport.content = 'width=device-width, initial-scale=1, viewport-fit=cover'
  document.head.append(viewport)
  document.body.style.cssText =
    'display:grid;place-items:center;margin:0;box-sizing:border-box;height:100dvh;background:#100e1a;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'
  canvas.tabIndex = 0
  canvas.setAttribute('role', 'button')
  canvas.setAttribute('aria-label', label)
  canvas.addEventListener('click', toggle)
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') toggle()
  })
  document.body.append(canvas)
  function fit() {
    const style = getComputedStyle(document.body)
    const clientWidth = document.body.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    const clientHeight = document.body.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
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
