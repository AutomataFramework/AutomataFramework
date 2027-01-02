import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { writeContent } from '@automataframework/core'
import { lobeNames, material } from '../src/materials/material.ts'
import { surfaceFinish, weatherAmounts } from '../src/render-graph/geometry/layers.ts'
import { bindLobes } from '../src/render-graph/surfaces/lobes.ts'
import { passNotes3D } from '../src/look/notes.ts'
import { modern, vintage } from '../src/look.ts'
import { plainLook } from '../src/look-definition/definition.ts'
import { slab3D } from './vintage/hall.ts'

const original = readFileSync(new URL('../presets/materials/stone.json', import.meta.url), 'utf8')
const stone = material.schema.parse(JSON.parse(original))
const mesh = slab3D(0, 0, 0, 1, 1, 1, 'stone', 1)
const layer = { id: 'base', material: 'stone', mask: 'height' as const }

test('legacy files keep canonical bytes and bind no finish', () => {
  expect(writeContent(material, stone)).toBe(original)
  const features: string[] = []
  const inputs = {}
  bindLobes(stone, features, inputs)
  bindLobes({ ...stone, coat: 0 }, features, inputs)
  expect(features).toEqual([])
  expect(inputs).toEqual({})
  expect(weatherAmounts(stone, { ...mesh, condition: 'worn' })).toBeUndefined()
})

test('three layers resolve in order and a map must exist', () => {
  const layers = [
    layer,
    { ...layer, id: 'slope', mask: 'slope' as const },
    { ...layer, id: 'spots', mask: { map: 'spots' } },
  ]
  expect(material.schema.safeParse({ ...stone, layers: [{ material: 'stone', mask: 'height' }] }).success).toBe(false)
  const file = material.schema.parse({ ...stone, layers })
  expect(material.schema.safeParse({ ...stone, layers: [...layers, layer] }).success).toBe(false)
  expect(material.schema.safeParse({ ...stone, layers: [{ ...layer, mask: 'noise' }] }).success).toBe(false)
  const spots = { width: 1, height: 1, bytes: new Uint8Array(4) }
  const materials = { stone }
  expect(() => surfaceFinish(file, mesh)).toThrow('layer material')
  expect(() => surfaceFinish(file, mesh, { materials, pictures: {} })).toThrow('spots')
  const result = surfaceFinish(file, mesh, { materials, pictures: { spots } })
  expect(result.masks[2]).toBe(spots)
  expect(Array.from(result.values!.slice(5, 8))).toEqual([0, 1, 0])
  expect(Array.from(result.values!.slice(13, 16))).toEqual([0, 0, 1])
})

test('explicit weather overrides sector defaults including zero', () => {
  const worn = { ...mesh, condition: 'worn' as const }
  expect(weatherAmounts({ ...stone, weather: {} }, worn)).toEqual([0.85, 0.6, 0.35])
  expect(weatherAmounts({ ...stone, weather: { wear: 0 } }, worn)).toEqual([0, 0.6, 0.35])
  expect(weatherAmounts({ ...stone, weather: { wear: 0, dirt: 0, growth: 0 } }, worn)).toBeUndefined()
  for (const key of ['wear', 'dirt', 'growth'])
    for (const value of [-1, 1.01, NaN])
      expect(material.schema.safeParse({ ...stone, weather: { [key]: value } }).success).toBe(false)
})

test('each lobe accepts a bounded share and has a per-look omission reason', () => {
  for (const key of lobeNames) {
    for (const value of [-0.1, 1.01, Infinity])
      expect(material.schema.safeParse({ ...stone, [key]: value }).success).toBe(false)
    const file = material.schema.parse({ ...stone, [key]: 0.75 })
    const inputs = {}
    bindLobes(file, [], inputs)
    expect(inputs).toHaveProperty('materialLobes')
    for (const look of [plainLook().start, vintage, { ...vintage, lighting: 'painted' as const }, modern]) {
      const { omitted } = passNotes3D(look, { ...look.passes.high, materialLobes: true })
      if (look.lighting === 'physical') expect(omitted[key]).toBeUndefined()
      else expect(omitted[key]).toEqual({ node: key, reason: 'Requires physical lighting.' })
    }
  }
})
