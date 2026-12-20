import { expect, test } from 'bun:test'
import { createContext, provide, release, recordPlay, length3D, subtract3D } from '@automataframework/core'
import { loadPhysics3D, worldQuery3D } from '../../../../physics/src/index.ts'
import { orbitRoom } from '../../fixtures/orbit-room/game.ts'
import {
  cameras3D,
  createOrbitCamera3D,
  orbitShot3D,
  updateOrbitCamera3D,
  createPhotoCamera3D,
  flyPhotoCamera3D,
  photoShot3D,
  setPhotoSettings3D,
} from '../../../src/scene.ts'

const anchor = { x: 0, y: 2, z: 0 }
const shot = { position3D: { ...anchor, z: 2 }, target3D: anchor, fieldOfView: 65, near: 0.2, far: 250 }
const still = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, rise: 0 }
const forward = { ...still, move: { x: 0, y: -1 } }

test('CAM-82 flight starts at the game shot and moves along flat forward and up', () => {
  const pitched = { ...shot, position3D: { ...shot.position3D, y: 3 } }
  const camera = createPhotoCamera3D(pitched)
  expect(photoShot3D(camera)).toEqual(pitched)
  flyPhotoCamera3D(camera, forward, 1, anchor, null)
  expect(photoShot3D(camera).position3D).toEqual({ x: 0, y: 3, z: -1 })
  flyPhotoCamera3D(camera, { ...still, rise: 1 }, 1, anchor, null)
  expect(photoShot3D(camera).position3D.y).toBe(6)
  expect(pitched.position3D.y).toBe(3)
})
test('CAM-82 and CAM-83 flight uses the configured speed and radius', () => {
  const camera = createPhotoCamera3D(shot)
  const settings = cameras3D({ photo: { radius: 10, speed: 5 } })
  flyPhotoCamera3D(camera, forward, 1, anchor, null, settings)
  expect(photoShot3D(camera).position3D.z).toBe(-3)
  flyPhotoCamera3D(camera, forward, 2, anchor, null, settings)
  expect(photoShot3D(camera).position3D.z).toBe(-10)
})
test('CAM-82 look uses both configured stick speeds', () => {
  const camera = createPhotoCamera3D(shot)
  flyPhotoCamera3D(
    camera,
    { ...still, look: { x: 1, y: -1 } },
    1,
    anchor,
    null,
    cameras3D({ look: { stickSpeed: { x: 90, y: 30 } } }),
  )
  const { target3D, position3D } = photoShot3D(camera)
  expect(target3D.x - position3D.x).toBeCloseTo(Math.sqrt(3), 10)
  expect(target3D.y - position3D.y).toBeCloseTo(1, 10)
  expect(target3D.z).toBeCloseTo(position3D.z, 10)
})
test('CAM-83 a thousand pushes slide around the six metre boundary', () => {
  const camera = createPhotoCamera3D(shot)
  flyPhotoCamera3D(camera, forward, 3, anchor, null)
  expect(photoShot3D(camera).position3D.z).toBe(-6)
  for (let index = 0; index < 1000; index++) {
    const before = photoShot3D(camera).position3D
    flyPhotoCamera3D(
      camera,
      { move: { x: 1, y: -0.5 }, rise: index % 20 < 10 ? 1 : -1, look: { x: 1, y: 0 } },
      0.1,
      anchor,
      null,
    )
    expect(Math.abs(camera.yaw)).toBeLessThanOrEqual(180)
    const after = photoShot3D(camera).position3D
    expect(length3D(subtract3D(after, anchor))).toBeLessThanOrEqual(6 + 1e-12)
    if (!index) {
      expect(after.x).toBeGreaterThan(0)
      expect(length3D(subtract3D(after, anchor))).toBeCloseTo(6, 10)
    }
    expect(length3D(subtract3D(after, before))).toBeGreaterThan(0)
  }
})
test('CAM-84 a thousand pushes cannot pass the orbit room south wall even when it can fade', async () => {
  const game = orbitRoom(await loadPhysics3D())
  const context = createContext()
  try {
    provide(context, () => {
      recordPlay(game, { players: 1, seed: 17 })
      const query = worldQuery3D()
      const start = { ...anchor, z: 4 }
      const target = { ...anchor, z: 5 }
      const camera = createPhotoCamera3D({ position3D: start, target3D: target })
      const radius = cameras3D().shoulder.armRadius
      const hit = query.sweep(start, { ...anchor, z: 11 }, radius)!
      expect(hit.body).toBe('south')
      const settings = cameras3D({ orbit: { pitch: 0 } })
      const orbit = createOrbitCamera3D(settings)
      const zero = { x: 0, y: 0 }
      updateOrbitCamera3D(
        orbit,
        {
          look: { stick: zero, drag: zero, mouse: zero },
          recenter: false,
          fadeable: [hit.body],
          target: {
            body: 'player',
            position3D: { ...start, y: start.y - settings.shoulder.headHeight },
            velocity3D: { ...zero, z: 0 },
            facing3D: { ...zero, z: -1 },
            grounded: true,
            landed: 0,
          },
        },
        query,
        1,
        settings,
      )
      expect(orbitShot3D(orbit, settings).position3D.z).toBeGreaterThan(8.5)
      for (let index = 0; index < 1000; index++) {
        flyPhotoCamera3D(
          camera,
          { ...forward, move: { x: index === 0 ? 0 : index % 2 ? 0.1 : -0.1, y: -1 } },
          3,
          target,
          query,
        )
        const position = photoShot3D(camera).position3D
        if (!index) expect(position.z).toBeCloseTo(start.z + hit.distance - radius, 5)
        expect(position.z).toBeLessThanOrEqual(7.5 - radius + 1e-5)
      }
    })
  } finally {
    release(context)
  }
})
test('CAM-85 roll rotates up around forward and invalid filters leave settings intact', () => {
  const camera = createPhotoCamera3D(shot)
  expect(
    setPhotoSettings3D(camera, {
      roll: 120,
      fieldOfView: 110,
      focusDistance: 60,
      focusStrength: 2,
      exposure: 3,
      filter: 'warm',
    }),
  ).toEqual({ roll: 90, fieldOfView: 100, focusDistance: 50, focusStrength: 1, exposure: 2, filter: 'warm' })
  const rolled = photoShot3D(camera)
  expect(rolled.fieldOfView).toBe(100)
  expect(length3D(subtract3D(rolled.up3D!, { x: 1, y: 0, z: 0 }))).toBeLessThan(1e-9)
  const low = setPhotoSettings3D(camera, {
    roll: -100,
    fieldOfView: 10,
    focusDistance: 0,
    focusStrength: -1,
    exposure: -3,
  })
  expect(low).toEqual({
    roll: -90,
    fieldOfView: 20,
    focusDistance: 0.5,
    focusStrength: 0,
    exposure: -2,
    filter: 'warm',
  })
  expect(() => setPhotoSettings3D(camera, { filter: 'constructor', roll: 0 })).toThrow(
    'Choose a filter from the photo filter list.',
  )
  expect(camera.settings).toEqual(low)
})
