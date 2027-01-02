import { expect, test } from 'bun:test'
import type { RenderOwner } from '@automataframework/core/render'
import { passes, qualityPresets } from '../src/appearance/passes.ts'
import { addDecal3D, clearDecals3D, configureDecals, decalPool, pools, type Decal3D } from '../src/decals/pool.ts'
import { decalRows } from '../src/decals/rows.ts'
import { decalShader } from '../src/shaders/decals/project.ts'
import { offlineShader } from './lib/offline-shader.ts'

const mark: Decal3D = {
  position3D: { x: 1, y: 2, z: 3 },
  normal3D: { x: 0, y: 0, z: 2 },
  size: 2,
  turn: 0,
  material: 'brass',
}

test('presets reserve no marks and enforce each tier ceiling', () => {
  const limits = { low: 16, medium: 64, high: 256, ultra: 1024 }
  for (const tier of Object.keys(limits) as (keyof typeof limits)[]) {
    expect(qualityPresets[tier].decals).toBe(0)
    for (const decals of [0, limits[tier], -1, 0.5, limits[tier] + 1])
      expect(passes.safeParse({ [tier]: { decals } }).success).toBe(decals === 0 || decals === limits[tier])
  }
})

test('owner-local presentation leaves the game and a disabled renderer untouched', () => {
  const owner = Object.freeze({}) as RenderOwner
  configureDecals(owner, 0, 'physical')
  addDecal3D(owner, mark)
  expect(pools.get(owner)).toBeUndefined()
  for (const lighting of ['retro', 'painted']) {
    configureDecals(owner, 1024, lighting)
    for (let index = 0; index < 17; index++) addDecal3D(owner, { ...mark, material: String(index) })
    const pool = pools.get(owner)!
    expect(pool.size).toBe(16)
    expect(pool.count).toBe(16)
    expect(pool.materials[0]).toBe('16')
    clearDecals3D(owner)
    expect(pool.count).toBe(0)
  }
  configureDecals(owner, 1024, 'plain')
  expect(pools.get(owner)).toBeUndefined()
  expect(Object.keys(owner)).toEqual([])
})

test('invalid placements cannot evict a mark or upload a non-finite transform', () => {
  const pool = decalPool(2)
  pool.add(mark)
  pool.add(mark)
  pool.flush(0, () => {})
  const before = pool.values.slice()
  for (const value of [Infinity, -Infinity, NaN]) {
    pool.add({ ...mark, size: value })
    pool.add({ ...mark, turn: value })
    for (const axis of ['x', 'y', 'z']) {
      pool.add({ ...mark, position3D: { ...mark.position3D, [axis]: value } })
      pool.add({ ...mark, normal3D: { ...mark.normal3D, [axis]: value } })
    }
  }
  const uploads: number[] = []
  pool.flush(1, (index) => uploads.push(index))
  expect(uploads).toEqual([])
  expect(pool.values).toEqual(before)
  expect(pool.first).toBe(0)
})

test('slot n + capacity replaces n without reallocating or uploading unchanged rows', () => {
  const pool = decalPool(3)
  const { values, materials } = pool
  const rows: number[] = []
  const flush = (time: number) => {
    rows.length = 0
    pool.flush(time, (index) => rows.push(index))
    return [...rows]
  }
  pool.add(mark)
  pool.add({ ...mark, turn: 90, life: 1 })
  pool.add(mark)
  expect(flush(100)).toEqual([0, 1, 2])
  expect(values[3]).toBeCloseTo(-0.5)
  expect(values[17]).toBeCloseTo(0.5)
  expect(flush(100)).toEqual([])
  expect(flush(600)).toEqual([1])
  expect(values[29]).toBe(0.5)
  pool.add({ ...mark, material: 'other' })
  expect(flush(600)).toEqual([0])
  expect(pool.first).toBe(1)
  expect(materials).toEqual(['other', 'brass', 'brass'])
  expect(flush(1100)).toEqual([1])
  expect(values[29]).toBe(0)
  expect(flush(1600)).toEqual([])
  pool.clear()
  pool.add(mark)
  expect(flush(2000)).toEqual([0])
  expect(pool.values).toBe(values)
  expect(pool.materials).toBe(materials)
})

test('one Ultra texture receives four texels per dirty mark across scan lines and wrap', () => {
  const writes: number[][] = []
  const pool = decalPool(1024)
  let allocated = 0
  const owner = {
    gpu: { api: 'webgpu' },
    programs: {},
    texture(_name: string, description: object) {
      allocated++
      expect(description).toMatchObject({ width: 64, height: 64, format: 'rgba32float', filter: 'nearest' })
      return { texture: {} }
    },
    renderer: {
      initTexture() {},
      backend: {
        get: () => ({ texture: {} }),
        device: {
          queue: {
            writeTexture(
              { origin }: { origin: { x: number; y: number } },
              buffer: ArrayBuffer,
              layout: { offset: number },
              size: number[],
            ) {
              expect(buffer).toBe(pool.values.buffer)
              writes.push([origin.x, origin.y, layout.offset, ...size])
            },
          },
        },
      },
    },
  } as unknown as RenderOwner
  const { flush } = decalRows(owner, pool)
  for (let index = 0; index < 1024; index++) pool.add(mark)
  flush(0)
  flush(100)
  pool.add(mark)
  flush(200)
  expect(allocated).toBe(1)
  expect(writes).toHaveLength(1025)
  expect(writes[16]).toEqual([0, 1, 1024, 4, 1])
  expect(writes[1023]).toEqual([60, 63, 65472, 4, 1])
  expect(writes[1024]).toEqual([0, 0, 0, 4, 1])
})

test('L2 and RST-23 keep each decal program inside minimum WebGL2 budgets', () => {
  for (const features of [[], ['RETRO'], ['PROJECT'], ['PROJECT', 'DISPLAY']]) {
    const shader = offlineShader(decalShader, true, features, 4, 'mesh')
    expect(shader.vertex).toContain('texelFetch')
    const inputs = decalShader.inputs.filter((input) => !input.feature || features.includes(input.feature))
    const numbers = inputs.filter((input) => !['texture', 'depth', 'cube'].includes(input.type))
    const vectors = numbers.reduce(
      (total, input) => total + Number(input.length ?? 1) * (input.type === 'mat4' ? 4 : 1),
      0,
    )
    expect(inputs.length - numbers.length).toBeLessThanOrEqual(16)
    expect(vectors).toBeLessThanOrEqual(224)
    expect(vectors * 16).toBeLessThanOrEqual(16384)
  }
})
