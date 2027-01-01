import { readFileSync } from 'node:fs'
import { compose, look, resolveScene } from '../../../src/scene.ts'
import {
  cameraShake,
  contentValue,
  createEngine,
  createFeel,
  createSimulation,
  createSimulationHost,
  drawFrame,
  Events,
  newState,
  openRenderer,
  picking,
  sceneLighting,
  stageCards2D,
  step,
} from '@automataframework/core'
import { swayState } from '../../../src/cameras/sway/state.ts'
import * as camera from '../../../src/cameras/camera.ts'
import { commands3D } from '../../../src/draw/commands.ts'
import type { FrameDraws } from '../../../src/figure-draw/frame.ts'
import { lampFrame } from '../../../src/light/lamps.ts'
import * as listener from '../../../src/stage/frame/listener.ts'
import { openSurface3D } from '../../../src/stage/stage.ts'
import { fixtureStage } from '../../lib/stage.ts'
import { defineLook3D, plainLook, type LookDefinition } from '../../../src/look-definition/definition.ts'
import { expect, mock, spyOn, test } from 'bun:test'

import { blockout, manifest } from '../../lib/blockout/game.ts'
import { openView } from '../../lib/reference-view.ts'

const open = mock(openView)
mock.module('../../../src/stage/open.ts', () => ({ openView: open }))

async function render(looks: LookDefinition[]) {
  using own = createSimulationHost()
  const stage = await fixtureStage(
    { looks },
    own,
  )({
    manifest: { ...manifest, look3D: 'plain' },
    parent: {} as HTMLElement,
    canvas: { style: {} } as HTMLCanvasElement,
    pixelArt: false,
    read: async () => new Blob(),
  })
  expect(stage.shakesItself?.()).toBe(true)
  const game = blockout()
  stage.draw(game, newState(game, { players: 1, seed: 1 }, own))
  const targets = await stage.readTargets3D()
  stage.release()
  return targets
}

test('a game can wrap Plain without changing what the built-in look draws', async () => {
  const draw = mock(() => {})
  const original = await render([])
  expect(original.owner).toContain(5)
  expect(await render([plainLook('plain', draw)])).toEqual(original)
  expect(draw).toHaveBeenCalledTimes(1)
})

test('each look cell replaces the shell cap and the device still limits the canvas', async () => {
  using own = createSimulationHost()
  const device = Object.getOwnPropertyDescriptor(globalThis, 'devicePixelRatio')
  Object.defineProperty(globalThis, 'devicePixelRatio', { value: 3, configurable: true })
  try {
    const pipeline = { ...plainLook(), name: 'test', lighting: 'physical' }
    const stage = await fixtureStage(
      { looks: [pipeline], look: 'modern' },
      own,
    )({
      manifest,
      parent: {} as HTMLElement,
      canvas: { style: {} } as HTMLCanvasElement,
      pixelArt: false,
      read: async () => new Blob(),
    })
    stage.fit(320, 180)
    stage.limitPixelRatio(1)
    const levels = ['low', 'medium', 'high', 'ultra'] as const
    const file = readFileSync('packages/examples-3d/modern/public/content/modern.json', 'utf8')
    const { passes } = contentValue(look, JSON.parse(file))
    expect(levels.map((level) => passes[level].pixelRatio)).toEqual([1.5, 2, 2, 2.5])
    for (const cap of [1, 1.5, Infinity]) {
      stage.limitPixelRatio(cap)
      for (const level of levels) {
        stage.looks!.setQuality(level)
        expect(stage.canvas.width).toBe(320 * Math.min(3, cap))
      }
    }
    stage.limitPixelRatio(1)
    stage.setLook({ passes })
    for (const level of levels) {
      stage.looks!.setQuality(level)
      expect(stage.canvas.width).toBe(320 * passes[level].pixelRatio!)
    }
    stage.setLook({ lighting: 'missing' })
    expect(stage.look().lighting).toBe('missing')
    expect(stage.looks!.current()).toBe('test')
    stage.release()
  } finally {
    if (device) Object.defineProperty(globalThis, 'devicePixelRatio', device)
    else Reflect.deleteProperty(globalThis, 'devicePixelRatio')
  }
})

test('a hit shakes projection, figures and the graph together while audio, lights, photos and cards stay steady', async () => {
  const feel = createFeel({
    format: 1,
    id: 'feel',
    kind: 'feel',
    entries: [{ id: 'hit', event: 'hit', camera: { trauma: 1 } }],
  })
  const { plan, content } = await createEngine()
    .add(feel, { name: '2d', build: (engine) => engine.shared(stageCards2D) })
    .shared(picking, commands3D, swayState)
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 7 })
  const parent = {} as HTMLElement
  using renderer = await openRenderer(plan, { parent })
  const canvas = { style: {} } as HTMLCanvasElement
  const view = await openView(canvas)
  open.mockResolvedValueOnce(view)
  using graph = spyOn(view.graph, 'draw')
  using matrices = spyOn(camera, 'matricesForShot')
  using listen = spyOn(listener, 'listenFromShot')
  const beforeDraw3D = mock((frame: FrameDraws) => frame.camera)
  const lights = lampFrame('retro')
  const pipeline = defineLook3D('plain', plainLook().start, undefined, async () => ({
    nodes: () => [],
    lampFrame: lights,
  }))
  const stage = await openSurface3D(
    renderer,
    { manifest, parent, canvas, pixelArt: false, read: async () => new Blob() },
    { look: 'plain', looks: [pipeline], beforeDraw3D },
  )
  const drawing = renderer.shared(commands3D)
  function present() {
    expect(cameraShake(renderer)).toBeDefined()
    stage.present()
    expect(stage.shakesItself?.()).toBe(true)
    const drawn = graph.mock.lastCall![1]
    expect(matrices.mock.lastCall![0]).toBe(drawn)
    expect(beforeDraw3D.mock.lastCall![0].camera).toBe(drawn)
    return drawn
  }
  try {
    expect(stage.shakesItself?.()).toBe(true)
    simulation.trigger(Events.hit)
    step(simulation, [])
    stage.begin()
    drawFrame(simulation, renderer, 0, 0.5)
    const shot = { position3D: { x: 0, y: 0, z: 4 }, target3D: { x: 0, y: 0, z: 0 } }
    drawing.shot = shot
    const shaken = present()
    expect(shaken.position3D).not.toEqual(shot.position3D)
    expect(shaken.target3D).not.toEqual(shot.target3D)
    expect(listen.mock.lastCall![1]).toBe(shot)
    expect(lights.focus).toBe(shot.target3D)

    stage.begin()
    drawing.shot = shot
    drawing.rig = { shot, saved: shot, fades: {}, photo: { filter: 'none', exposure: 0 } }
    expect(present()).toBe(shot)

    stage.begin()
    drawing.rig = undefined
    renderer.shared(stageCards2D).read = () => ({
      front: 1,
      back: 0,
      area: { left: 0, top: 0, width: 10, height: 8 },
      cards: [],
      lights: [],
      background: '#000000',
    })
    const card = present()
    expect(card.position3D).toEqual({ x: 5, y: -4, z: 2 })
    expect(card.target3D).toBe(lights.focus)
  } finally {
    stage.release()
  }
})

test('second views draw the current scene and clear it when the stage leaves the room', async () => {
  let current: ReturnType<typeof resolveScene> | undefined
  const { plan, content } = await createEngine()
    .shared(picking, commands3D, swayState, sceneLighting)
    .systems({ onPrepare: [(view) => stage.prepareLights(view, current)] })
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 7 })
  const parent = {} as HTMLElement
  using renderer = await openRenderer(plan, { parent })
  const canvas = { style: {} } as HTMLCanvasElement
  const stage = await openSurface3D(renderer, {
    manifest,
    parent,
    canvas,
    pixelArt: false,
    read: async () => new Blob(),
  })
  const room = resolveScene({ id: 'room', kind: 'scene3D', format: 2, objects: [] })
  const projection = compose({ x: 0, y: 0, z: 0 })
  try {
    for (current of [room, undefined]) {
      stage.begin()
      drawFrame(simulation, renderer)
      const second = stage.views.list(projection, () => {})
      expect(second.scene).toBe(current)
    }
  } finally {
    stage.release()
  }
})
