import { fixtureRenderer } from '../../lib/renderer.ts'
import { test, expect } from 'bun:test'
import { provide, createContext } from '@automataframework/core'
import { beautify3D, drawScene3D, light3D } from '../../../src/index.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { projection3D, readEffects3D, resolveScene3D } from '../../../src/scene.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { lighting } from '../../lib/retro-rooms/rooms.ts'
import { manifest } from '../../lib/blockout/game.ts'
import { statue } from '../splat-surface/statue.ts'

test('BFY-28 scene light follows parent transforms and resets with the frame', async () => {
  const own = createContext()
  const backend = referenceBackend3D()
  backend.resize(320, 180)
  const frame = provide(own, () => drawing3D(fixtureRenderer(), backend))
  await frame.load({
    manifest: { ...manifest, assets: [{ id: 'wall', kind: 'model3D', path: 'wall.glb' }] },
    read: async () => new Blob([new Uint8Array(statue())]),
  })
  const scene = resolveScene3D({
    format: 1,
    id: 'rooms',
    kind: 'scene3D',
    objects: [
      { id: 'group', position3D: { x: 3, y: 0, z: 0 } },
      { id: 'wall', model: 'wall', parent: 'group', position3D: { x: -1.5, y: 0, z: 0 } },
      {
        id: 'panel',
        model: 'wall',
        position3D: { x: -1.5, y: 0, z: 0 },
        components: { material3D: { material: 'sign' } },
      },
    ],
  })
  const settings = readEffects3D({
    file: { format: 1, id: 'room', kind: 'effects3D', materials: { sign: { glow: 1 } } },
  })
  const matrix = projection3D({ position3D: { x: 0, y: 0, z: 5 }, target3D: { x: 0, y: 0, z: 0 } }, manifest.size, {
    left: 0,
    top: 0,
    right: 320,
    bottom: 180,
  })
  async function render(enabled: boolean) {
    frame.begin()
    provide(own, () => {
      light3D(fixtureRenderer(), { ambient: 0.2, sunDirection3D: { x: 0, y: 0, z: -1 } })
      if (enabled) beautify3D(fixtureRenderer(), { settings, lighting, tick: 0 })
      drawScene3D(fixtureRenderer(), scene)
    })
    frame.render(matrix, () => {})
    const { owner, colour } = await backend.readTargets()
    return [2, 3].map((id) => colour[owner.indexOf(id) * 4 + 3])
  }
  expect(await render(true)).toEqual([82, 255])
  expect(await render(false)).toEqual([51, 51])
})
