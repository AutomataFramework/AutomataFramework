import { expect, test } from 'bun:test'
import { DepthTexture, Mesh, PerspectiveCamera, Scene } from 'three/webgpu'
import type { RenderOwner } from '@automataframework/core/render'
import { compose } from '../src/geometry/matrix.ts'
import { boneRows } from '../src/geometry/rows.ts'
import { cascadeOffset } from '../src/shaders/shared/shadows/layout.ts'
import { cascade3D } from '../src/render-graph/shadows/matrices.ts'
import { depthLayers } from '../src/render-graph/building.ts'
import { cacheCascades, cascadeHistory } from '../src/shadows/static/cache.ts'
import { capsuleBlock } from '../src/shadows/capsule/visibility.ts'

const origin = { x: 0, y: 0, z: 0 }
const size = 1024
function view(degrees = 0) {
  const radians = (degrees * Math.PI) / 180
  return cascade3D(origin, { x: Math.sin(radians), y: 0, z: Math.cos(radians) }, 8, size)
}

test('sun and texel thresholds measure cumulative motion from the last render', () => {
  const changed = cascadeHistory(size)
  expect(changed(view(), 'closed')).toBe(true)
  for (const angle of [0, 0.05, 0.1]) expect(changed(view(angle), 'closed')).toBe(false)
  expect(changed(view(0.101), 'closed')).toBe(true)
  const matrix = view(0.101)
  matrix[12] = 1 / size
  expect(changed(matrix, 'closed')).toBe(false)
  matrix[12] = 2 / size
  expect(changed(matrix, 'closed')).toBe(true)
  expect(changed(matrix, 'open')).toBe(true)
  expect(changed(matrix, 'open')).toBe(false)
})

test('the sun crossing the up-axis threshold invalidates the cascade', () => {
  const changed = cascadeHistory(size)
  const sun = (y: number) => cascade3D(origin, { x: 0, y, z: Math.sqrt(1 - y ** 2) }, 8, size)
  expect(changed(sun(0.9899), '')).toBe(true)
  expect(changed(sun(0.9901), '')).toBe(true)
  expect(changed(sun(0.9901), '')).toBe(false)
})

test('scale changes and zero-length axes invalidate every basis row', () => {
  for (const row of [0, 1, 2]) {
    const changed = cascadeHistory(size)
    const matrix = view()
    changed(matrix, '')
    for (const column of [0, 4, 8]) matrix[row + column] = matrix[row + column]! * 1.01
    expect(changed(matrix, '')).toBe(true)
    for (const column of [0, 4, 8]) matrix[row + column] = 0
    expect(changed(matrix, '')).toBe(true)
    expect(changed(matrix, '')).toBe(true)
    expect(changed(view(), '')).toBe(true)
  }
})

test('each cached tile draws only moving meshes over its depth copy and releases its bytes', () => {
  let bytes = 0
  const scene = new Scene()
  const wall = new Mesh(),
    actor = new Mesh()
  wall.userData.fixed = true
  wall.geometry.setIndex([0, 1, 2, 2, 3, 0])
  wall.geometry.setDrawRange(0, 3)
  scene.add(wall, actor)
  const calls: string[] = []
  const owner = {
    texture() {
      bytes += size * size * 4
      return {
        texture: new DepthTexture(size, size),
        destroy() {
          bytes -= size * size * 4
        },
      }
    },
    target: () => ({}),
    renderer: {
      getRenderTarget: () => null,
      setRenderTarget() {},
      autoClear: true,
      render(object: object) {
        if (object !== scene) calls.push('copy')
        else {
          if (wall.visible) calls.push('wall')
          if (actor.visible) calls.push('actor')
        }
      },
    },
  } as unknown as RenderOwner
  const lights = new Float32Array(32)
  lights.set(view(), cascadeOffset(0))
  cacheCascades(owner, lights)(scene, 0, size)
  const layers = depthLayers.get(scene)!
  const camera = new PerspectiveCamera()
  for (const revision of [0, 0, 1, 1]) {
    wall.userData.revision = revision
    layers.render(camera)
  }
  expect(calls).toEqual(['wall', 'copy', 'actor', 'copy', 'actor', 'wall', 'copy', 'actor', 'copy', 'actor'])
  expect(layers.staticCasters).toBe(0)
  wall.geometry.setDrawRange(3, 3)
  layers.render(camera)
  expect(layers.staticCasters).toBe(1)
  layers.render(camera)
  expect(layers.staticCasters).toBe(0)
  wall.geometry.index!.setX(3, 1)
  wall.geometry.index!.needsUpdate = true
  layers.render(camera)
  expect(layers.staticCasters).toBe(1)
  expect(bytes).toBe(size * size * 4)
  layers.destroy()
  expect(bytes).toBe(0)
  expect(depthLayers.get(scene)).toBeUndefined()
})

test('capsules follow packed joint slots and omit incomplete bones', () => {
  const model = compose(origin)
  const matrices = [1, 4, 7].flatMap((x) => Array.from(compose({ ...origin, x })))
  const skeleton = { joints: [0, 1, 2].map((y) => ({ parent: y - 1, bind: compose({ ...origin, y }) })) }
  const block = capsuleBlock(8, Float32Array.of(0, 1, 0))!
  function segments(jointOrder: number[], poseRows = boneRows(jointOrder, matrices)) {
    const actor = {
      figure: 'actor',
      layer: 0,
      layerMask: 1,
      uniforms: model,
      geometry: { vertices: new Float32Array() },
      joints: poseRows,
      poseRows,
      skeleton,
      jointOrder,
    }
    const solid = { program: { pass: 'mesh' as const }, background: [], draws: [actor] }
    block.update({ projection: model, solid, faded: [] })
    return Array.from({ length: block.data[3]! }, (_, index) => {
      const start = 4 + index * 8
      return [...block.data.slice(start, start + 3), ...block.data.slice(start + 4, start + 7)]
    })
  }
  const first = [1, 0, 0, 4, 1, 0]
  const second = [4, 1, 0, 7, 2, 0]
  expect(segments([2, 0, 1])).toEqual([first, second])
  expect(segments([2, 1])).toEqual([second])
  expect(segments([2, 0])).toEqual([])
  expect(segments([1, 0, 2], boneRows([1, 0], matrices))).toEqual([first])
})

test('a posed skeleton contributes once across parts, including a collapsed bone, within the view budget', () => {
  const model = compose({ ...origin, x: 2 })
  const actor = {
    figure: 'actor',
    layer: 0,
    layerMask: 1,
    uniforms: model,
    geometry: { vertices: new Float32Array() },
    joints: boneRows([0, 1, 2], [...model, ...model, ...model]),
    skeleton: { joints: [0, 1, 1].map((y, index) => ({ parent: index - 1, bind: compose({ ...origin, y }) })) },
  }
  const solid = { program: { pass: 'mesh' as const }, background: [], draws: [actor, actor] }
  const sun = Float32Array.of(0, 1, 0)
  expect(capsuleBlock(0, sun)).toBeUndefined()
  for (const limit of [1, 2, 8, 16, 32]) {
    const block = capsuleBlock(limit, sun)!
    block.update({ projection: model, solid, faded: [] })
    expect(block.data[3]).toBe(Math.min(2, limit))
    expect(Array.from(block.data.slice(4, 7))).toEqual([2, 0, 0])
    expect(Array.from(block.data.slice(8, 11))).toEqual([2, 1, 0])
    expect(block.data.every(Number.isFinite)).toBe(true)
    block.update({ projection: model, solid: { ...solid, draws: [] }, faded: [] })
    expect(block.data[3]).toBe(0)
  }
})
