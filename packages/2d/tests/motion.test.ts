import { expect, test } from 'bun:test'
import {
  createEngine,
  createSimulation,
  drawFrame,
  hashState,
  openRenderer,
  position2D,
  restartSimulation,
  step,
} from '@automataframework/core'
import { drawEntities2D, drawSprite2D, drawText2D, sprite2D } from '../src/index.ts'
import * as pixi from 'pixi.js'
import { addTexture } from '../src/draw/sprites.ts'
import { beginFrame, stage2D } from '../src/renderer/renderer.ts'

function sprite() {
  const picture = {
    x: 0,
    y: 0,
    scaleX: 0,
    rotation: 0,
    position: {
      set(x: number, y: number) {
        picture.x = x
        picture.y = y
      },
    },
    scale: {
      set(x: number) {
        picture.scaleX = x
      },
    },
  }
  return picture
}

test('onDraw sees blended sprite positions, scales and short turns for objects and entities', async () => {
  const point = { x: 0, y: 2, scale: 1, rotation: Math.PI - 0.2 }
  const pool = [sprite(), sprite()]
  const pictures: number[][] = []
  const { plan, content } = await createEngine()
    .traits(position2D, sprite2D)
    .shared(stage2D)
    .systems({
      onPrepare: [
        (view, renderer) => {
          expect('tickProgress' in view).toBe(false)
          beginFrame(renderer)
          drawSprite2D(renderer, 'ball', point)
          drawEntities2D(view, renderer)
        },
      ],
      onDraw: [
        () => {
          pictures.push(pool.flatMap((one) => [one.x, one.scaleX, one.rotation]))
        },
      ],
    })
    .build()
  const simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  Object.assign(renderer.shared(stage2D), {
    live: {
      pool,
      frame: 0,
      top: 0,
      now: () => 0,
      app: { destroy() {} },
      counter: { count() {} },
      textures: new Map([['ball', { width: 10, height: 10 }]]),
    },
  })
  const actor = simulation.spawn(position2D({ x: 0, y: 2 }), sprite2D({ id: 'ball', rotation: point.rotation }))
  drawFrame(simulation, renderer)
  renderer.beforeTick(simulation)
  step(simulation, [])
  Object.assign(point, { x: 10, scale: 3, rotation: -Math.PI + 0.2 })
  actor.set(position2D, { x: 10, y: 2 })
  actor.set(sprite2D, { rotation: point.rotation, scale: 3 })
  const hash = hashState(simulation)
  for (const share of [0.5, 0.5, 1]) drawFrame(simulation, renderer, 0, share)
  expect(pictures[1]).toEqual([15, 2, Math.PI, 15, 2, Math.PI])
  expect(pictures[2]).toEqual(pictures[1]!)
  expect(pictures[3]).toEqual([25, 3, point.rotation, 25, 3, point.rotation])
  expect(hashState(simulation)).toBe(hash)
  for (const x of [20, 30]) {
    renderer.beforeTick(simulation)
    step(simulation, [])
    point.x = x
    point.scale = x / 10 + 2
    actor.set(position2D, { x, y: 2 })
    actor.set(sprite2D, { scale: point.scale })
  }
  drawFrame(simulation, renderer, 0, 0.5)
  expect(pool.map((one) => one.scaleX)).toEqual([4.5, 4.5])
  expect(pool.map((one) => one.x)).toEqual([47.5, 47.5])
  plan.destroy()
})

test('detached sprite options expire after catch-up and scaled text keeps its anchor', async () => {
  const point = { x: 10, y: 20, scale: 1 }
  const pool = [sprite(), sprite()]
  const { plan, content } = await createEngine()
    .shared(stage2D)
    .systems({
      onPrepare: [
        (_view, renderer) => {
          beginFrame(renderer)
          drawSprite2D(renderer, 'ball', point, { scale: point.scale })
          drawText2D(renderer, 'goal', point)
        },
      ],
    })
    .build()
  const simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  Object.assign(renderer.shared(stage2D), {
    live: {
      pool,
      frame: 0,
      top: 0,
      now: () => 0,
      app: { renderer: { resolution: 1 }, destroy() {} },
      counter: { count() {} },
      textures: new Map([['ball', { width: 10, height: 10 }]]),
      words: new Map([['1|16|#ffffff|goal', { ink: 10, texture: { width: 12, height: 8 } }]]),
    },
  })
  drawFrame(simulation, renderer)
  for (let tick = 0; tick < 2; tick++) {
    renderer.beforeTick(simulation)
    step(simulation, [])
    point.scale += 2
  }
  drawFrame(simulation, renderer, 0, 0.5)
  expect(pool[0]!.scaleX).toBe(5)
  expect(pool[1]).toMatchObject({ x: 30, y: 32, scaleX: 4 })
  plan.destroy()
})

test('40 runs share one PixiJS application, and its pictures are not kept for the whole page', async () => {
  const { plan, content } = await createEngine()
    .shared(stage2D)
    .systems({ onPrepare: [(_view, renderer) => beginFrame(renderer)] })
    .build()
  using simulation = createSimulation(plan, content, { players: 1, seed: 1 })
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  let destroyed = 0
  const live = {
    pixi,
    frame: 0,
    used: 0,
    now: () => 0,
    app: { destroy: () => destroyed++ },
    textures: new Map(),
    cells: new Map(),
  }
  Object.assign(renderer.shared(stage2D), { live })
  const picture = new Uint8Array(4) as unknown as CanvasImageSource
  addTexture(renderer, 'ball', picture)
  const ball = live.textures.get('ball')
  for (let run = 0; run < 40; run++) {
    drawFrame(simulation, renderer)
    renderer.shutdown()
    restartSimulation(simulation, { players: 1, seed: run })
    expect(live.textures.get('ball')).toBe(ball)
  }
  expect(destroyed).toBe(0)
  expect(pixi.Cache.has(picture)).toBe(false)
  renderer.destroy()
  renderer.destroy()
  expect(destroyed).toBe(1)
  expect(() => renderer.shared(stage2D)).toThrow('is destroyed')
})
