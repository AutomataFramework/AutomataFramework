import { expect, mock, test } from 'bun:test'
import {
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
import { camera3D, drawBox3D, drawContactPool3D, module3D, plainLook3D, render3D } from '../src/index.ts'
import { adapterOf, defineLook3D } from '../src/module/adapter.ts'
import { adapter3D } from '../src/vintage/settings/adapter.ts'
import { commands3D } from '../src/draw/commands.ts'
import { manifest } from './lib/blockout/game.ts'
import { referenceBackend3D } from './lib/reference-backend.ts'

mock.module('../src/stage/open.ts', () => ({ openBackend3D: referenceBackend3D }))

test('module3D rejects an empty look list when building the plan', async () => {
  const source = defineGame({ modules: [module3D({ looks: [] })], start: () => ({}) })
  await expect(engineFor(source).build({ content: null })).rejects.toThrow('at least one look')
})

test('module3D registers content, isolates renderers and resets moving contacts before each frame', async () => {
  const position3D = { x: 0, y: 0, z: 0 }
  const camera = { position3D: { x: 0, y: 0, z: 4 }, target3D: position3D }
  const rendered: Renderer[] = []
  const plain = plainLook3D()
  expect(Object.keys(plain)).toEqual(['name'])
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
          camera3D(renderer, camera)
          drawBox3D(renderer, { position3D, owner: 7 })
          if (!rendered.length) drawContactPool3D(renderer, { position3D, radius: 1, strength: 0.5 })
        },
      ],
    },
  })
  const { plan } = await engineFor(source).build({ content: null })
  for (const kind of [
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
    expect((await first.shared(render3D).readTargets()).owner).toContain(7)
    frame()
    expect(first.shared(commands3D).contactPools).toHaveLength(0)
    expect(rendered).toEqual([first, first])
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
    modules: [module3D({ looks: [plainLook3D()], scene: 'room', look: 'plain' })],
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
  const vintage = adapter3D({})
  const look = defineLook3D('plain', {
    async open() {
      return { ...(await adapterOf(plainLook3D()).open()), prepareLights: vintage.prepareLights }
    },
  })
  const pictures: number[] = []
  const source = defineGame({
    modules: [module3D({ looks: [look], look: 'plain' })],
    start: () => ({}),
    systems: {
      onPrepare: [
        (view) => {
          vintage.update({
            pointLights: [
              {
                id: 'torch',
                position3D: { x: view.state.tick * 4, y: 0, z: 0 },
                radius: 1,
                colour: [1, 1, 1],
                strength: 1,
              },
            ],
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
  const look = defineLook3D('plain', {
    async open() {
      const pipeline = await adapterOf(plainLook3D()).open()
      return {
        ...pipeline,
        open(...args) {
          log.push('open')
          pipeline.open(...args)
        },
        shutdown: () => void log.push('forget'),
        close() {
          log.push('close')
          pipeline.close()
        },
      }
    },
  })
  const source = defineGame({ modules: [module3D({ looks: [look], look: 'plain' })], start: () => ({}) })
  const { plan, content } = await engineFor(source).build({ content: null })
  const renderer = await openRenderer(plan, {
    parent: {} as HTMLElement,
    canvas: { style: {} } as HTMLCanvasElement,
    manifest: { ...manifest, content: [] },
    read: async () => new Blob(),
  })
  const stage = renderer.shared(render3D)
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  for (let run = 0; run < 40; run++) {
    drawFrame(simulation, renderer)
    renderer.shutdown()
    restartSimulation(simulation, { players: 1, seed: run })
    expect(renderer.shared(render3D)).toBe(stage)
  }
  expect(log.splice(0)).toEqual(['open', ...Array.from({ length: 40 }, () => 'forget')])
  renderer.destroy()
  renderer.destroy()
  expect(log).toEqual(['close'])
  expect(() => drawFrame(simulation, renderer)).toThrow('is destroyed')
})
