import { clamp, createSimulation, defineGame, drawFrame, engineFor, openRenderer } from '@automataframework/core'
import { camera, module3D, render } from '@automataframework/3d'
import {
  createLook,
  vintage as vintagePreset,
  modern as modernPreset,
  type PointLight,
} from '@automataframework/3d/look'

import { at, library } from './room.ts'
import { portrait } from './figures.ts'

function lamp(position3D: PointLight['position3D'], modern: boolean): PointLight {
  return {
    id: '',
    position3D,
    lamp: modern ? 'interior' : 'none',
    range: modern ? 3 : 2.8,
    colour: modern ? [1, 0.34, 0.08] : [1, 0.44, 0.14],
    power: { retro: 0.77, physical: 4600 },
    axis3D: at(0, 0, 0),
    cone: { inner: 0, outer: 0 },
    shadow: false,
    reserved: [0, 0],
  }
}

async function openLibrary() {
  const viewport = document.documentElement
  const canvas = document.querySelector('canvas')!
  const direction = at(-0.57, 0.82, 0.82)
  const lamps = [at(-1.43, 2.05, -0.35), at(1.43, 2.05, -0.35)] as const
  const vintage = createLook(vintagePreset, {
    sun: { direction3D: direction, sunKey: 'day', colour: [1, 0.87, 0.78], strength: 0.73 },
    lamps: lamps.map((position3D) => lamp(position3D, false)),
  })
  const modern = createLook(modernPreset, {
    sun: { direction3D: direction, colour: [1, 1, 1], strength: 1, lux: 72000 },
    lamps: lamps.map((position) => lamp(position, true)),
    film: { manualEV100: 15.15 },
  })
  let angle = 0
  let look = new URLSearchParams(location.search).get('look') === 'modern' ? 'modern' : 'vintage'
  const game = defineGame({
    modules: [module3D({ looks: [vintage, modern], look })],
    start: () => ({}),
    systems: {
      onPrepare: [
        (_, renderer) => {
          camera(renderer, {
            position3D: at(angle, 2.12, 5.3),
            target3D: at(0, 1.02, 0),
            // The stage expands vertically in portrait. Keep both figures within the width of the rug.
            fieldOfView: clamp((viewport.clientWidth / viewport.clientHeight) * 32, 21, 36),
            near: 0.1,
            far: 24,
          })
          library(renderer, look === 'modern')
        },
      ],
    },
  })
  const { plan, content } = await engineFor(game).build({ content: null })
  const renderer = await openRenderer(plan, {
    canvas,
    parent: document.body,
    manifest: {
      format: 1,
      id: 'library',
      name: 'The night library',
      size: [640, 360],
      languages: ['en'],
      start: 'play',
      content: [],
      assets: ['keeper', 'courier'].map((id) => ({ kind: 'image', id, path: id + '.png' })),
    },
    read: portrait,
  })
  const simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const stage = renderer.shared(render)
  stage.limitPixelRatio(2)
  stage.quality(1)
  function applyLook() {
    const { passes } = stage.look(look)
    if (look === 'vintage') stage.setLook3D({ passes: { ...passes, low: { ...passes.low, bloom: 0 } } })
  }
  applyLook()
  function paint() {
    drawFrame(simulation, renderer)
    canvas.dataset.look = stage.look3D().preset
    canvas.dataset.angle = String(angle)
  }
  function resize() {
    stage.fit(viewport.clientWidth, viewport.clientHeight)
    paint()
  }
  function move(delta: number) {
    angle = clamp(angle + delta, -1.6, 1.6)
    paint()
  }
  function switchLook() {
    look = look === 'modern' ? 'vintage' : 'modern'
    applyLook()
    paint()
  }
  let start = 0
  canvas.addEventListener('pointerdown', (event) => {
    start = event.clientX
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', (event) => {
    if (canvas.hasPointerCapture(event.pointerId)) move((-event.movementX * 4) / viewport.clientWidth)
  })
  canvas.addEventListener('pointerup', (event) => {
    if (Math.abs(event.clientX - start) < 4) switchLook()
  })
  window.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') move(-0.25)
    if (event.key === 'ArrowRight') move(0.25)
    if (event.key === ' ') switchLook()
  })
  window.addEventListener('resize', resize)
  resize()
}
await openLibrary()
