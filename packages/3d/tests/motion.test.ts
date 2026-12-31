import { lantern } from '../src/light/lamps.ts'
import { readFileSync } from 'node:fs'
import { sceneSubjects3D, changeObject3D } from '../src/module/subjects.ts'
import { scene3D } from '../src/module/scene.ts'
import { manifest } from './lib/blockout/game.ts'
import { expect, spyOn, test } from 'bun:test'
import {
  createEngine,
  defineGame,
  engineFor,
  sharedDeepMap,
  createSimulation,
  drawFrame,
  Events,
  hashState,
  openRenderer,
  restoreState,
  serialize,
  step,
  swapContent,
  type Renderer,
} from '@automataframework/core'
import {
  camera,
  drawBox,
  drawPlane,
  drawCapsule,
  drawContactPool,
  light as drawLight,
  drawFigure,
  drawModel,
  drawScene,
} from '../src/index.ts'
import { pose as poseComponent, resolveScene } from '../src/scene.ts'
import { commands3D } from '../src/draw/commands.ts'
import { draws } from '../src/figure-draw/submit.ts'
import { compose } from '../src/geometry/matrix.ts'
import * as stages from '../src/look-engine/retro/nodes.ts'
import { lookState } from '../src/look-engine/state/state.ts'
import { lookNodes } from '../src/look-engine/graph/graph.ts'
import { lampAt, placementAt } from '../src/motion/motion.ts'

const position = (x: number) => ({ x, y: 0, z: 0 })
const turn = (degrees: number) => ({
  x: 0,
  y: 0,
  z: Math.sin((degrees * Math.PI) / 360),
  w: Math.cos((degrees * Math.PI) / 360),
})
const size = (scale: number) => ({ x: scale, y: scale, z: scale })
const pose = (x: number, degrees = 0, scale = 1) => ({
  matrices: [...compose(position(x), turn(degrees), size(scale))],
})

async function stage(prepare: (renderer: Renderer) => void) {
  const { plan, content } = await createEngine()
    .traits(poseComponent)
    .shared(commands3D)
    .systems({
      onPrepare: [
        (_view, renderer) => {
          const drawing = renderer.shared(commands3D)
          drawing.count = 0
          drawing.anonymous.clear()
          prepare(renderer)
        },
      ],
    })
    .build()
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const simulation = createSimulation(plan, content, { players: 1, seed: 3 })
  const drawing = renderer.shared(commands3D)
  draws(drawing.own).set('keeper', { parts: [], order: [0], layerMask: 1 })
  return {
    renderer,
    simulation,
    drawing,
    content,
    frame: (share = 1) => drawFrame(simulation, renderer, 0, share),
    tick() {
      renderer.beforeTick(simulation)
      step(simulation, [])
    },
    joints(index: number) {
      const { shape } = drawing.pool[index]!
      if (typeof shape === 'string' || !('data' in shape)) throw Error('Expected a figure')
      return shape.data.joints
    },
    [Symbol.dispose]: () => plan.destroy(),
  }
}

test('bark belongs to a draw and clears when the next frame reuses its slot', async () => {
  let options: { bark?: boolean } = { bark: true }
  using scene = await stage((renderer) => {
    const placement = { position3D: position(0), ...options }
    drawModel(renderer, 'trunk', placement)
    drawBox(renderer, placement)
    drawPlane(renderer, placement)
    drawCapsule(renderer, placement)
    drawFigure(renderer, 'keeper', pose(0), options)
  })
  scene.frame()
  const flags = () => scene.drawing.pool.map((entry) => entry.placement.bark)
  expect(flags()).toEqual([true, true, true, true, true])
  options = {}
  scene.frame()
  expect(flags()).toEqual([false, false, false, false, false])
})

test('a mesh, named scene object, lamp and camera move between ticks and cuts draw in place', async () => {
  let x = 0
  let light = position(0)
  const lamp = { position3D: position(0) }
  using scene = await stage((renderer) => {
    drawModel(renderer, 'crate', {
      owner: 7,
      position3D: position(x),
      rotation3D: turn(x ? -170 : 170),
      scale3D: size(1 + x),
    })
    drawScene(
      renderer,
      resolveScene({
        format: 1,
        kind: 'scene3D',
        id: 'room',
        objects: [{ id: 'box', model: 'crate', position3D: position(x) }],
      }),
    )
    camera(renderer, { position3D: { ...position(x), z: 4 }, target3D: position(x) })
    light = lampAt(renderer, lamp).position3D
  })
  const { simulation, drawing, renderer, content, frame, tick } = scene
  frame()
  tick()
  x = lamp.position3D.x = 4
  const hash = hashState(simulation)
  frame(0.5)
  const mesh = drawing.pool[0]!.placement
  expect(mesh.position3D.x).toBe(2)
  expect(mesh.scale3D?.x).toBe(3)
  expect(mesh.rotation3D?.w).toBeCloseTo(0)
  expect(drawing.pool[1]!.placement.position3D.x).toBe(2)
  expect(drawing.shot.position3D.x).toBe(2)
  expect(drawing.shot.target3D.x).toBe(2)
  expect(light.x).toBe(2)
  frame()
  expect(mesh.position3D.x).toBe(4)
  expect(hashState(simulation)).toBe(hash)
  for (const cut of [
    () => simulation.trigger(Events.teleported, undefined),
    () => swapContent(simulation, content),
    () => restoreState(serialize(simulation), simulation),
  ]) {
    renderer.beforeTick(simulation)
    cut()
    x += 100
    step(simulation, [])
    frame(0.25)
    expect(mesh.position3D.x).toBe(x)
    expect(drawing.shot.position3D.x).toBe(x)
  }
})

test('parts of one selection box sharing a picking owner stay on their own edges', async () => {
  using scene = await stage((renderer) => {
    drawBox(renderer, { owner: 7, position3D: position(-2) })
    drawBox(renderer, { owner: 7, position3D: position(2) })
  })
  scene.frame()
  scene.tick()
  scene.frame(0.5)
  expect(scene.drawing.pool[0]!.placement.position3D.x).toBe(-2)
  expect(scene.drawing.pool[1]!.placement.position3D.x).toBe(2)
})

test('two owners and a pose entity keep separate joints through reordering and blend translation, turn and size', async () => {
  let moved = false
  using scene = await stage((renderer) => {
    for (const owner of moved ? [2, 1] : [1, 2]) {
      const x = owner * 100 + (moved ? 8 : 0)
      drawFigure(renderer, 'keeper', pose(x, moved ? -150 : 150, moved ? 3 : 1), { owner })
    }
    drawFigure(renderer, 'keeper', actor)
  })
  const actor = scene.simulation.spawn(poseComponent({ ...pose(12), root: pose(12).matrices }))
  scene.frame()
  scene.tick()
  moved = true
  actor.set(poseComponent, { ...pose(20), root: pose(20).matrices })
  scene.frame(0.5)
  expect(scene.joints(0)[3]).toBe(204)
  expect(scene.joints(1)[3]).toBe(104)
  expect(scene.joints(2)[3]).toBe(16)
  expect(scene.joints(0)[0]).toBeCloseTo(-2)
  expect(scene.joints(0)[1]).toBeCloseTo(0)
  scene.frame(0.25)
  expect(scene.joints(1)[3]).toBe(102)
  expect(scene.joints(1)[0]).toBeCloseTo(1.5 * Math.cos((165 * Math.PI) / 180))
  scene.frame()
  expect(scene.joints(1)[3]).toBe(108)
})

test('a second anonymous figure restores both newest poses and warns once with the call to fix', async () => {
  let x = 0
  using scene = await stage((renderer) => {
    drawFigure(renderer, 'keeper', pose(x))
    if (x > 5) drawFigure(renderer, 'keeper', pose(x + 50))
  })
  const warning = spyOn(console, 'warn').mockImplementation(() => {})
  try {
    scene.frame()
    scene.tick()
    x = 4
    scene.frame(0.5)
    expect(scene.joints(0)[3]).toBe(2)
    scene.tick()
    x = 8
    for (const share of [0.25, 0.5]) {
      scene.frame(share)
      expect(scene.joints(0)[3]).toBe(8)
      expect(scene.joints(1)[3]).toBe(58)
    }
    expect(warning).toHaveBeenCalledTimes(1)
    expect(warning.mock.calls[0]![0]).toMatch(/drawFigure.*keeper.*owner/)
  } finally {
    warning.mockRestore()
  }
})

test('two ticks without a drawing discard old camera, mesh and figure values but resample a live actor', async () => {
  let x = 0
  using scene = await stage((renderer) => {
    camera(renderer, { position3D: { ...position(x), z: 4 }, target3D: position(x) })
    drawModel(renderer, 'crate', { owner: 1, position3D: position(x) })
    drawFigure(renderer, 'keeper', pose(x), { owner: 2 })
    drawFigure(renderer, 'keeper', actor)
  })
  const actor = scene.simulation.spawn(poseComponent({ ...pose(0), root: pose(0).matrices }))
  scene.frame()
  function move() {
    scene.tick()
    x += 4
    actor.set(poseComponent, { ...pose(x), root: pose(x).matrices })
  }
  move()
  move()
  scene.frame(0.5)
  expect(scene.drawing.shot.position3D.x).toBe(8)
  expect(scene.drawing.pool[0]!.placement.position3D.x).toBe(8)
  expect(scene.joints(1)[3]).toBe(8)
  expect(scene.joints(2)[3]).toBe(6)
  move()
  scene.frame(0.5)
  expect(scene.drawing.shot.position3D.x).toBe(10)
  expect(scene.drawing.pool[0]!.placement.position3D.x).toBe(10)
  expect(scene.joints(1)[3]).toBe(10)
})

test('Vintage spotlights follow their ids and turn the short way with moving shadows and sunlight', async () => {
  const vintage = lookState({ stages, retro: {}, build: lookNodes })
  const shadow = { position3D: position(0), radius: 1, strength: 1 }
  let x = 0
  using scene = await stage((renderer) => {
    const direction3D = { x: -0.8, y: x ? -0.6 : 0.6, z: 0 }
    void vintage.update({
      retro: {
        pointLights: [
          {
            ...lantern(position(x), 'none', 1000, 3, [1, 1, 1]),
            id: 'door',
            axis3D: direction3D,
            cone: { inner: 0.9, outer: 0.8 },
          },
        ],
      },
    })
    vintage.prepareLights((lamp) => lampAt(renderer, lamp))
    drawContactPool(renderer, shadow)
    drawLight(renderer, { sunDirection3D: direction3D, ambient: 0.4 })
  })
  scene.frame()
  scene.tick()
  x = shadow.position3D.x = 4
  scene.frame(0.5)
  const lamp = vintage.settings.pointLights![0]!
  expect(lamp.position3D.x).toBe(2)
  expect(lamp.axis3D.x).toBeCloseTo(-1)
  expect(lamp.axis3D.y).toBeCloseTo(0)
  expect(scene.drawing.contactPools.at(-1)!.position3D.x).toBe(2)
  expect(scene.drawing.light.sunDirection3D.x).toBeCloseTo(-1)
  scene.frame()
  expect(vintage.settings.pointLights![0]!.position3D.x).toBe(4)
  expect(shadow.position3D.x).toBe(4)
})

test('a stored placement and the player scene object blend through catch-up and reset on load', async () => {
  const yard = sharedDeepMap('yard', { player: { position3D: position(0) } })
  let placed = 0
  let object = 0
  const subjects = sceneSubjects3D('yard')
  const game = defineGame({
    shared: [yard],
    kinds: [scene3D],
    modules: [
      {
        name: 'draw',
        build(engine) {
          engine.shared(commands3D, ...subjects.keys).subjects(subjects.finder)
        },
      },
    ],
    systems: {
      onTick: [
        (running) => {
          const store = running.shared(yard)
          store.setKey('player.position3D.x', store.get().player.position3D.x + 2)
          changeObject3D(running, 'player', { position3D: store.get().player.position3D })
        },
      ],
      onPrepare: [
        (view, renderer) => {
          const { player } = view.shared(yard).get()
          placed = placementAt(renderer, 'player', player).position3D.x
          const drawing = renderer.shared(commands3D)
          drawing.count = 0
          drawScene(renderer, subjects.movedScene(view)!)
          object = drawing.pool[0]!.placement.position3D.x
        },
      ],
    },
  })
  const file = JSON.parse(
    readFileSync(new URL('../../create-automata/template-3d/public/content/yard.json', import.meta.url), 'utf8'),
  )
  Object.assign(file.objects[0], { model: 'keeper', position3D: position(0) })
  const listed = {
    ...manifest,
    assets: [{ id: 'keeper', kind: 'model3D', path: 'keeper.glb' }],
    content: [{ kind: 'scene3D', id: 'yard', path: 'yard.json' }],
  }
  const { plan, content } = await engineFor(game).build({
    read: async (path) => new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? listed : file)),
  })
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const frame = () => drawFrame(simulation, renderer, 0, 0.5)
  const tick = () => {
    renderer.beforeTick(simulation)
    step(simulation, [])
  }
  frame()
  tick()
  frame()
  expect([placed, object]).toEqual([1, 1])
  const saved = JSON.parse(JSON.stringify(serialize(simulation)))
  tick()
  tick()
  frame()
  expect([placed, object]).toEqual([5, 5])
  restoreState(saved, simulation)
  frame()
  expect([placed, object]).toEqual([2, 2])
})

test('wrappers sharing a stored position keep separate scales and discard stale frame fields on catch-up', async () => {
  const yard = sharedDeepMap('yard', { point: position(0) })
  let scales: number[] = []
  const game = defineGame({
    shared: [yard],
    systems: {
      onPrepare: [
        (view, renderer) => {
          const { point } = view.shared(yard).get()
          scales = ['box', 'sphere', 'box'].map((kind, index) => {
            const owner = index === 2 ? 2 : 1
            const scale3D = size(1 + index * 10 + view.state.tick * 2)
            return placementAt(renderer, kind, { owner, position3D: point, scale3D }).scale3D!.x
          })
        },
      ],
    },
  })
  const { plan, content } = await engineFor(game).build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const tick = () => {
    renderer.beforeTick(simulation)
    step(simulation, [])
  }
  drawFrame(simulation, renderer, 0, 0.5)
  tick()
  drawFrame(simulation, renderer, 0, 0.5)
  expect(scales).toEqual([2, 12, 22])
  tick()
  tick()
  drawFrame(simulation, renderer, 0, 0.5)
  expect(scales).toEqual([7, 17, 27])
})
