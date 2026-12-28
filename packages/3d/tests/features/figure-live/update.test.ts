import { liveCloudRows } from '../../../src/figure-draw/parts/cloud-rows.ts'
import { InstancedBufferAttribute } from 'three/webgpu'
import { compose } from '../../../src/scene.ts'
import { expect, test } from 'bun:test'
import { createSimulationHost } from '@automataframework/core'
import { registerFigure, updateFigure, releaseFigure, drawFigure, type FigureCloud } from '../../../src/index.ts'
import { poseUniforms } from '../../../src/figure-draw/render/poses.ts'
import { geometryFor } from '../../../src/figure-draw/render/geometry.ts'
import { liveBuffers } from '../../../src/figure-draw/parts/buffers.ts'
import { coverage } from '../../../src/figure-draw/parts/coverage.ts'
import { liveFigures3D } from '../../../src/figure-draw/prepare.ts'
import { preparedLevels } from '../../../src/figure-draw/splats/levels.ts'
import { draws } from '../../../src/figure-draw/submit.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { cloud, mesh, rig, origin } from './parts.ts'

function setup() {
  const host = createSimulationHost(),
    backend = batchStore3D()
  const live = liveFigures3D(host, backend, draws(host))
  registerFigure(host, 'test', [mesh, cloud], rig)
  const [surface, points] = draws(host).get('test')!.parts
  return { host, backend, live, surface: surface!, points: points! }
}
function makeCloud(count: number): FigureCloud {
  return {
    kind: 'cloud',
    positions: Float32Array.from({ length: count * 3 }, (_, i) => (i % 3 ? 0 : i)),
    rotations: Float32Array.from({ length: count * 4 }, (_, i) => Number(i % 4 === 3)),
    opacity: new Float32Array(count).fill(1),
    weights: Float32Array.from({ length: count * 4 }, (_, i) => Number(i % 4 === 0)),
    scales: new Float32Array(count * 3).fill(1),
    colors: new Uint8Array(count * 3).fill(150),
    joints: new Uint16Array(count * 4),
    regions: new Uint8Array(count).fill(255),
  }
}
test('a hundred swaps reuse the largest cloud buffers', () => {
  const { host, backend, live, points } = setup()
  const buffers = liveBuffers()
  const allocations = new Set<object>(),
    charges = new Set<number>()
  for (let i = 0; i < 100; i++) {
    const count = i % 2 ? 3 : 7
    const replace = makeCloud(count)
    updateFigure(host, 'test', { part: 1, replace })
    replace.positions.fill(77)
    live.flush()
    const full = preparedLevels.get(points)![0]!.levels[0]!.solid!
    const buffer = buffers(
      full,
      () => geometryFor(full, true, true),
      () => {},
    )!
    expect(buffer.getAttribute('centre').count).toBe(8)
    expect(buffer.getAttribute('centre').getX(count - 1)).toBe((count - 1) * 3)
    allocations.add(buffer.getAttribute('centre'))
    charges.add(backend.bytes())
  }
  expect(charges.size).toBe(1)
  expect(allocations.size).toBe(1)
  releaseFigure(host, 'test')
  expect(backend.bytes()).toBe(0)
})
test('masks use original indices, intersect region 255 and rebuild every level', () => {
  const { host, live, surface, points } = setup()
  const regions = Uint32Array.of(0, 0, 0, 0, 0, 0, 0, 0x80000000)
  const selected = Uint8Array.of(1, 0, 1)
  updateFigure(host, 'test', {
    replace: { ...mesh, indices: Uint32Array.of(2, 0, 1), regions: Uint8Array.of(1, 255, 255) },
    mask: { regions, points: selected },
  })
  updateFigure(host, 'test', { part: 1, replace: makeCloud(3), mask: { regions, points: selected } })
  regions.fill(0)
  selected.fill(0)
  live.flush()
  expect(coverage(surface)).toBe('discard')
  expect([...geometryFor(surface, false, true).getAttribute('visiblePoint').array]).toEqual([1, 0, 0])
  const level = () => preparedLevels.get(points)![0]!.levels[0]!.solid!
  expect(level().vertices.length).toBe(32)
  const old = level().vertices
  updateFigure(host, 'test', { part: 1, colors: new Uint8Array(9).fill(255) })
  live.flush()
  expect(level().vertices).not.toBe(old)
  expect(level().vertices[12]).toBe(1)
  updateFigure(host, 'test', { regions: new Uint8Array(3), mask: { regions } })
  updateFigure(host, 'test', { part: 1, mask: { regions } })
  live.flush()
  expect(coverage(surface)).toBeUndefined()
  expect(geometryFor(surface, false, true).index?.count).toBe(0)
  expect(preparedLevels.get(points)).toEqual([])
  updateFigure(host, 'test', { part: 1, mask: {} })
  live.flush()
  expect(level().vertices.length).toBe(48)
  live.close()
})
test('invalid combined changes are atomic and a posed part alone ignores the rig', () => {
  const { host, live, backend } = setup()
  expect(() => updateFigure(host, 'test', { replace: cloud })).toThrow(/kind/)
  expect(() => updateFigure(host, 'test', { mask: { regions: new Uint32Array(7) } })).toThrow(/test.*mask.regions/)
  expect(() =>
    updateFigure(host, 'test', { part: 1, replace: makeCloud(5), mask: { points: new Uint8Array(2) } }),
  ).toThrow(/test.*mask.points/)
  expect(() => updateFigure(host, 'test', { replace: { ...mesh, weights: new Float32Array(4) } })).toThrow(/weights/)
  updateFigure(host, 'test', { part: 1, posed: true, positions: cloud.positions })
  const renderer = fixtureRenderer(host)
  const frame = drawing3D(renderer, backend)
  frame.begin()
  drawFigure(renderer, 'test', { matrices: [...compose({ ...origin, x: 5 })] })
  live.flush()
  expect(frame.list(compose(origin), () => {}).solid.draws.map((batch) => batch.joints![3])).toEqual([5, 0])
  live.close()
})
test('switching back to a posed part keeps identity uniforms separate from rig updates', () => {
  const { host, live, backend } = setup()
  const renderer = fixtureRenderer(host)
  const frame = drawing3D(renderer, backend)
  function translation(posed: boolean) {
    updateFigure(host, 'test', { posed })
    frame.begin()
    drawFigure(renderer, 'test', { matrices: [...compose({ ...origin, x: 5 })] }, { owner: 7 })
    live.flush()
    const batch = frame.list(compose(origin), () => {}).solid.draws[0]!
    return poseUniforms(batch.joints!, batch)[3]
  }
  expect(translation(true)).toBe(0)
  expect(translation(false)).toBe(5)
  expect(translation(true)).toBe(0)
  live.close()
})
test('translucent replacements retain textures and order storage per copy', () => {
  const { host, live, points } = setup()
  const bind = liveCloudRows(() => {})
  const storage = new Set<Float32Array>(),
    order = new Set<InstancedBufferAttribute>()
  for (const count of [7, 3, 7]) {
    const replace = makeCloud(count)
    replace.opacity.fill(0.4)
    replace.positions[0] = count
    updateFigure(host, 'test', { part: 1, replace })
    live.flush()
    const { clear } = preparedLevels.get(points)![0]!
    const indices = new InstancedBufferAttribute(new Uint32Array(clear.vertices.length / 16), 1)
    const first = bind(clear, clear.vertices, clear.skin!, 1, indices)!
    const second = bind(clear, clear.vertices, clear.skin!, 2, indices)!
    expect(first.vertices[0]).toBe(count)
    expect(first.order).not.toBe(second.order)
    expect(second.refresh).toBe(false)
    storage.add(first.vertices)
    order.add(first.order!)
  }
  expect(storage.size).toBe(1)
  expect(order.size).toBe(1)
  live.close()
})
