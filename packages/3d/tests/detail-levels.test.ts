import { expect, test } from 'bun:test'
import { blendLevel, detailView, detailMask, detailFrame } from '../src/detail-levels/blend.ts'
import { pickLevel } from '../src/detail-levels/pick.ts'
import { meshLevels } from '../src/draw/load/levels.ts'
import { projection, type CameraView } from '../src/cameras/camera.ts'
import { batchFloats } from '../src/shaders/shared/layout.ts'
import { place3D } from '../src/surfaces/surfaces.ts'
import type { Batch } from '../src/geometry/batches.ts'

const origin = { x: 0, y: 0, z: 0 }
const camera: CameraView = {
  position3D: { ...origin, z: 11 },
  target3D: origin,
  near: 0.1,
  far: 100,
  projection: { type: 'perspective', fieldOfView: 90 },
}
const levels = [0, 0.01, 0.019, 0.05].map((error) => ({ error }))
test('one pixel selects the coarsest acceptable mesh at the nearest surface', () => {
  expect(pickLevel(false, camera, 1000, origin, 1, levels)).toBe(0)
  expect(pickLevel(true, camera, 1000, origin, 1, levels)).toBe(2)
  expect(pickLevel(true, camera, 1000, origin, 1, levels, 2)).toBe(0)
  expect(pickLevel(true, camera, 2000, origin, 1, levels)).toBe(0)
  const parallel = { ...camera, projection: { type: 'orthographic' as const, height: 10 } }
  expect(pickLevel(true, parallel, 1000, origin, 1, levels)).toBe(1)
  expect(pickLevel(true, parallel, 1000, camera.position3D, 1, levels)).toBe(1)
})

test('eight steps finish a transition, reversing preserves the same mask orientation', () => {
  let state = blendLevel(undefined, 0)
  for (let step = 1; step < 8; step++) {
    state = blendLevel(state, 1)
    expect(state).toEqual({ from: 0, to: 1, step })
    if (step > 1) expect(blendLevel(state, 0)).toEqual({ from: 0, to: 1, step: step - 1 })
  }
  expect(blendLevel(state, 1)).toEqual({ from: 1, to: 1, step: 0 })
  expect(blendLevel(state, 2, true)).toEqual({ from: 2, to: 2, step: 0 })
})

test('two instances keep separate histories, restore borrowed draws and forget absent owners', () => {
  const view = detailView()
  const geometry = { vertices: new Float32Array(33) }
  const reduced = { vertices: new Float32Array(11) }
  meshLevels.set(geometry, {
    radius: 1,
    levels: [
      { geometry, error: 0 },
      { geometry: reduced, error: 0.02 },
    ],
  })
  const matrix = projection(camera, [1000, 1000], { left: 0, top: 0, right: 1000, bottom: 1000 })
  function frame(...depths: number[]) {
    const original = depths.map((z, index) => {
      const batch: Batch = { geometry, uniforms: new Float32Array(batchFloats) }
      place3D(
        batch,
        { position3D: { ...origin, z } },
        matrix,
        { sunDirection3D: camera.position3D, ambient: 1 },
        index + 1,
      )
      return batch
    })
    const solid = { draws: original, background: [], program: { pass: 'mesh' as const } }
    const scene = { draws: { solid, projection: matrix, faded: [] }, camera, height: 1000 }
    const selection = { passes: () => ({ detailLevels: false }), lessMotion: () => false }
    expect(detailFrame(scene, selection, view)).toBeUndefined()
    expect(solid.draws).toBe(original)
    view.apply(scene, false)
    const result = solid.draws.map((batch) => [batch.geometry === reduced, detailMask.get(batch) ?? 0])
    view.release()
    expect(solid.draws).toBe(original)
    return result
  }
  expect(frame(1, -1)).toEqual([
    [false, 0],
    [true, 0],
  ])
  expect(frame(-1, -1)).toEqual([
    [false, -0.125],
    [true, 0.125],
    [true, 0],
  ])
  frame()
  expect(frame(-1)).toEqual([[true, 0]])
})
