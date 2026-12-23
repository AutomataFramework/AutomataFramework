import { fixtureRenderer } from '../../lib/renderer.ts'
import { test, expect } from 'bun:test'
import { createContext, provide } from '@automataframework/core'
import { camera3D, drawScene3D } from '../../../src/index.ts'
import { projection3D, resolveScene3D } from '../../../src/scene.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { fadePass3D } from '../../../src/stage/pass.ts'
import { referenceBackend3D } from '../../lib/reference-backend.ts'
import { piece } from '../../fixtures/orbit-room/piece.ts'
import { room } from './scene.ts'

test('scene weights follow paths and the pass sorts by distance then owner', async () => {
  const backend = referenceBackend3D()
  backend.resize(32, 24)
  const own = createContext()
  const frame = provide(own, () => drawing3D(fixtureRenderer(), backend))
  await frame.load({ manifest: room, read: async () => new Blob([new Uint8Array(piece())]) })
  frame.begin()
  provide(own, () => {
    camera3D(fixtureRenderer(), { position3D: { x: 0, y: 0, z: 5 }, target3D: { x: 0, y: 0, z: 0 } })
    const objects = ['near', 'left', 'right', 'hidden'].map((id, index) => ({
      id,
      model: 'piece',
      position3D: { x: index === 1 ? -1 : 1, y: 0, z: index === 0 ? 2 : 0 },
    }))
    drawScene3D(fixtureRenderer(), resolveScene3D({ format: 1, kind: 'scene3D', id: 'walls', objects }), {
      fade: { hidden: 0, near: 0.7, right: 0.4, left: 0.2 },
    })
  })
  const groups = frame.render(
    projection3D(frame.drawing.shot, room.size, { left: 0, top: 0, right: 320, bottom: 240 }),
    () => {},
  )
  const order: number[][] = []
  backend.drawFaded = (objects) => {
    for (const object of objects) order.push([object.draws[0]!.uniforms[35]!, object.weight])
  }
  fadePass3D(backend, groups.toReversed())
  expect(order).toEqual([
    [2, 0.2],
    [3, 0.4],
    [1, 0.7],
  ])
})
