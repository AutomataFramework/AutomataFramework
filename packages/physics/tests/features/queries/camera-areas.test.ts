import { expect, test } from 'bun:test'
import { createContext, provide, release } from '@automataframework/core'
import { createCameras3D, updateCameras3D, resolveScene3D } from '@automataframework/3d/scene'
import {
  addBody3D,
  loadPhysics3D,
  startPhysics3D,
  worldQuery3D,
  addFloatingCapsule3D,
  capsuleFeet3D,
  placeBody3D,
} from '../../../src/index.ts'

test('CAM-123 the capsule enters the hall on the same tick as the camera change', async () => {
  const engine = await loadPhysics3D()
  const own = createContext()
  try {
    provide(own, () => {
      startPhysics3D(engine)
      const region = { shape: 'box', size3D: { x: 2, y: 4, z: 4 } } as const
      const cameras = createCameras3D(
        resolveScene3D({
          format: 1,
          kind: 'scene3D',
          id: 'walk',
          objects: [
            { id: 'yard', components: { camera3D: { mode: 'shoulder', default: true } } },
            { id: 'hall', region, components: { camera3D: { mode: 'orbit' } } },
          ],
        }),
      )
      addBody3D('hall', { type: 'fixed', shapes: [{ ...region, sensor: true }] }, { x: 0, y: 0, z: 0 })
      const capsule = addFloatingCapsule3D('player', { x: -2, y: 1.1, z: 0 })
      const zero = { x: 0, y: 0 }
      const query = worldQuery3D()
      for (let tick = 0; tick < 5; tick++) {
        placeBody3D('player', { x: -1.15 + tick * 0.1, y: 1.1, z: 0 })
        const target = {
          body: 'player',
          position3D: capsuleFeet3D(capsule),
          facing3D: capsule.facing3D,
          velocity3D: { x: 6, y: 0, z: 0 },
          grounded: true,
          landed: 0,
        }
        updateCameras3D(
          cameras,
          { target, move: zero, look: { stick: zero, mouse: zero, drag: zero }, recenter: false },
          query,
          tick,
        )
        expect(cameras.active).toBe(tick < 2 ? 'yard' : 'hall')
      }
    })
  } finally {
    release(own)
  }
})
