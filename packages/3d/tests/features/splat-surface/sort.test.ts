import { expect, test } from 'bun:test'
import { Vector3 } from 'three/webgpu'
import { depthOrder, splatOrder } from '../../../src/figure-draw/splats/order/sort.ts'
import { splatRoot } from '../../../src/figure-draw/splats/rows.ts'
import { splitSplats, translucent } from '../../../src/figure-draw/splats/split.ts'
import { prepareSplats } from '../../../src/figure-draw/splats/levels.ts'
import { splatView } from '../../../src/stage/frame/splats.ts'
import { compose } from '../../../src/geometry/matrix.ts'
import { figureOffset } from '../../../src/shaders/shared/layout.ts'
import type { FrameView3D } from '../../../src/render-graph/types.ts'
import type { Batch } from '../../../src/geometry/batches.ts'

function points(depths: number[], opacity = depths.map(() => 0.5)) {
  const vertices = new Float32Array(16 * depths.length)
  depths.forEach((depth, index) => {
    vertices[index * 16 + 2] = depth
    vertices[index * 16 + 15] = opacity[index]!
  })
  return vertices
}

test('stable 16-bit buckets preserve file order on ties, including an entirely flat cloud', () => {
  const sort = depthOrder()
  const order = new Uint32Array(5)
  const vertices = points([0, 4, 1, 4, 1.000001])
  sort(vertices, new Vector3(0, 0, 1), order)
  expect([...order]).toEqual([1, 3, 2, 4, 0])
  sort(vertices, new Vector3(1, 0, 0), order)
  expect([...order]).toEqual([0, 1, 2, 3, 4])
})

test('split at float32 0.9 preserves skin correspondence and total instance bytes', () => {
  const vertices = points([1, 2, 3, 4], [0.9, 0.899, 1, 0])
  const skin = Float32Array.from({ length: 32 }, (_, i) => i)
  const { solid, clear } = splitSplats({ vertices, skin })
  if (!solid || !clear) throw Error('Missing splat batch')
  expect(solid.vertices).toEqual(points([1, 3], [0.9, 1]))
  expect(clear.vertices).toEqual(points([2, 4], [0.899, 0]))
  expect([...clear.skin!]).toEqual([...skin.slice(8, 16), ...skin.slice(24)])
  const lengths = [solid, clear].map((part) => part.vertices.byteLength + part.skin!.byteLength)
  expect(lengths[0]! + lengths[1]!).toBe(vertices.byteLength + skin.byteLength)
})

test('motion accumulates from the last sort, with no write at exactly two percent', () => {
  const { update, order } = splatOrder(points([0, 0]))
  const sort = depthOrder()
  const direction = new Vector3(0, 0, -1)
  const centre = new Vector3()
  const move = (x: number) => update(sort, new Vector3(x, 0, 10), direction, centre)
  expect([move(0), move(0.1), move(0.2), move(0.201)]).toEqual([8, 0, 0, 8])
  expect(order.version).toBe(2)
})

test('two roots sharing one cloud keep independent orders and the nearest one wins a tight cap', () => {
  const geometry = prepareSplats({ vertices: points([-1, 1]) })
  function copy(z: number, owner: number): Batch {
    const joints = new Float32Array(12)
    const uniforms = new Float32Array(64)
    uniforms[figureOffset.owner] = owner
    splatRoot.set(joints, [...compose({ x: 0, y: 0, z })])
    return { geometry, joints, uniforms }
  }
  const far = copy(-10, 1)
  const near = copy(3, 2)
  const prepare = splatView()
  function view(cap: number) {
    const frame = {
      quality: 'medium',
      camera: { position3D: { x: 0, y: 0, z: 5 }, target3D: { x: 0, y: 0, z: 0 } },
      width: 100,
      height: 100,
      draws: { projection: compose({ x: 0, y: 0, z: 0 }), solid: { draws: [far, near] } },
    } as FrameView3D
    const trace = prepare(frame, cap)
    return { ...trace, orders: frame.draws.solid.draws.map((batch) => translucent.get(batch)?.order) }
  }
  const limited = view(2)
  expect(limited.orders.map(Boolean)).toEqual([false, true])
  expect(limited.lowered).toHaveLength(1)
  const both = view(4)
  expect(both.orders[0]).not.toBe(both.orders[1])
  expect(both.orders[1]).toBe(limited.orders[1])
  expect(both.splatSorts).toBe(1)
  expect(view(4).splatSorts).toBe(0)
})
