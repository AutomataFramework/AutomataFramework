import { expect, spyOn, test } from 'bun:test'
import {
  createEngine,
  createSimulation,
  drawFrame,
  hashState,
  openRenderer,
  rendererHost,
  restoreState,
  serialize,
  sharedAtom,
  sharedMap,
  step,
} from '@automataframework/core'
import type { SectorOcclusionIndex } from '@automataframework/worlds'
import { decode } from './rays.ts'
import { rooms } from './rooms.ts'

const point = (z: number) => ({ x: 2, y: 1, z })

test('presentation batches ticks and restores both boxes without changing saved facts or hashes', async () => {
  const world = decode(rooms())
  const doors = sharedMap('doors', world.blockers.closed)
  const pieces = sharedAtom('pieces', [] as string[])
  async function run(enabled: boolean) {
    const frames: SectorOcclusionIndex[] = []
    const builder = createEngine().shared(doors, pieces)
    if (enabled)
      builder.systems({
        onPrepare: [
          world.prepareOcclusion(
            (view) => ({ closed: view.shared(doors).get(), broken: view.shared(pieces).get() }),
            (index) => {
              frames.push(index)
            },
          ),
        ],
      })
    const { plan, content } = await builder.build()
    try {
      using simulation = createSimulation(plan, content, { players: 1, seed: 22 })
      using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
      const hashes: string[] = []
      function frame(door: boolean, panel: boolean) {
        const hash = hashState(simulation)
        drawFrame(simulation, renderer, simulation.state.tick * 20)
        expect(hashState(simulation)).toBe(hash)
        hashes.push(hash)
        if (enabled) {
          const index = frames.at(-1)!
          expect(index.visible(point(4), point(8))).toBe(door)
          expect(index.visible(point(8), point(12))).toBe(panel)
        }
      }
      frame(false, false)
      const changes = enabled ? spyOn(frames[0]!, 'setBox') : undefined
      simulation.shared(pieces).set(['panel'])
      step(simulation, [])
      simulation.shared(doors).setKey('door', false)
      step(simulation, [])
      simulation.shared(pieces).set([])
      step(simulation, [])
      if (enabled) expect(changes!.mock.calls).toEqual([])
      frame(true, false)
      if (enabled) expect(changes!.mock.calls).toEqual([['door', true]])
      simulation.shared(pieces).set(['panel'])
      step(simulation, [])
      frame(true, true)
      const saved = JSON.parse(JSON.stringify(serialize(simulation)))
      expect(saved.shared).toEqual({ doors: { door: false }, pieces: ['panel'] })
      simulation.shared(doors).setKey('door', true)
      simulation.shared(pieces).set([])
      step(simulation, [])
      frame(false, false)
      expect(restoreState(saved, simulation).ok).toBe(true)
      frame(true, true)
      expect(hashes[4]).toBe(hashes[2]!)
      if (enabled) {
        expect(changes!.mock.calls).toEqual([
          ['door', true],
          ['panel', true],
          ['door', false],
          ['panel', false],
        ])
        expect(frames[3]).toBe(frames[0]!)
        expect(frames[4]).not.toBe(frames[3]!)
      }
      return { hashes, saved }
    } finally {
      plan.destroy()
    }
  }
  expect(await run(true)).toEqual(await run(false))
})

test('the active renderer receives closed partitions and doors on attach and on changes', async () => {
  const world = decode(rooms())
  const engine = createEngine()
  const facts = { closed: { door: true }, broken: [] as string[] }
  engine.systems({ onPrepare: [world.prepareOcclusion(() => facts, undefined, engine)] })
  const { plan, content } = await engine.build()
  try {
    using simulation = createSimulation(plan, content, { players: 1, seed: 7 })
    using renderer = await openRenderer(plan, { parent: {} as HTMLElement })
    const frames: string[][] = []
    const draw = () => drawFrame(simulation, renderer, 0)
    draw()
    const key = Symbol.for('@automataframework/3d/closed-boxes')
    rendererHost(renderer).parts.set(key, (ids: Iterable<string>) => frames.push([...ids].toSorted()))
    draw()
    draw()
    facts.closed.door = false
    draw()
    facts.broken.push('panel')
    draw()
    facts.closed.door = true
    draw()
    expect(frames).toEqual([['door', 'panel'], ['panel'], [], ['door']])
  } finally {
    plan.destroy()
  }
})
