import { lantern } from '../src/light/lamps.ts'
import { expect, mock, test } from 'bun:test'
import {
  takeFacing,
  takeListener3D,
  createSimulation,
  createSimulationHost,
  defineGame,
  drawFrame,
  engineFor,
  gameFromPlan,
  newState,
  placeSubject,
  restartSimulation,
  step,
  swapContent,
  swapPaused,
  openRenderer,
  type Renderer,
} from '@automataframework/core'
import { camera as drawCamera, drawBox, drawContactPool, module3D, plainLook, render } from '../src/index.ts'
import { cameraRig3D } from '../src/scene.ts'
import { defineLook3D } from '../src/look-definition/definition.ts'
import * as stages from '../src/look-engine/retro/nodes.ts'
import { lookState } from '../src/look-engine/state/state.ts'
import { lookNodes } from '../src/look-engine/graph/graph.ts'
import { commands3D } from '../src/draw/commands.ts'
import { manifest } from './lib/blockout/game.ts'
import { openView } from './lib/reference-view.ts'

mock.module('../src/stage/open.ts', () => ({ openView }))

test('module3D rejects an empty look list when building the plan', async () => {
  const source = defineGame({ modules: [module3D({ looks: [] })], start: () => ({}) })
  await expect(engineFor(source).build({ content: null })).rejects.toThrow('at least one look')
})

test('module3D registers content, isolates renderers and resets moving contacts before each frame', async () => {
  const position3D = { x: 0, y: 0, z: 0 }
  const camera = { position3D: { x: 0, y: 0, z: 4 }, target3D: position3D }
  const rendered: Renderer[] = []
  const plain = plainLook()
  expect(Object.keys(plain).toSorted()).toEqual(['fit', 'lighting', 'material', 'name', 'nodes', 'start'])
  const source = defineGame({
    modules: [
      module3D({
        looks: [plain],
        scene: 'room',
        look: 'plain',
        beforeDraw3D(draws, renderer) {
          expect(draws.camera).toBe(camera)
          expect(draws.figures).toEqual([])
          rendered.push(renderer)
        },
      }),
    ],
    start: () => ({}),
    systems: {
      onPrepare: [
        (_simulation, renderer) => {
          drawCamera(renderer, camera)
          drawBox(renderer, { position3D, owner: 7 })
          if (!rendered.length) drawContactPool(renderer, { position3D, radius: 1, strength: 0.5 })
        },
      ],
    },
  })
  const { plan } = await engineFor(source).build({ content: null })
  for (const kind of [
    'emitter',
    'scene3D',
    'figure3D',
    'sectors3D',
    'prop3D',
    'blueprint3D',
    'look3D',
    'atmosphere3D',
    'cameras3D',
  ])
    expect(plan.kinds.has(kind)).toBe(true)
  const own = createSimulationHost()
  const open = () =>
    openRenderer(plan, {
      host: own,
      parent: {} as HTMLElement,
      canvas: { style: {} } as HTMLCanvasElement,
      manifest: { ...manifest, content: [{ kind: 'scene3D', id: 'room', path: 'room.json' }] },
      async read(path) {
        expect(path).toBe('room.json')
        return new Blob([JSON.stringify({ format: 1, id: 'room', kind: 'scene3D', objects: [] })])
      },
    })
  const first = await open()
  const second = await open()
  try {
    const game = gameFromPlan(source, plan, first)
    const state = newState(game, { players: 1, seed: 1 }, own)
    const frame = () => drawFrame(game, state)
    frame()
    expect(first.shared(commands3D).contactPools).toHaveLength(1)
    expect(second.shared(commands3D).contactPools).toHaveLength(0)
    expect((await first.shared(render).readTargets()).owner).toContain(7)
    frame()
    expect(first.shared(commands3D).contactPools).toHaveLength(0)
    expect(rendered).toEqual([first, first])
  } finally {
    plan.destroy()
  }
})

test('the stage reports rig facing even when a different shot drives the audio listener', async () => {
  const listed = { ...manifest, content: [{ kind: 'cameras3D', id: 'rig', path: 'rig.json' }] }
  const fixed = { position3D: { x: 3, y: 8, z: 1 }, target3D: { x: 6, y: 0, z: 1 } }
  const rig = { format: 3, kind: 'cameras3D', id: 'rig', mode: 'fixed', fixed }
  const read = async (path: string) => new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? listed : rig))
  const shot = { position3D: { x: 0, y: 1, z: 4 }, target3D: { x: 0, y: 1, z: 0 } }
  const source = defineGame({
    modules: [module3D({ looks: [plainLook()] })],
    systems: { onPrepare: [(_view, renderer) => drawCamera(renderer, shot)] },
  })
  const { plan, content } = await engineFor(source).build({ read })
  using own = createSimulationHost()
  try {
    const renderer = await openRenderer(plan, {
      host: own,
      parent: {} as HTMLElement,
      canvas: { style: {} } as HTMLCanvasElement,
      manifest: listed,
      read: async (path) => new Blob([await read(path)]),
    })
    const simulation = createSimulation(plan, content, { players: 1, seed: 1 })
    drawFrame(simulation, renderer)
    expect(takeFacing(own)).toBeUndefined()
    takeListener3D(own)
    cameraRig3D(simulation, 'rig')
    drawFrame(simulation, renderer)
    expect(takeFacing(own)).toEqual({ position2D: { x: 3, y: 1 }, degrees: 90 })
    expect(takeListener3D(own)?.position3D).toEqual(shot.position3D)
  } finally {
    plan.destroy()
  }
})

/** Opens a scene file that holds one crate, and keeps where each frame drew it. */
async function crateScene() {
  const listed = {
    ...manifest,
    assets: [{ id: 'crate', kind: 'model3D' as const, path: 'crate.glb' }],
    content: [{ kind: 'scene3D', id: 'room', path: 'room.json' }],
  }
  const read = (x: number) => async (path: string) => {
    const objects = [{ id: 'crate', model: 'crate', position3D: { x, y: 0, z: 0 } }]
    const file = path === 'automata.json' ? listed : { format: 1, id: 'room', kind: 'scene3D', objects }
    return new TextEncoder().encode(JSON.stringify(file))
  }
  const drawn: unknown[] = []
  const source = defineGame({
    modules: [module3D({ looks: [plainLook()], scene: 'room', look: 'plain' })],
    systems: {
      onDraw: [
        (renderer) => {
          const commands = renderer.shared(commands3D)
          drawn.push({ ...commands.pool[0]!.placement.position3D })
          commands.count = 0 // The crate has no model file, so nothing may reach the backend.
        },
      ],
    },
  })
  const { plan, content } = await engineFor(source).build({ read: read(1) })
  const { content: edited } = await engineFor(source).build({ read: read(3) })
  const renderer = await openRenderer(plan, {
    parent: {} as HTMLElement,
    canvas: { style: {} } as HTMLCanvasElement,
    manifest: { ...listed, assets: [] },
    read: async (path) => new Blob([await read(1)(path)]),
  })
  const simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  return { plan, renderer, simulation, edited, drawn }
}

test('a thing that placeSubject moved is drawn where it stands now', async () => {
  const { plan, renderer, simulation, drawn } = await crateScene()
  try {
    drawFrame(simulation, renderer)
    placeSubject(simulation, 'crate', { x: 5, y: 6, z: 7 })
    drawFrame(simulation, renderer)
    expect(drawn).toEqual([
      { x: 1, y: 0, z: 0 },
      { x: 5, y: 6, z: 7 },
    ])
  } finally {
    plan.destroy()
  }
})

test('a live edit of the scene file is drawn, also when the run moved nothing', async () => {
  const { plan, renderer, simulation, edited, drawn } = await crateScene()
  try {
    drawFrame(simulation, renderer)
    expect(swapContent(simulation, edited)).toEqual(['room'])
    drawFrame(simulation, renderer)
    expect(drawn).toEqual([
      { x: 1, y: 0, z: 0 },
      { x: 3, y: 0, z: 0 },
    ])
  } finally {
    plan.destroy()
  }
})

test('an edit of a paused scene is drawn at once, and a thing that the run moved stays where it is', async () => {
  const { plan, renderer, simulation, edited, drawn } = await crateScene()
  try {
    step(simulation, [])
    swapPaused(renderer, simulation, edited)
    placeSubject(simulation, 'crate', { x: 5, y: 6, z: 7 })
    drawFrame(simulation, renderer)
    expect(drawn).toEqual([
      { x: 3, y: 0, z: 0 },
      { x: 5, y: 6, z: 7 },
    ])
  } finally {
    plan.destroy()
  }
})

test('a Vintage lamp updated during game preparation is blended before drawing', async () => {
  const vintage = lookState({ stages, retro: {}, build: lookNodes })
  const look = defineLook3D('plain', plainLook().start, undefined, async () => ({
    nodes: () => [],
    prepareLights: vintage.prepareLights,
  }))
  const pictures: number[] = []
  const source = defineGame({
    modules: [module3D({ looks: [look], look: 'plain' })],
    start: () => ({}),
    systems: {
      onPrepare: [
        (view) => {
          void vintage.update({
            retro: {
              pointLights: [
                {
                  ...lantern({ x: view.state.tick * 4, y: 0, z: 0 }, 'none', 1000, 1, [1, 1, 1]),
                  id: 'torch',
                },
              ],
            },
          })
        },
      ],
      onDraw: [
        () => {
          pictures.push(vintage.settings.pointLights![0]!.position3D.x)
        },
      ],
    },
  })
  const { plan } = await engineFor(source).build({ content: null })
  const own = createSimulationHost()
  try {
    const renderer = await openRenderer(plan, {
      host: own,
      parent: {} as HTMLElement,
      canvas: { style: {} } as HTMLCanvasElement,
      manifest: { ...manifest, content: [] },
      read: async () => new Blob(),
    })
    const game = gameFromPlan(source, plan, renderer)
    const state = newState(game, { players: 1, seed: 1 }, own)
    drawFrame(game, state)
    step(game, state, [])
    drawFrame(game, state, 0, 0.5)
    drawFrame(game, state)
    expect(pictures).toEqual([0, 2, 4])
  } finally {
    plan.destroy()
  }
})

test('40 runs share one stage, each starts without the frames of the last, and the stage closes once', async () => {
  const log: string[] = []
  const look = defineLook3D('plain', plainLook().start, undefined, async () => {
    log.push('open')
    return { nodes: () => [], shutdown: () => void log.push('forget'), destroy: () => void log.push('close') }
  })
  const source = defineGame({ modules: [module3D({ looks: [look], look: 'plain' })], start: () => ({}) })
  const { plan, content } = await engineFor(source).build({ content: null })
  const renderer = await openRenderer(plan, {
    parent: {} as HTMLElement,
    canvas: { style: {} } as HTMLCanvasElement,
    manifest: { ...manifest, content: [] },
    read: async () => new Blob(),
  })
  const stage = renderer.shared(render)
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  for (let run = 0; run < 40; run++) {
    drawFrame(simulation, renderer)
    renderer.shutdown()
    restartSimulation(simulation, { players: 1, seed: run })
    expect(renderer.shared(render)).toBe(stage)
  }
  expect(log.splice(0)).toEqual(['open', ...Array.from({ length: 40 }, () => 'forget')])
  renderer.destroy()
  renderer.destroy()
  expect(log).toEqual(['close'])
  expect(() => drawFrame(simulation, renderer)).toThrow('is destroyed')
})
