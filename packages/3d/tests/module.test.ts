import { expect, mock, test } from 'bun:test'
import {
  createContext,
  defineGame,
  drawFrame,
  engineFor,
  gameFromPlan,
  newState,
  openRenderer,
  provide,
  type Renderer,
} from '@automataframework/core'
import { camera3D, drawBox3D, drawContactPool3D, module3D, plainLook3D, render3D } from '../src/index.ts'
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
  for (const kind of ['scene3D', 'figure3D', 'sectors3D', 'look3D', 'cameras3D'])
    expect(plan.kinds.has(kind)).toBe(true)
  const own = createContext()
  const open = () =>
    provide(own, () =>
      openRenderer(plan, {
        parent: {} as HTMLElement,
        canvas: { style: {} } as HTMLCanvasElement,
        manifest: { ...manifest, content: [{ kind: 'scene3D', id: 'room', path: 'room.json' }] },
        async read(path) {
          expect(path).toBe('room.json')
          return new Blob([JSON.stringify({ format: 1, id: 'room', kind: 'scene3D', objects: [] })])
        },
      }),
    )
  const first = await open()
  const second = await open()
  try {
    const game = gameFromPlan(source, plan, first)
    const state = provide(own, () => newState(game, { players: 1, seed: 1 }))
    const frame = () => provide(own, () => drawFrame(game, state))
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
