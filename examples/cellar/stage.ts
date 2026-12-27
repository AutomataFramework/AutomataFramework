import {
  createEngine,
  createSimulation,
  drawFrame,
  openRenderer,
  type Manifest,
  type Renderer,
} from '@automataframework/core'
import { openRenderOwner } from '@automataframework/core/render'
import { module2D, stage2D, type Scene2D, type Tilemap2D } from '@automataframework/2d'
import { lightModule2D, lightReport2D } from '@automataframework/2d/light'

export function* rooms(renderer: Renderer, height: number, offset = 0) {
  const { left, top, right, bottom } = renderer.shared(stage2D).view().view
  for (let band = Math.floor((top + offset) / height); band * height - offset < bottom; band++)
    for (let column = Math.floor(left / 640); column * 640 < right; column++)
      yield { x: column * 640, y: band * height - offset, column, band }
}

export async function showRoom(
  api: 'webgpu' | 'webgl2' | undefined,
  scene: Scene2D,
  images: Map<string, Promise<Blob>>,
  label: string,
  paint: (renderer: Renderer, alternate: boolean) => void,
  map?: Tilemap2D,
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
    grows: 'both',
    assets: [...images.keys()].map((id) => ({ id, kind: 'image', path: id + '.png' })),
    content: [
      { id: scene.id, kind: scene.kind, path: 'room.json' },
      ...(map ? [{ id: map.id, kind: map.kind, path: 'map.json' }] : []),
    ],
  }
  let alternate = false
  const { plan, content } = await createEngine()
    .add(module2D({ scene: scene.id, shading: 'lit', pixelArt: true }), lightModule2D())
    .systems({ onDraw: [(renderer) => paint(renderer, alternate)] })
    .build({
      read: async (path) =>
        new TextEncoder().encode(
          JSON.stringify(path === 'automata.json' ? manifest : path === 'map.json' ? map : scene),
        ),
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
    'position:relative;overflow:clip;margin:0;box-sizing:border-box;width:100vw;height:100dvh;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'
  canvas.style.position = 'absolute'
  canvas.tabIndex = 0
  canvas.setAttribute('role', 'button')
  canvas.setAttribute('aria-label', label)
  canvas.addEventListener('click', toggle)
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') toggle()
  })
  document.body.append(canvas)
  const stage = renderer.shared(stage2D)
  function fit() {
    const { clientWidth, clientHeight } = document.body
    const style = getComputedStyle(document.body)
    const left = parseFloat(style.paddingLeft)
    const top = parseFloat(style.paddingTop)
    stage.fit(clientWidth, clientHeight, {
      left,
      top,
      width: clientWidth - left - parseFloat(style.paddingRight),
      height: clientHeight - top - parseFloat(style.paddingBottom),
    })
    // Supplied canvases keep their own position, including the fractional overdraw at smaller scales.
    const { canvas: box } = stage.view()
    canvas.style.left = box.left + 'px'
    canvas.style.top = box.top + 'px'
    draw()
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
  return { backend: owner.gpu.api, report: lightReport2D(renderer) }
}
