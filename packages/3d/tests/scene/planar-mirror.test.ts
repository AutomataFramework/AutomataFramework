import { expect, test } from 'bun:test'
import { dot } from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import { cameraAxes, projection, project } from '../../src/cameras/camera.ts'
import { compose } from '../../src/geometry/matrix.ts'
import { createRenderTexture, mirror, releaseView, renderView } from '../../src/index.ts'
import { mirrorSurfaces, reflectedView } from '../../src/reflections/planar/camera.ts'
import { resolveScene, scene3D } from '../../src/scene.ts'
import type { Surface } from '../../src/stage/stage.ts'
import { clipProjection, installViews } from '../../src/views/view.ts'
import { frame } from '../features/render-graph/frame.ts'

const origin = { x: 0, y: 0, z: 0 }
const viewport = { left: 0, top: 0, right: 640, bottom: 360 }
test('mirror3D validates positive dimensions and defaults to full strength with no blur', () => {
  const size2D: [number, number] = [3, 2]
  const scene = scene3D({
    format: 2,
    kind: 'scene3D',
    id: 'hall',
    objects: [{ id: 'glass', components: { mirror3D: { size2D } } }],
  })
  expect(scene.objects[0]!.components?.mirror3D).toEqual({ size2D, strength: 1, roughness: 0 })
  for (const invalid of [
    { size2D: [0, 2] },
    { size2D: [1] },
    { strength: -0.1 },
    { strength: 1.1 },
    { roughness: -1 },
    { roughness: 2 },
    { waves: 1 },
  ])
    expect(mirror.safeParse({ size2D, ...invalid }).success).toBe(false)
  expect(mirror.parse({ size2D, strength: 0, roughness: 1 })).toEqual({ size2D, strength: 0, roughness: 1 })
})

for (const lens of [
  { type: 'perspective', fieldOfView: 55 },
  { type: 'orthographic', height: 8 },
] as const)
  test(lens.type + ' reflects a tilted camera across translated still water in both directions', () => {
    const world = compose({ ...origin, y: 1 }, { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }, { x: -2, y: 3, z: 1 })
    for (const side of [-1, 1]) {
      const camera = {
        ...frame(640, 360).camera,
        position3D: { x: 2, y: 1 + side * 3, z: 6 },
        target3D: { ...origin, y: 1 },
        projection: lens,
      }
      const portrait = { left: 125, top: -205, right: 485, bottom: 575 }
      const mainMatrix = projection(camera, [640, 360], portrait)
      const view = reflectedView(camera, world, mainMatrix)
      expect(view.camera.position3D.y).toBeCloseTo(1 - side * 3)
      expect(dot(camera.position3D, view.clip.normal3D) - view.clip.distance).toBeCloseTo(3)
      expect(dot(view.camera.position3D, view.clip.normal3D) - view.clip.distance).toBeCloseTo(-3)
      const again = reflectedView(view.camera, world, view.projection).camera
      expect(dot(cameraAxes(camera).up, again.up3D)).toBeCloseTo(1)
      const main = project(mainMatrix, portrait, { x: 1, y: 1 - side, z: 0 })
      const reflected = project(view.projection, portrait, { x: 1, y: 1 + side, z: 0 })
      expect(main.x + reflected.x).toBeCloseTo(portrait.left + portrait.right, 3)
      expect(main.y).toBeCloseTo(reflected.y, 3)
    }
  })

test('upward orthographic views keep nearby water and skip a grazing reflection with no retained volume', () => {
  const view = frame(640, 360)
  const water = compose({ ...origin, z: -4 }, { x: -Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }, { x: 1, y: 1, z: 1 })
  const camera = {
    ...view.camera,
    position3D: { ...origin, y: 2 },
    target3D: { x: 0, y: 2 + Math.tan(Math.PI / 36), z: -1 },
    projection: { type: 'orthographic' as const, height: 6 },
  }
  const main = projection(camera, [640, 360], viewport)
  expect(project(main, viewport, { ...origin, z: -4 }).visible).toBe(true)
  const reflected = reflectedView(camera, water, main)
  expect(clipProjection(reflected.projection, reflected.clip)).toBe(true)
  for (const y of [0.25, -0.25]) expect(project(reflected.projection, viewport, { x: 0, y, z: -4 }).visible).toBe(y > 0)
  const grazing = { ...camera, position3D: { ...origin, y: 3 }, target3D: { x: 0, y: 3, z: -1 } }
  const edge = reflectedView(grazing, water, projection(grazing, [640, 360], viewport))
  expect(clipProjection(edge.projection, edge.clip)).toBe(false)
})

const surface = (id: string, x: number, width: number) => ({
  id,
  position3D: { ...origin, x },
  components: { mirror3D: { size2D: [width, 1] } },
})

test('visible area wins over world size and a game view consumes a slot before mirrors', () => {
  const view = frame(640, 360)
  view.draws.projection = projection(view.camera, [640, 360], viewport)
  view.draws.scene = resolveScene(
    scene3D({
      format: 2,
      kind: 'scene3D',
      id: 'gallery',
      objects: [surface('edge', 3.7, 4), surface('small', 1, 0.5), surface('large', 0, 1), surface('outside', 7, 1)],
    }),
  )
  const chosen = (quality: 'high' | 'ultra', remaining: number) =>
    mirrorSurfaces({ ...view, quality }, remaining)
      .filter((row) => row.selected)
      .map((row) => row.id)
  expect(chosen('high', 2)).toEqual(['large'])
  expect(chosen('ultra', 4)).toEqual(['large', 'small'])
  let textures = 0
  const owner = {
    renderTexture: () => {
      textures++
      return { destroy: () => textures-- }
    },
  } as unknown as RenderOwner
  const stage = { views: { owner, pipelines: { passes: () => ({ views: 2 }) } }, release() {} } as unknown as Surface
  const available = installViews(stage, {} as Parameters<typeof installViews>[1])!
  const into = createRenderTexture(owner, 'monitor', { width: 32, height: 32, colour: 'rgba8unorm' })
  renderView(owner, into, { camera: view.camera })
  expect(chosen('ultra', available())).toEqual(['large'])
  renderView(owner, into, { camera: view.camera })
  expect(chosen('high', available())).toEqual([])
  releaseView(owner, into)
  stage.release()
  expect(textures).toBe(0)
})
