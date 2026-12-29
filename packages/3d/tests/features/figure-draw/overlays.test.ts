import { expect, test } from 'bun:test'
import { createSimulationHost } from '@automataframework/core'
import type { RenderOwner, GpuTexture, InputValue } from '@automataframework/core/render'
import {
  registerFigure,
  releaseFigure,
  setFigureOverlay,
  paintFigureOverlay,
  wearGarment,
  type FigurePart,
} from '../../../src/index.ts'
import { draws, surfaceState } from '../../../src/figure-draw/overlays/overlays.ts'
import { liveFigures3D } from '../../../src/figure-draw/prepare.ts'
import { bindSurface, surfacePictures } from '../../../src/figure-draw/deform/surface.ts'
import { batchStore3D, type Geometry } from '../../../src/geometry/batches.ts'
import { keeper3D } from '../../../src/geometry/lifetime.ts'
import { plainMesh } from '../../../src/shaders/plain/mesh.ts'
import { plainSplat } from '../../../src/shaders/plain/splat.ts'
import { splatView } from '../../../src/stage/frame/splats.ts'
import { compose } from '../../../src/geometry/matrix.ts'
import { cloud, mesh, rig, origin } from '../figure-live/parts.ts'
import { coveredSkin, garmentSamples, surfaceRecords } from '../../../src/figure-draw/parts/surface.ts'

const picture = (size = 8) => ({ width: size, height: size, bytes: new Uint8Array(size * size * 4).fill(9) })
function fixture(parts: FigurePart[] = [{ ...mesh, texture: picture(), regions: Uint8Array.of(7, 7, 7) }]) {
  const host = createSimulationHost()
  const live = liveFigures3D(host, batchStore3D(), draws(host))
  registerFigure(host, 'paper', parts, rig)
  const geometry = draws(host).get('paper')!.parts
  const copies: number[][] = []
  const writes: number[] = []
  const owner = {
    texture(_name: string, { width, height }: { width: number; height: number }) {
      return {
        texture: { width, height },
        write(bytes: Uint8Array) {
          writes.push(bytes.length)
        },
        destroy() {},
      }
    },
    renderer: {
      copyTextureToTexture(
        block: { width: number; height: number },
        _target: object,
        _region: null,
        { x, y }: { x: number; y: number },
      ) {
        copies.push([x, y, block.width, block.height])
      },
    },
  } as unknown as RenderOwner
  const lifetime = keeper3D(() => {})
  const upload = surfacePictures(owner, lifetime)
  function bind(part: Geometry) {
    const inputs: Record<string, InputValue> = {}
    const shader = part.program?.pass === 'splat' ? plainSplat : plainMesh
    const source = bindSurface(shader, part, inputs, (data) => data as unknown as GpuTexture, upload)
    return { inputs, source }
  }
  return {
    host,
    geometry,
    bind,
    writes,
    copies,
    close() {
      live.close()
      lifetime.close()
    },
  }
}

test('painting an interior patch uploads only that rectangle and preserves every surrounding channel', () => {
  const { host, geometry, bind, writes, copies, close } = fixture()
  const part = geometry[0]!
  expect(bind(part).source).toBe(plainMesh)
  const at = { x: 2, y: 3, width: 3, height: 2 }
  const bytes = Uint8Array.from({ length: 24 }, (_, i) => i + 32)
  const paint = () => paintFigureOverlay(host, 'paper', 2, at, bytes)
  expect(paint).toThrow()
  const original = picture()
  setFigureOverlay(host, 'paper', 2, { id: 'mud', picture: original })
  const first = bind(part)
  paint()
  expect(bind(part).source).toBe(first.source)
  expect(writes).toEqual([256, 24])
  expect(copies).toEqual([[2, 3, 3, 2]])
  const after = surfaceState.get(part)!.layers[2]!.picture
  const expected = new Uint8Array(256).fill(9)
  expected.set(bytes.subarray(0, 12), 104)
  expected.set(bytes.subarray(12), 136)
  expect(after.bytes).toEqual(expected)
  expect(original.bytes.every((value) => value === 9)).toBe(true)
  for (const change of [{ x: -1 }, { y: 7 }, { x: 6 }, { height: 0 }, { width: -1 }, { y: 2.5 }, { x: NaN }]) {
    expect(() => paintFigureOverlay(host, 'paper', 2, { ...at, ...change }, bytes)).toThrow(RangeError)
  }
  expect(() => paintFigureOverlay(host, 'paper', 2, at, bytes.subarray(1))).toThrow(RangeError)
  expect(after.bytes).toEqual(expected)
  expect(copies).toHaveLength(1)
  setFigureOverlay(host, 'paper', 2, null)
  expect(after.updates.size).toBe(0)
  expect(bind(part).source).toBe(plainMesh)
  expect(paint).toThrow()
  close()
})

test('four slots compose by layer number, including half and quarter size, with regional tint and roughness', () => {
  const { host, geometry, bind, close } = fixture()
  const colours = [
    [255, 0, 0],
    [0, 255, 0],
    [0, 0, 255],
    [255, 255, 255],
  ]
  for (const slot of [3, 1, 2, 0] as const) {
    const ink = picture([8, 4, 2, 4][slot])
    ink.bytes.set([...colours[slot]!, 255])
    setFigureOverlay(host, 'paper', slot, {
      id: 'colour' + slot,
      picture: ink,
      regions: { 7: { strength: 0.5, tint: slot === 3 ? '#ff0000' : '#ffffff', roughness: slot / 4 } },
    })
  }
  const part = geometry[0]!
  const { inputs, source } = bind(part)
  const names = source.inputs.map((input) => input.name).filter((name) => /^overlay[0-3]$/.test(name))
  expect(names).toEqual(['overlay0', 'overlay1', 'overlay2', 'overlay3'])
  const rows = inputs.overlayRows as unknown as Float32Array
  const mixed = [0, 0, 0, 0]
  for (const name of names) {
    const slot = Number(name.at(-1))
    const row = rows.subarray((slot * 256 + 7) * 8)
    const texel = surfaceState.get(part)!.layers[slot]!.picture.bytes
    const amount = (row[4]! * texel[3]!) / 255
    for (let i = 0; i < 4; i++) {
      const target = i === 3 ? row[3]! : (row[i]! * texel[i]!) / 255
      mixed[i] = mixed[i]! * (1 - amount) + target * amount
    }
  }
  expect(mixed).toEqual([0.5625, 0.125, 0.25, 0.53125])
  for (const slot of [-1, 4, 0.5, NaN])
    expect(() => setFigureOverlay(host, 'paper', slot as 0, null)).toThrow(RangeError)
  for (const size of [0, 1, 3, 16])
    expect(() => setFigureOverlay(host, 'paper', 0, { id: 'x', picture: picture(size) })).toThrow(RangeError)
  expect(() =>
    setFigureOverlay(host, 'paper', 0, { id: 'x', picture: { ...picture(), bytes: new Uint8Array(7) } }),
  ).toThrow(RangeError)
  releaseFigure(host, 'paper')
  expect(() => setFigureOverlay(host, 'paper', 0, null)).toThrow()
  close()
})

const mask = { picture: { width: 1, height: 1, bytes: Uint8Array.of(255) }, threshold: 0.5 }
test('a cloud without atlas coordinates uses only its region rows', () => {
  const { host, geometry, bind, writes, close } = fixture([{ ...cloud, regions: Uint8Array.of(9) }])
  const part = geometry[0]!
  setFigureOverlay(host, 'paper', 0, { id: 'red', picture: picture() })
  expect(bind(part).source).toBe(plainSplat)
  setFigureOverlay(host, 'paper', 1, {
    id: 'blue',
    picture: picture(),
    regions: { 9: { tint: '#0000ff', strength: 0.75 } },
  })
  const { inputs } = bind(part)
  expect(Object.keys(inputs)).toEqual(['surfacePoints', 'overlayRows'])
  expect((inputs.surfacePoints as unknown as Float32Array)[2]).toBe(9)
  const start = (256 + 9) * 8
  expect((inputs.overlayRows as unknown as Float32Array).slice(start, start + 5)).toEqual(
    Float32Array.of(0, 0, 1, -1, 0.75),
  )
  expect(writes).toEqual([])
  close()
})

test('wear reveals only directly covered splats and clears back to the original shader', () => {
  const { host, geometry, bind, close } = fixture(
    [0, 1, 2].map((layer) =>
      Object.assign({}, cloud, {
        layer,
        opacity: Float32Array.of(1),
        atlasUV: Float32Array.of(layer / 4, 0.25),
        covered: Uint8Array.of(layer === 2 ? 0 : layer + 1),
      }),
    ),
  )
  const select = splatView()
  function shown() {
    const frame = {
      width: 320,
      height: 240,
      camera: { position3D: { ...origin, z: 2 }, target3D: origin },
      draws: {
        projection: compose(origin),
        raw: geometry.map((part) => ({ geometry: part })),
        faded: [{ draws: geometry.map((part) => ({ geometry: part })) }],
        late: [{ draws: geometry.map((part) => ({ geometry: part })) }],
        solid: {
          draws: geometry.map((part) => ({ geometry: part, uniforms: compose(origin), joints: new Float32Array(12) })),
        },
      },
    }
    select(frame as unknown as Parameters<typeof select>[0], 0)
    const visible = frame.draws.solid.draws.map((draw) => draw.geometry)
    for (const group of [frame.draws.raw, frame.draws.faded[0]!.draws, frame.draws.late[0]!.draws]) {
      expect(group.map((draw) => draw.geometry.layer)).toEqual(visible.map((part) => part.layer))
    }
    return visible
  }
  expect(shown().map((part) => part.layer)).toEqual([2])
  for (const layer of [0, -1, 31, 1.2, NaN]) expect(() => wearGarment(host, 'paper', layer, mask)).toThrow(RangeError)
  for (const threshold of [-1, 2, NaN, Infinity])
    expect(() => wearGarment(host, 'paper', 2, { ...mask, threshold })).toThrow(RangeError)
  wearGarment(host, 'paper', 2, mask)
  const parts = shown()
  expect(parts.map((part) => part.layer)).toEqual([1, 2])
  const lining = bind(parts[0]!).inputs
  expect(lining.threshold2).toBe(0.5)
  expect(lining.surfacePoints as unknown as Float32Array).toEqual(Float32Array.of(0.25, 0.25, 0, 1, 0.5, 0.25, 2, 0))
  wearGarment(host, 'paper', 2, null)
  expect(shown().map((part) => part.layer)).toEqual([2])
  expect(bind(shown()[0]!).source).toBe(plainSplat)
  close()
})

test('covered mesh skin takes the mask of the nearer garment even when the outer garment comes first', () => {
  const { geometry, host, bind, close } = fixture(
    [2, 1, 30].map((layer) =>
      Object.assign({}, mesh, {
        layer,
        positions: mesh.positions.map((value, i) => (i % 3 === 2 && layer !== 30 ? layer / 20 : value)),
      }),
    ),
  )
  const skin = geometry[2]!
  coveredSkin.set(skin, true)
  expect(surfaceRecords(skin, undefined, garmentSamples(geometry)).layers).toEqual(new Set([1]))
  wearGarment(host, 'paper', 2, mask)
  expect(bind(geometry[0]!).inputs.threshold2).toBe(0.5)
  expect(bind(geometry[1]!).source).toBe(plainMesh)
  expect(bind(skin).inputs.threshold2).toBeUndefined()
  expect(bind(skin).source).not.toBe(plainMesh)
  close()
})

function triangle(layer: number, size: number, depth: number, facing = 1) {
  const vertices = new Float32Array(33)
  for (const [i, [x, y]] of (
    [
      [0, 0],
      [1, 0],
      [0, 1],
    ] as const
  ).entries())
    vertices.set([x * size, y * size, depth, 0, 0, facing, x, y], 11 * i)
  return { vertices, layer }
}

test('a broad inner triangle beats nearby coat vertices and projects each corner inside its own island', () => {
  const skin = triangle(30, 1, 0)
  coveredSkin.set(skin, true)
  const inside = triangle(1, 4, 0.02)
  const coat = triangle(2, 1, 0.05)
  const back = triangle(3, 1, 0.01, -1)
  const { rows, layers } = surfaceRecords(skin, undefined, garmentSamples([back, coat, inside]))
  expect(layers).toEqual(new Set([1]))
  expect([rows[4], rows[5], rows[12], rows[13], rows[20], rows[21]]).toEqual([0, 0, 0.25, 0, 0, 0.25])
  expect(surfaceRecords(skin, undefined, garmentSamples([back])).layers).toEqual(new Set([3]))
})
