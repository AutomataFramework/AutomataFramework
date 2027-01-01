import { expect, test } from 'bun:test'
import { checkProject, writeContent, type Json } from '@automataframework/core'
import { readFileSync } from 'node:fs'
import { material } from '../src/materials/material.ts'
import { surfaceMaps } from '../src/render-graph/geometry/maps.ts'
import { slab3D } from './vintage/hall.ts'

const original = readFileSync(new URL('../presets/materials/stone.json', import.meta.url), 'utf8')
const stone = JSON.parse(original)
const parallax = { scale: 0.04, steps: 16 }
const maps = { colour: 'tile', height: 'ridge', detail: 'grain' }
const mesh = slab3D(0, 0, 0, 1, 1, 1, 'stone', 1)
const pixel = { width: 1, height: 1, bytes: new Uint8Array(4).fill(128) }

test('omitted surface fields keep the canonical file and packed draw bytes', () => {
  const parsed = material.schema.parse(stone)
  expect(parsed.projection).toBe('uv')
  expect(parsed.tiling).toBe('plain')
  expect(writeContent(material, parsed)).toBe(original)
  const pack = (value: typeof parsed) => {
    const data = new Float32Array(96)
    const surface = surfaceMaps({ ...value, maps: { colour: 'tile' } }, mesh, { tile: pixel })!
    expect(surface.parallax).toBeUndefined()
    expect(surface.detail).toBeUndefined()
    expect(surface.triplanar || surface.broken).toBe(false)
    surface.pack(data)
    return new Uint8Array(data.buffer)
  }
  expect(pack(parsed)).toEqual(pack(stone))
})

test('parallax needs height and accepts only bounded positive metres and whole sample counts', () => {
  const valid = (scale: number, steps: number) =>
    material.schema.safeParse({ ...stone, maps, parallax: { scale, steps } }).success
  expect(material.schema.safeParse({ ...stone, parallax }).success).toBe(false)
  for (const scale of [0, -1, 1.01, NaN, Infinity]) expect(valid(scale, 8)).toBe(false)
  for (const steps of [0, -2, 1.5, 65, NaN, Infinity]) expect(valid(0.1, steps)).toBe(false)
  expect(valid(1, 64)).toBe(true)
  expect(valid(0.001, 1)).toBe(true)
})

test('projection, tiling, size and image references reject invalid values', () => {
  for (const invalid of [
    { projection: 'box' },
    { tiling: 'noise' },
    { detailSize: 0 },
    { detailSize: -1 },
    { detailSize: Infinity },
    { maps: { height: '' } },
    { maps: { detail: '' } },
  ])
    expect(material.schema.safeParse({ ...stone, ...invalid }).success).toBe(false)
})

test('content checks locate missing height and detail images at the exact fields', () => {
  const file = 'content/stone.json'
  function missing(ids: string[]) {
    const assets = ids.map((id) => ({ id, kind: 'image', path: id + '.png' }))
    const files = new Map<string, Json>([
      ['automata.json', { assets, content: [{ kind: 'material3D', id: 'stone', path: file }] }],
      [file, { ...stone, maps, parallax }],
    ])
    return checkProject(files, new Map([['material3D', material]]))
      .filter((problem) => problem.file === file && problem.path[0] === 'maps')
      .map(({ path }) => path.join('.'))
      .toSorted()
  }
  expect(missing(['tile'])).toEqual(['maps.detail', 'maps.height'])
  expect(missing(Object.values(maps))).toEqual([])
})

test('only active maps bind their images and settings', () => {
  const file = material.schema.parse({
    ...stone,
    maps,
    parallax,
    detailSize: 0.125,
    projection: 'triplanar',
    tiling: 'broken',
  })
  const pictures = { tile: pixel, grain: { ...pixel }, ridge: { ...pixel } }
  const active = surfaceMaps(file, mesh, pictures)!
  expect(active.parallax?.image).toBe(pictures.ridge)
  expect(active.detail?.image).toBe(pictures.grain)
  expect(active.detail?.size).toBe(0.125)
  expect(active.triplanar && active.broken).toBe(true)
  expect(() => surfaceMaps(file, mesh, { tile: pixel })).toThrow('ridge')
  expect(() => surfaceMaps(file, mesh, { tile: pixel, ridge: pixel })).toThrow('grain')
  expect(surfaceMaps({ ...file, maps: { detail: 'grain' }, parallax: undefined }, mesh, pictures)?.detail).toBeDefined()
})

test('height alone binds parallax and checks the image reference', () => {
  const file = material.schema.parse({ ...stone, maps: { height: 'ridge' }, parallax })
  expect(surfaceMaps(file, mesh, { ridge: pixel })?.parallax).toEqual({ ...parallax, image: pixel })
  expect(() => surfaceMaps(file, mesh, {})).toThrow('ridge')
})
