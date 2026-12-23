import { fixtureRenderer } from '../../lib/renderer.ts'
import { test, expect } from 'bun:test'
import { createContext, provide } from '@automataframework/core'
import { drawModel3D } from '../../../src/index.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { projection3D } from '../../../src/scene.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { bendy } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'

test('FIG-7 drawModel3D draws the bind pose even with a translated skin node and clips', async () => {
  const backend = referenceBackend3D()
  backend.resize(320, 180)
  const own = createContext()
  const frame = provide(own, () => drawing3D(fixtureRenderer(), backend))
  const { source, binary } = bendy()
  const meshes = [{ primitives: [{ attributes: source.meshes[0]!.primitives[0]!.attributes }] }]
  const bytes = glb({
    source: { ...source, meshes, nodes: [{ mesh: 0, skin: 0, translation: [10, 0, 0] }, ...source.nodes.slice(1)] },
    binary,
  })
  await frame.load({
    manifest: { ...manifest, assets: [{ id: 'hero', kind: 'model3D', path: 'hero.glb' }] },
    read: async () => new Blob([new Uint8Array(bytes)]),
  })
  frame.begin()
  provide(own, () => drawModel3D(fixtureRenderer(), 'hero', { position3D: { x: 0, y: 0, z: 0 }, owner: 7 }))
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
  expect(owner[90 * 320 + 160]).toBe(7)
  expect(owner[90 * 320 + 220]).toBe(0)
})
