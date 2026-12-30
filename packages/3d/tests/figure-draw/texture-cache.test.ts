import { expect, test } from 'bun:test'
import { figureTextureCache } from '../../src/index.ts'

test('RST-43 layers share one offset texture upload per drawn tick', () => {
  const cache = figureTextureCache<object>()
  const offsets = new Float32Array(512)
  const body = { offsets, revision: 1 }
  const garment = { offsets, revision: 1 }
  const texture = {}
  cache.set(body, texture)
  expect(cache.changed(body)).toBe(true)
  expect(cache.get(garment)).toBe(texture)
  expect(cache.changed(garment)).toBe(false)

  const nextTick = { offsets, revision: 2 }
  expect(cache.changed(nextTick)).toBe(true)
  expect(cache.changed({ ...nextTick })).toBe(false)

  const otherActor = { offsets: offsets.slice(), revision: 2 }
  expect(cache.get(otherActor)).toBeUndefined()
  expect(cache.changed(otherActor)).toBe(true)
})
