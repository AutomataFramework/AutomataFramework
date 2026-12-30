import { expect, test } from 'bun:test'
import { layout, palette, polygon as outline, room } from '../../../examples/budget/room.ts'
import type { GpuTexture, RenderOwner } from '@automataframework/core/render'
import { instrument, median, slope } from '../../../examples/budget/measure.ts'
import { lightQualityPresets2D, lightModule2D } from '../src/light/index.ts'
import { polygon } from '../src/light/geometry/polygon.ts'
import { select } from '../src/light/rank.ts'
import { createEngine } from '@automataframework/core'
import { module2D } from '../src/index.ts'

test('the budget court loads three planes and selects its palette', async () => {
  const { plan } = await createEngine().add(module2D(), lightModule2D()).build()
  expect(plan.kinds.get('scene2D')!.schema.parse(room)).toEqual(room)
  expect(room.planes).toHaveLength(3)
  expect(room.filters).toEqual([{ id: 'ink', name: 'paletteSnap', on: true, settings: { palette: palette.id } }])
  expect(plan.kinds.get('palette')!.schema.parse(palette)).toEqual(palette)
})

test('both budget rooms reach the promised workload after culling at each resolution', () => {
  for (const stress of [false, true]) {
    const { lamps, posts, figures } = layout(stress)
    expect(lamps.filter(({ light }) => light.type === 'spot')).toHaveLength(stress ? 0 : 2)
    expect(lamps.filter(({ light }) => 'radius' in light && light.softness)).toHaveLength(stress ? 4 : 2)
    for (const scale of [1, 2]) {
      const position = ({ x, y }: { x: number; y: number }) => ({
        x: x * scale,
        y: y * scale,
        plane: 0,
        scale,
        rotation: 0,
      })
      const lights = lamps.map(({ at, light }) => {
        if (!('radius' in light)) throw Error('Expected radial lamps')
        return Object.assign(position(at), light, { radius: light.radius * scale })
      })
      const shapes = posts.map((at, index) => polygon(String(index), { polygon: outline }, position(at)))
      const ground = figures.map(({ at }, index) => Object.assign(position(at), { id: String(index) }))
      const view = { left: 0, top: 0, right: 640 * scale, bottom: 360 * scale }
      const result = select(lights, shapes, ground, view, lightQualityPresets2D.medium)
      expect(result.drawn).toHaveLength(stress ? 16 : 8)
      expect(result.rows).toHaveLength(8)
      expect(result.shadows).toHaveLength(stress ? 64 : 12)
      expect(result.segments).toBe(stress ? 256 : 64)
      expect(result.lowered).toEqual([])
    }
  }
})

test('the median averages the middle pair and the fitted slope removes fixed work', () => {
  expect(median([9, 1, 6, 2])).toBe(4)
  expect(median([1, 9, 2])).toBe(2)
  expect(slope([11, 14, 20, 32])).toBeCloseTo(3)
})

function budgetTimer(interval: (frame: number) => number = () => 16) {
  let current: object,
    frame = 0,
    queries = 0
  const renderer = {
    info: { memory: { textures: 5, attributes: 2, indexAttributes: 1, uniformBuffers: 0, readbackBuffers: 0 } },
    backend: {
      beginTimer: () => ({}),
      endTimer: async () => {
        queries++
        return { delta: 0.25 }
      },
    },
    getRenderTarget: () => current,
    render() {},
  }
  const owner = {
    renderer,
    texture() {},
    buffer() {},
    target: () => ({}),
    renderTexture: () => ({ target: {} }),
    bytes: () => ({ textures: 80, buffers: 60 }),
  } as unknown as RenderOwner
  let time = 0
  const timer = instrument(owner, async () => (time += interval(frame)))
  const picture = { width: 640, height: 360, colour: 'rgba8unorm' } as const
  const targets = [
    owner.target([], { name: 'radial map' } as GpuTexture),
    ...['ground shadow', 'stage', 'receivers', 'lit stage'].map((name) => owner.renderTexture(name, picture).target),
  ]
  function draw() {
    frame++
    timer.start()
    if (frame === 60 || frame === 61) {
      owner.buffer('replacement', 'instance', new Float32Array(4), 4)
      owner.renderTexture('replacement', picture)
    }
    for (current of targets) renderer.render()
  }
  return { timer, draw, queries: () => queries }
}

test('the page counts replacement after frame 60 and times only the four lighting passes', async () => {
  const { timer, draw, queries } = budgetTimer((frame) => (frame > 569 ? 22 : 16))
  const result = await timer.measure(draw)
  expect(result).toMatchObject({
    frames: 600,
    median: 16,
    p95: 22,
    allocations: { textures: 1, buffers: 1 },
    gpu: { method: 'timer query', milliseconds: 1 },
  })
  expect(queries()).toBe(20)
  expect(result.last).toEqual(result.baseline)
})

test('the CI budget detects replacement on frame 61 and still times all four passes', async () => {
  const { timer, draw, queries } = budgetTimer((frame) => frame)
  const result = await timer.measure(draw, 90)
  expect(result).toMatchObject({
    frames: 90,
    p95: 85,
    allocations: { textures: 1, buffers: 1 },
    gpu: { method: 'timer query', milliseconds: 1 },
  })
  expect(queries()).toBe(20)
})

test.each([0, 59, 60, 60.5])('a budget rejects %s frames', async (frames) => {
  const { timer, draw } = budgetTimer()
  await expect(timer.measure(draw, frames)).rejects.toThrow(RangeError)
})

test('a budget accepts one frame after the allocation baseline', async () => {
  const { timer, draw } = budgetTimer()
  expect((await timer.measure(draw, 61)).frames).toBe(61)
})
