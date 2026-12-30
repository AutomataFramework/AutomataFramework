import { createEngine, createSimulation, drawFrame, openRenderer, type Manifest } from '@automataframework/core'
import { openRenderOwner, paletteSnapFilter } from '@automataframework/core/render'
import { module2D, stage2D } from '@automataframework/2d'
import { lightModule2D, lightReport2D } from '@automataframework/2d/light'
import { instrument } from './measure.ts'
import { court, images, palette, room } from './room.ts'

type Mode = 'pixel-art' | 'smooth'
type Scene = 'reference' | 'cap-stress'
type Options = { mode: Mode; scene: Scene; frames?: number; device?: string; api?: 'webgpu' | 'webgl2' }

async function open({ mode, scene, api }: Options) {
  const canvas = document.createElement('canvas')
  const owner = await openRenderOwner(canvas, api === 'webgl2' ? { api } : {})
  if (api && owner.gpu.api !== api) throw Error('Expected ' + api + ', got ' + owner.gpu.api)
  const timer = instrument(owner)
  const art = images()
  const manifest: Manifest = {
    format: 1,
    id: 'budget',
    name: 'Lantern court',
    languages: ['en'],
    start: 'play',
    size: [640, 360],
    grows: 'both',
    assets: [...art.keys()].map((id) => ({ id, kind: 'image', path: id + '.png' })),
    content: [room, palette].map(({ id, kind }) => ({ id, kind, path: id + '.json' })),
  }
  const files = new Map([
    ['automata.json', JSON.stringify(manifest)],
    ['court.json', JSON.stringify(room)],
    ['dusk.json', JSON.stringify(palette)],
  ])
  const benchmark = court(scene === 'cap-stress', timer.start)
  let paint = benchmark
  const { plan, content } = await createEngine()
    .add(
      module2D({ scene: room.id, shading: 'lit', pixelArt: mode === 'pixel-art', filters: [paletteSnapFilter] }),
      lightModule2D({ quality: 'medium' }),
    )
    .systems({ onDraw: [(renderer) => paint(renderer)] })
    .build({ read: async (path) => new TextEncoder().encode(files.get(path)!) })
  const renderer = await openRenderer(plan, {
    canvas,
    parent: document.body,
    manifest,
    read: async (path) => (files.has(path) ? new Blob([files.get(path)!]) : art.get(path.slice(0, -4))!),
  })
  const simulation = createSimulation(plan, content, { players: 1, seed: 8 })
  const stage = renderer.shared(stage2D)
  stage.limitPixelRatio(1)
  return {
    canvas,
    fit(width: number, height: number) {
      stage.fit(width, height)
      const { view, canvas: box } = stage.view()
      paint = height > width ? court(scene === 'cap-stress', timer.start, view.bottom - view.top) : benchmark
      return box
    },
    timer,
    gpu: owner.gpu,
    report: () => lightReport2D(renderer),
    draw: () => drawFrame(simulation, renderer),
    close() {
      simulation.destroy()
      renderer.destroy()
    },
  }
}

export async function budget(options: Options) {
  const viewport = document.createElement('meta')
  viewport.name = 'viewport'
  viewport.content = 'width=device-width, initial-scale=1, viewport-fit=cover'
  document.head.append(viewport)
  document.body.style.cssText = 'overflow:clip;margin:0;width:100vw;height:100dvh'
  const { canvas, fit: fitStage, timer, gpu, draw, report, close } = await open(options)
  canvas.style.position = 'absolute'
  canvas.setAttribute('aria-label', 'Lantern court')
  document.body.prepend(canvas)
  let measuring = false
  let resized = false
  function fit() {
    if (measuring) {
      resized = true
      return
    }
    const { left, top } = fitStage(document.body.clientWidth, document.body.clientHeight)
    Object.assign(canvas.style, { left: left + 'px', top: top + 'px', objectFit: 'fill' })
    draw()
  }
  fit()
  window.addEventListener('resize', fit)
  window.addEventListener(
    'pagehide',
    () => {
      window.removeEventListener('resize', fit)
      close()
    },
    { once: true },
  )
  return async () => {
    const scale = options.mode === 'pixel-art' ? 1 : 2
    await new Promise(requestAnimationFrame)
    measuring = true
    resized = false
    try {
      fitStage(640 * scale, 360 * scale)
      Object.assign(canvas.style, { left: '0', top: '0', width: '100%', height: '100%', objectFit: 'cover' })
      draw()
      const lighting = report()
      if (lighting.quality !== 'medium')
        throw Error(lighting.lowered.find((item) => item.setting === 'quality')?.reason)
      const measurements = await timer.measure(draw, options.frames)
      if (resized) throw Error('The view changed during measurement. Run again in one orientation.')
      if (measurements.width !== 640 * scale || measurements.height !== 360 * scale)
        throw Error('Unexpected lighting resolution.')
      return {
        label: 'Real-device performance not measured',
        device: options.device || gpu.name || 'Unspecified',
        systemAndBrowser: navigator.userAgent,
        backend: gpu.api,
        resolution: [screen.width, screen.height].map((value) => Math.round(value * devicePixelRatio)).join(' × '),
        orientation: innerWidth > innerHeight ? 'landscape' : 'portrait',
        scene: options.scene,
        mode: options.mode,
        lighting,
        ...measurements,
      }
    } finally {
      measuring = false
      fit()
    }
  }
}

const milliseconds = (value: number) => value.toFixed(2) + ' ms'

export async function page() {
  const query = new URLSearchParams(location.search)
  const scene = query.get('scene') === 'cap-stress' ? 'cap-stress' : 'reference'
  const mode = query.get('mode') === 'smooth' ? 'smooth' : 'pixel-art'
  const button = document.querySelector('button')!
  const output = document.querySelector('output')!
  const device = document.querySelector('input')!
  const options: Options = { scene, mode }
  document.querySelector<HTMLSelectElement>('#scene')!.value = scene
  document.querySelector<HTMLSelectElement>('#mode')!.value = mode
  const measure = await budget(options)
  button.disabled = false
  button.addEventListener('click', async () => {
    button.disabled = true
    options.device = device.value
    output.textContent = 'Measuring 600 frames…'
    try {
      const result = await measure()
      const { lighting, allocations, gpu } = result
      output.textContent = [
        result.label,
        [result.device, result.backend, result.orientation, result.resolution].join(' · '),
        result.systemAndBrowser,
        [result.scene, result.mode, lighting.quality, result.width + ' × ' + result.height].join(' · '),
        lighting.lights +
          ' lights · ' +
          lighting.shadowLights +
          ' shadow rows · ' +
          lighting.segments +
          ' edges · ' +
          lighting.groundShadows +
          ' ground shadows',
        '600 frames · median ' + milliseconds(result.median) + ' · p95 ' + milliseconds(result.p95),
        'GPU (' + gpu.method + ') ' + milliseconds(gpu.milliseconds) + ' · CPU prepare ' + milliseconds(result.prepare),
        'After frame 60 · ' + allocations.textures + ' textures · ' + allocations.buffers + ' buffers',
      ].join('\n')
    } catch (error) {
      output.textContent = String(error)
    } finally {
      button.disabled = false
    }
  })
}
