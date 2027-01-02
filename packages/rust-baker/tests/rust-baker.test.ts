import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { lightHash, typescriptBaker } from '@automataframework/world-builder'
import { createRustBaker, resolveRustBakerBinary, rustBaker } from '../src/index.ts'
import { room, production } from './room.ts'

test('alternate bake hashes track tracing options and materials independently of worker count', () => {
  const input = room()
  const original = lightHash(input, production)
  expect(lightHash(input, production, typescriptBaker)).toEqual(original)
  expect(lightHash(input, production, { ...typescriptBaker, version: '2' })).toEqual(original)
  const hash = lightHash(input, production, rustBaker)
  expect(hash).not.toEqual(original)
  expect(lightHash(input, production, { ...rustBaker, version: '2' })).not.toEqual(hash)
  expect(lightHash(input, production, createRustBaker({ threads: 4 }))).toEqual(hash)
  expect(lightHash(input, production, createRustBaker({ bounces: 4 }))).not.toEqual(hash)
  expect(lightHash(input, production, createRustBaker({ albedoBounce: true }))).not.toEqual(hash)
  expect(lightHash({ ...input, materials: {} }, production, rustBaker)).not.toEqual(hash)
})

test('binary resolution leaves the default builder independent of Cargo', async () => {
  const binary = join(import.meta.dirname, 'missing-binary')
  expect(resolveRustBakerBinary(binary)).toBe(binary)
  expect(resolveRustBakerBinary()).toEndWith(
    process.platform === 'win32' ? 'automata-light-baker.exe' : 'automata-light-baker',
  )
  const baker = createRustBaker({ binary })
  await expect(
    baker.bake({ scene: 'scene.json', geometry: 'geometry.bin', out: '.', seed: 7, threads: 1 }),
  ).rejects.toThrow()
})
