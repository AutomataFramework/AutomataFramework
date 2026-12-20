import { expect, test } from 'bun:test'
import {
  cameras3D,
  camerasShot3D,
  createCameras3D,
  createCutsceneCamera3D,
  cutsceneRunning3D,
  cutsceneShot3D,
  cutsceneView3D,
  endCutscene3D,
  resolveScene3D,
  settleCameras3D,
  yaw3D,
} from '../../../src/scene.ts'
import { threeCameras } from '../../fixtures/three-cameras/scene.ts'

const resolved = resolveScene3D(threeCameras)
const target = {
  body: 'player',
  position3D: { x: 2, y: 0, z: 0 },
  velocity3D: { x: 4, y: 1, z: 2 },
  facing3D: { x: 1, y: 0, z: 0 },
  grounded: true,
  landed: 3,
}
const scene = { resolved, target, tick: 100, query: null }
const shot = { position3D: { x: 0, y: 0, z: 0 }, target3D: { x: 0, y: 0, z: -5 }, fieldOfView: 40 }

test('CUT-8 settling forgets earlier cameras, motion and game time but keeps the forced camera', () => {
  const first = createCameras3D(resolved)
  const second = createCameras3D(resolved)
  second.forced = 'hall'
  settleCameras3D(second, scene)
  expect(second.active).toBe('hall')
  second.forced = null
  settleCameras3D(first, scene)
  const resting = { ...target, velocity3D: { x: 0, y: 0, z: 0 }, landed: 0 }
  settleCameras3D(second, { ...scene, target: resting, tick: 9000 })
  expect(first).toEqual(second)
  expect(first.byId.yard!.state.yaw).toBe(yaw3D(target.facing3D))
  settleCameras3D(first, scene)
  expect(first).toEqual(second)
  const settings = cameras3D({ shoulder: { recenterSeconds: 2 } })
  settleCameras3D(first, { ...scene, settings })
  settleCameras3D(second, { ...scene, settings, tick: 9000 })
  expect(first).toEqual(second)
  expect(first.byId.yard!.state).toMatchObject({ center: { elapsed: 60 } })
})

test('CUT-9 the held view returns to play over 48 smooth steps', () => {
  const cameras = createCameras3D(resolved)
  settleCameras3D(cameras, scene)
  const cutscene = createCutsceneCamera3D()
  const play = { position3D: { x: 10, y: 0, z: 0 }, target3D: { x: 11, y: 0, z: 0 }, fieldOfView: 80 }
  expect(cutsceneShot3D(cutscene, play)).toBe(play)
  expect(cutsceneView3D(cutscene, cameras)).toMatchObject({ position3D: camerasShot3D(cameras).position3D })
  cutscene.holder = 0
  cutscene.shot = shot
  expect(cutsceneShot3D(cutscene, play)).toEqual(shot)
  expect(cutsceneView3D(cutscene, cameras)).toEqual(shot)
  cutscene.letGo = { ticks: 48, elapsed: 0 }
  for (let tick = 1; tick <= 48; tick++) {
    endCutscene3D(cutscene, cameras, true, scene)
    const { position3D, target3D, fieldOfView } = cutsceneShot3D(cutscene, play)
    const progress = tick / 48
    const share = 3 * progress ** 2 - 2 * progress ** 3
    expect(position3D.x).toBeCloseTo(10 * share, 10)
    expect(fieldOfView!).toBeCloseTo(40 + 40 * share, 10)
    expect(Math.hypot(target3D.x - position3D.x, target3D.y - position3D.y, target3D.z - position3D.z)).toBeCloseTo(
      1,
      9,
    )
  }
  expect(cutscene).toEqual({ holder: 0, shot: null, letGo: null })
})

test('CUT-10 only the holder keeps the camera and its end settles once', () => {
  const cameras = createCameras3D(resolved)
  cameras.forced = 'hall'
  settleCameras3D(cameras, scene)
  const original = structuredClone(cameras)
  const cutscene = createCutsceneCamera3D()
  cutscene.shot = shot
  cutscene.letGo = { ticks: 48, elapsed: 0 }
  expect(cutsceneRunning3D(cutscene, [{}])).toBe(false)
  endCutscene3D(cutscene, cameras, false, scene)
  expect(cutscene).toEqual({ holder: null, shot, letGo: { ticks: 48, elapsed: 1 } })
  cutscene.holder = 'all'
  expect(cutsceneRunning3D(cutscene, [{}])).toBe(true)
  expect(cutsceneRunning3D(cutscene, [{ player: 0 }])).toBe(false)
  cutscene.holder = 0
  expect(cutsceneRunning3D(cutscene, [{ player: 0 }])).toBe(true)
  expect(cutsceneRunning3D(cutscene, [])).toBe(false)
  expect(cutsceneRunning3D(cutscene, [{}])).toBe(false)
  endCutscene3D(cutscene, cameras, true, scene)
  expect(cutscene).toEqual({ holder: 0, shot, letGo: { ticks: 48, elapsed: 2 } })
  expect(cameras).toEqual(original)
  const expected = createCameras3D(resolved)
  settleCameras3D(expected, scene)
  const running = cutsceneRunning3D(cutscene, [{ player: 1 }])
  expect(running).toBe(false)
  endCutscene3D(cutscene, cameras, running, scene)
  expect(cutscene).toEqual(createCutsceneCamera3D())
  expect(cameras).toEqual(expected)
  endCutscene3D(cutscene, cameras, false, { ...scene, target: { ...target, position3D: shot.target3D } })
  expect(cameras).toEqual(expected)
})
