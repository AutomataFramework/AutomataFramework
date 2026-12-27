import { expect, test } from 'bun:test'
import { nearWalk } from '../../fixtures/splats/near-walk.ts'
import { footprint } from '../../lib/reference-splat.ts'
import { splatFootprintFloor, splatPixel } from '../../../src/shaders/splat/constants.ts'
import { figureRows } from '../../../src/shaders/shared/layout.ts'
import { compose } from '../../../src/scene.ts'
import { splatSurface3D } from '../../../src/surfaces/splat.ts'
import { meshSurface3D } from '../../../src/surfaces/mesh.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
const origin = { x: 0, y: 0, z: 0 }
const light = { sunDirection3D: { ...origin, z: 1 }, ambient: 0 }
test('reference mesh interpolates tint and filters the texture at interpolated UVs', async () => {
  const backend = referenceBackend3D()
  backend.resize(1, 1)
  const surface = meshSurface3D(backend)
  const texture = backend.createTexture({
    width: 2,
    height: 1,
    bytes: new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255]),
  })
  const vertices = new Float32Array([
    -1, -1, 0, 0, 0, 1, 0, 0, 1, 1, 1, 1, -1, 0, 0, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0.5, 1, 0, 1, 1,
  ])
  const batch = { geometry: backend.createGeometry({ vertices, texture }), uniforms: new Float32Array(40) }
  surface.draw(batch, { position3D: origin }, compose(origin), light, 1)
  backend.drawSurfaces({ background: [0, 0, 0, 1], program: surface.program, draws: [batch] })
  expect(Array.from((await backend.readTargets()).colour)).toEqual([64, 96, 0, 255])
})
test('a rotated ellipse uses centre depth, faces the camera and discards faint pixels', async () => {
  const backend = referenceBackend3D()
  backend.resize(21, 21)
  const surface = splatSurface3D(backend)
  const geometry = surface.prepareModel({
    count: 2,
    matrix: compose(origin),
    positions: [0, 0, 0.5, 0, 0, 0.25],
    scales: [0.5, 0.1, 0.05, 1, 1, 0.1],
    rotations: [Math.SQRT1_2, Math.SQRT1_2, 0, 0, 0, 0, 0, 1],
    opacity: [1, 0.01],
    colours: [1, 0, 0, 0, 1, 0],
  })
  const batch = { geometry, uniforms: new Float32Array(40) }
  surface.draw(batch, { position3D: origin }, compose(origin), light, 3)
  backend.drawSurfaces({ background: [0, 0, 0, 1], program: surface.program, draws: [batch] })
  const { depth, owner, colour } = await backend.readTargets()
  const middle = 220
  expect(depth[middle + 3 * 21]).toBe(0.5)
  expect(owner[middle + 3 * 21]).toBe(3)
  expect(owner[middle + 5 * 21]).toBe(0)
  expect(owner[middle + 5]).toBe(0)
  expect(Array.from(colour.slice(middle * 4, middle * 4 + 4))).toEqual([255, 0, 0, 255])
})

test('quantized rotation preserves disc radii and a zero thickness disc stays lit', async () => {
  const backend = referenceBackend3D()
  backend.resize(21, 21)
  const surface = splatSurface3D(backend)
  const geometry = surface.prepareModel({
    count: 1,
    matrix: compose(origin),
    positions: [0, 0, 0.5],
    scales: [0.5, 0.1, 0],
    rotations: [0, 0, 90 / 127, 90 / 127],
    opacity: [1],
    colours: [1, 1, 1],
  })
  const { vertices } = geometry
  expect(vertices[6]).toBeCloseTo(0, 6)
  expect(vertices[7]).toBeCloseTo(0.5, 6)
  expect(vertices[9]).toBeCloseTo(-0.1, 6)
  const batch = { geometry, uniforms: new Float32Array(40) }
  surface.draw(batch, { position3D: origin }, compose(origin), light, 4)
  backend.drawSurfaces({ background: [0, 0, 0, 1], program: surface.program, draws: [batch] })
  const { owner, colour } = await backend.readTargets()
  expect(owner[220]).toBe(4)
  expect(colour[220 * 4 + 3]).toBe(255)
})

test('opaque splats respect the 0.45 NDC cap and cull hidden centres', async () => {
  const backend = referenceBackend3D()
  backend.resize(200, 200)
  const surface = splatSurface3D(backend)
  const geometry = surface.prepareModel({
    count: 1,
    matrix: compose(origin),
    positions: [0, 0, 0],
    scales: [2, 2, 2],
    rotations: [0, 0, 0, 1],
    opacity: [1],
    colours: [1, 1, 1],
  })
  const batch = { geometry, uniforms: new Float32Array(40) }
  async function pixels(x: number, w: number) {
    const projection = compose(origin)
    projection[15] = w
    surface.draw(batch, { position3D: { x, y: 0, z: 0.05 } }, projection, light, 3)
    batch.uniforms[figureRows.surface.w] = 0.1
    backend.drawSurfaces({ background: [0, 0, 0, 1], program: surface.program, draws: [batch] })
    const { owner } = await backend.readTargets()
    const radii: number[] = []
    for (const [index, id] of owner.entries())
      if (id === 3) radii.push(Math.hypot((index % 200) - 99.5, Math.floor(index / 200) - 99.5) / 100)
    return radii
  }
  expect(await pixels(0, 0.10048)).toHaveLength(0)
  expect(await pixels(0.3, 0.2)).toHaveLength(0)
  const distant = await pixels(0, 20)
  expect(Math.max(...distant)).toBeCloseTo(Math.hypot(0.1, 0.0075 * Math.sqrt(0.75)), 2)
  const close = await pixels(0, 0.2)
  expect(Math.max(...close)).toBeLessThanOrEqual(0.45)
  // Half coverage falls at squared radius 0.75, inside the capped 45-pixel ellipse.
  expect(close).toHaveLength(4784)
})

test('the near walk fades across one depth radius without exceeding the cap', () => {
  const axes = [
    { x: 1, y: 0, w: 0 },
    { x: 0, y: 1, w: 0 },
    { x: 0, y: 0, w: nearWalk.scaleZ },
  ]
  let previous = 0
  for (let step = -100; step <= 200; step++) {
    const w = nearWalk.near + step / 1000
    const shape = footprint({ x: 0, y: 0, w }, axes, 320, 180, nearWalk.near, false, 1)
    const fade = shape?.fade ?? 0
    expect(fade).toBeGreaterThanOrEqual(previous)
    expect(fade).toBeLessThanOrEqual(1)
    expect(fade - previous).toBeLessThanOrEqual(0.010001)
    expect(fade).toBeCloseTo(step <= 0 ? 0 : Math.min(1, step / 100), 6)
    if (shape) expect(Math.sqrt(shape.xx) / 160).toBeLessThanOrEqual(0.450001)
    previous = fade
  }
})

test('the frustum edge holds the slope and a tenth-pixel disc loses energy density as it widens', () => {
  const disc = [
    { x: 0.001, y: 0, w: 0 },
    { x: 0, y: 0.001, w: 0 },
  ]
  const at = (x: number, depth: number) =>
    footprint({ x, y: 0, w: 1 }, [...disc, { x: 0, y: 0, w: depth }], 200, 200, 0.1, false, 0.5)!
  expect(at(1, 0.01).xx).toBeCloseTo(at(0.99, 0.01).xx, 1)
  expect(at(1.4, 0.01)).toEqual(at(1, 0.01))
  const tiny = at(0, 0)
  expect(splatPixel(200)).toBe((2 * splatFootprintFloor) / 200)
  expect(Math.sqrt(tiny.xx)).toBeCloseTo(Math.sqrt(0.75 ** 2 + 0.1 ** 2), 6)
  expect(tiny.k).toBeCloseTo(0.1 ** 2 / (0.75 ** 2 + 0.1 ** 2), 6)
})

test('skinned reference splats use filtered coverage within the 0.45 NDC cap', async () => {
  const backend = referenceBackend3D()
  backend.resize(201, 201)
  const surface = splatSurface3D(backend)
  const joints = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])
  async function radius(scale: number, opacity = 1) {
    const geometry = surface.prepareSkin(
      {
        count: 1,
        matrix: compose(origin),
        positions: [0, 0, 0.5],
        scales: [scale, scale, scale],
        rotations: [0, 0, 0, 1],
        opacity: [opacity],
        colours: [1, 1, 1],
      },
      { joints: [0, 0, 0, 0], weights: [1, 0, 0, 0] },
    )
    const program = geometry.program!
    const batch = { geometry, joints, uniforms: new Float32Array(40) }
    surface.draw(batch, { position3D: origin }, compose(origin), light, 1)
    backend.drawSurfaces({ background: [0, 0, 0, 1], program, draws: [batch] })
    const { owner } = await backend.readTargets()
    return owner.subarray(100 * 201 + 100, 101 * 201).lastIndexOf(1)
  }
  // One NDC unit spans 100.5 pixels. Test the last covered pixel on the centre row.
  expect(await radius(0.1)).toBe(Math.floor(Math.hypot(10.05 * 1.18, 0.75 * Math.sqrt(0.75))))
  expect(await radius(0.008)).toBe(1)
  expect(await radius(0.1, 0.01)).toBe(-1)
  expect(await radius(2)).toBe(Math.floor(100.5 * 0.45 * Math.sqrt(0.75)))
})
