import { expect, test } from 'bun:test'
import { compose3D } from '../../../src/scene.ts'
import { meshSurface3D, splatSurface3D } from '../../../src/index.ts'
import { animatedCloud3D } from '../../../src/features/splat-surface/splat.ts'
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
  surface.draw(batch, { position3D: origin }, compose3D(origin), light, 1)
  backend.drawSurfaces({ background: [0, 0, 0, 1], program: surface.program, draws: [batch] })
  expect(Array.from((await backend.readTargets()).colour)).toEqual([64, 96, 0, 255])
})
test('a rotated ellipse uses centre depth, faces the camera and discards faint pixels', async () => {
  const backend = referenceBackend3D()
  backend.resize(21, 21)
  const surface = splatSurface3D(backend)
  const geometry = surface.prepareModel({
    count: 2,
    matrix: compose3D(origin),
    positions: [0, 0, 0.5, 0, 0, 0.25],
    scales: [0.5, 0.1, 0.05, 1, 1, 0.1],
    rotations: [Math.SQRT1_2, Math.SQRT1_2, 0, 0, 0, 0, 0, 1],
    opacity: [1, 0.49],
    colours: [1, 0, 0, 0, 1, 0],
  })
  const batch = { geometry, uniforms: new Float32Array(40) }
  surface.draw(batch, { position3D: origin }, compose3D(origin), light, 3)
  backend.drawSurfaces({ background: [0, 0, 0, 1], program: surface.program, draws: [batch] })
  const { depth, owner, colour } = await backend.readTargets()
  const middle = 220
  expect(depth[middle + 3 * 21]).toBe(0.5)
  expect(owner[middle + 3 * 21]).toBe(3)
  expect(owner[middle + 4 * 21]).toBe(0)
  expect(owner[middle + 5]).toBe(0)
  expect(Array.from(colour.slice(middle * 4, middle * 4 + 4))).toEqual([255, 0, 0, 255])
})

test('quantized rotation preserves disc radii and a zero thickness disc stays lit', async () => {
  const backend = referenceBackend3D()
  backend.resize(21, 21)
  const surface = splatSurface3D(backend)
  const geometry = surface.prepareModel({
    count: 1,
    matrix: compose3D(origin),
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
  surface.draw(batch, { position3D: origin }, compose3D(origin), light, 4)
  backend.drawSurfaces({ background: [0, 0, 0, 1], program: surface.program, draws: [batch] })
  const { owner, colour } = await backend.readTargets()
  expect(owner[220]).toBe(4)
  expect(colour[220 * 4 + 3]).toBe(255)
})

test('opaque splats reach Gaussian half maximum, respect the 0.35 NDC cap and cull hidden centres', async () => {
  const backend = referenceBackend3D()
  backend.resize(200, 200)
  const surface = splatSurface3D(backend)
  const geometry = surface.prepareModel({
    count: 1,
    matrix: compose3D(origin),
    positions: [0, 0, 0],
    scales: [2, 2, 2],
    rotations: [0, 0, 0, 1],
    opacity: [1],
    colours: [1, 1, 1],
  })
  const batch = { geometry, uniforms: new Float32Array(40) }
  async function pixels(x: number, w: number) {
    const projection = compose3D(origin)
    projection[15] = w
    surface.draw(batch, { position3D: { x, y: 0, z: 0.05 } }, projection, light, 3)
    backend.drawSurfaces({ background: [0, 0, 0, 1], program: surface.program, draws: [batch] })
    const { owner } = await backend.readTargets()
    const radii: number[] = []
    for (const [index, id] of owner.entries())
      if (id === 3) radii.push(Math.hypot((index % 200) - 99.5, Math.floor(index / 200) - 99.5) / 100)
    return radii
  }
  expect(await pixels(0, 0.10048)).toHaveLength(0)
  expect(await pixels(0.28, 0.2)).toHaveLength(0)
  const distant = await pixels(0, 20)
  expect(Math.max(...distant)).toBeCloseTo((2 / 20) * Math.sqrt(2 * Math.LN2), 2)
  const close = await pixels(0, 0.2)
  expect(Math.max(...close)).toBeLessThanOrEqual(0.35)
  const count = close.length
  expect(count).toBeGreaterThan(3700)
  expect(count).toBeLessThan(3900)
})

test('skinned shaders bound Gaussian half maximum on WebGL2 and WebGPU', () => {
  const { vertex, fragment, wgsl } = animatedCloud3D
  for (const shader of [vertex + fragment, wgsl]) {
    expect(shader).toContain('cap=.35*p.w/1.18')
    expect(shader).toContain('max(projected,pixel*pixel)')
    expect(shader).toContain('pigment.a*exp(-0.5*radius)<0.5')
  }
})

test('skinned reference splats reach Gaussian half maximum within the 0.35 NDC cap', async () => {
  const backend = referenceBackend3D()
  backend.resize(201, 201)
  const surface = splatSurface3D(backend)
  const joints = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0])
  async function radius(scale: number, opacity = 1) {
    const geometry = surface.prepareSkin(
      {
        count: 1,
        matrix: compose3D(origin),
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
    surface.draw(batch, { position3D: origin }, compose3D(origin), light, 1)
    backend.drawSurfaces({ background: [0, 0, 0, 1], program, draws: [batch] })
    const { owner } = await backend.readTargets()
    return owner.subarray(100 * 201 + 100, 101 * 201).lastIndexOf(1)
  }
  // One NDC unit spans 100.5 pixels. Test the last covered pixel on the centre row.
  expect(await radius(0.1)).toBe(Math.floor(100.5 * 0.1 * Math.sqrt(2 * Math.LN2)))
  expect(await radius(0.008)).toBe(0)
  expect(await radius(0.1, 0.49)).toBe(-1)
  expect(await radius(2)).toBe(Math.floor(100.5 * 0.35))
})
