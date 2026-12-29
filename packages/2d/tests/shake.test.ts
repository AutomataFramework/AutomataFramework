import { expect, test } from 'bun:test'
import {
  cameraShake,
  createEngine,
  createFeel,
  createSimulation,
  drawFrame,
  Events,
  openRenderer,
  rendererHost,
  setMotion,
  step,
} from '@automataframework/core'
import { shakenCamera } from '../src/camera/shake.ts'
import { gameArea, sortLayers } from '../src/camera/projection.ts'

const camera = { position2D: { x: 80, y: 45 }, zoom: 2 }
const sample = { amount: 1, across: 0.25, up: -0.5, roll: 1, kick2D: { x: 0.5, y: 0.3 } }

test('shake combines noise and kick in screen pixels before zoom and pixel snapping', () => {
  const drawn = shakenCamera(camera, sample)
  expect(drawn.position2D).toEqual({ x: 84.25, y: 46.25 })
  const area = { left: 0, top: 0, width: 160, height: 90 }
  const stage = { ...area, area, planes: sortLayers(), camera: drawn, pixelArt: true }
  expect(gameArea(stage)).toMatchObject({ left: 44.5, top: 24, width: 80, height: 45 })
  expect(camera.position2D).toEqual({ x: 80, y: 45 })
})

test('200 percent shake respects both screen caps and all four follow limits', () => {
  const limits = { left: 78, top: 42, width: 4, height: 6 }
  for (const sign of [-1, 1]) {
    const hit = { ...sample, across: 2 * sign, up: 2 * sign, kick2D: { x: sign, y: sign } }
    expect(shakenCamera(camera, hit).position2D).toEqual({ x: 80 + 14 * sign, y: 45 - 11 * sign })
    expect(shakenCamera(camera, hit, limits).position2D).toEqual({ x: 80 + 2 * sign, y: 45 - 3 * sign })
  }
})

test('reduced motion halves then removes the drawn displacement including kick', async () => {
  const { plan, content } = await createEngine()
    .add(
      createFeel({
        format: 1,
        id: 'feel',
        kind: 'feel',
        entries: [{ id: 'hit', event: 'hit', camera: { trauma: 0.75, kickPercent: 50 } }],
      }),
    )
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 7 })
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  simulation.trigger(Events.hit, { direction3D: { x: 1, y: 0, z: 0 } })
  step(simulation, [])
  drawFrame(simulation, renderer, 0, 0.5)
  const full = shakenCamera(camera, cameraShake(renderer)!)
  expect(full.position2D.x).not.toBe(80)
  setMotion(1, rendererHost(renderer))
  const less = shakenCamera(camera, cameraShake(renderer)!)
  expect(less.position2D.x - 80).toBeCloseTo((full.position2D.x - 80) / 2, 9)
  expect(less.position2D.y - 45).toBeCloseTo((full.position2D.y - 45) / 2, 9)
  setMotion(2, rendererHost(renderer))
  expect(cameraShake(renderer)).toBeUndefined()
})
