import { fixtureRenderer } from '../../lib/renderer.ts'
import { test, expect } from 'bun:test'
import { createContext, provide } from '@automataframework/core'
import { drawScene3D } from '../../../src/index.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { resolveScene3D, projection3D } from '../../../src/scene.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { statue } from '../splat-surface/statue.ts'

test('one model draws both scene surfaces with owners in resolved order', async () => {
  const backend = referenceBackend3D()
  backend.resize(320, 180)
  const own = createContext()
  const frame = provide(own, () => drawing3D(fixtureRenderer(), backend))
  await frame.load({
    manifest: { ...manifest, assets: [{ id: 'dual', kind: 'model3D', path: 'dual.glb' }] },
    read: async () => new Blob([new Uint8Array(statue())]),
  })
  const scene = resolveScene3D({
    format: 1,
    id: 'yard',
    kind: 'scene3D',
    objects: [
      { id: 'group' },
      { id: 'statue', model: 'dual', surface: 'splat', position3D: { x: -1.5, y: 0, z: 0 } },
      { id: 'crate', model: 'dual', surface: 'mesh', position3D: { x: 1.5, y: 0, z: 0 } },
    ],
  })
  frame.begin()
  provide(own, () => drawScene3D(fixtureRenderer(), scene))
  frame.render(
    projection3D({ position3D: { x: 0, y: 0, z: 5 }, target3D: { x: 0, y: 0, z: 0 } }, manifest.size, {
      left: 0,
      top: 0,
      right: 320,
      bottom: 180,
    }),
    () => {},
  )
  const { owner } = await backend.readTargets()
  expect(owner[90 * 320 + 102]).toBe(2)
  expect(owner[90 * 320 + 218]).toBe(3)
  // Only the statue extends above the crate.
  expect(owner[30 * 320 + 102]).toBe(2)
  expect(owner[30 * 320 + 218]).toBe(0)
})
