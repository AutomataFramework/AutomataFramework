import { expect, test } from 'bun:test'
import type { Geometry3D } from '../../../src/features/backend/backend.ts'
import { attachNative3D } from '../../../src/features/backend-native/native.ts'
import { inspectionSplats3D } from '../../../src/features/splat-surface/inspect.ts'
import { animatedCloud3D } from '../../../src/features/splat-surface/splat.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'

test('WebGL inspection preserves each skinned strip, reuses its upload and releases it on close', () => {
  const backend = attachNative3D(() => ({ ...referenceBackend3D(), name: 'webgl2' }), {
    kind: 'webgl2',
    gl: {} as WebGL2RenderingContext,
  })
  const vertices = Float32Array.from({ length: 32 }, (_, index) => index)
  const skin = Float32Array.from({ length: 16 }, (_, index) => index + 1)
  const geometry = { program: animatedCloud3D, vertices, skin }
  const live = { ...geometry, live: {} }
  const draws = [geometry, live].map((item) => ({ geometry: item, uniforms: new Float32Array() }))
  const received: Geometry3D[] = []
  let released = 0
  backend.createGeometry = (batch) => {
    batch.live!.release = () => released++
    return batch
  }
  backend.drawSurfaces = (frame) => {
    received.push(frame.draws[0]!.geometry)
    expect(frame.draws[1]!.geometry).toBe(live)
  }
  const inspection = inspectionSplats3D(backend)
  for (let frame = 0; frame < 2; frame++)
    inspection.graphics.drawSurfaces({ program: animatedCloud3D, background: [], draws })
  const batch = received[0]!
  expect(received[1]).toBe(batch)
  expect(batch.splatTriangles).toBe(true)
  expect(backend.gpuBytes()).toBe(12 * (18 + 8) * 4)
  for (let vertex = 0; vertex < 12; vertex++) {
    const point = Math.floor(vertex / 6)
    const corner = [0, 1, 2, 2, 1, 3][vertex % 6]!
    expect(batch.vertices.slice(vertex * 18, vertex * 18 + 16)).toEqual(vertices.slice(point * 16, point * 16 + 16))
    expect(batch.vertices.slice(vertex * 18 + 16, vertex * 18 + 18)).toEqual(
      Float32Array.of(corner & 1 ? 1 : -1, corner & 2 ? 1 : -1),
    )
    expect(batch.skin!.slice(vertex * 8, vertex * 8 + 8)).toEqual(skin.slice(point * 8, point * 8 + 8))
  }
  inspection.close()
  expect(released).toBe(1)
  expect(backend.gpuBytes()).toBe(0)
})
