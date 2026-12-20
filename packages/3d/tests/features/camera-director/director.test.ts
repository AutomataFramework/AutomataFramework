import { expect, test } from 'bun:test'
import {
  blendShot3D,
  shoulderShot3D,
  createCameras3D,
  updateCameras3D,
  camerasShot3D,
  camerasMoveYaw3D,
  moveDirection3D,
  resolveScene3D,
  railShot3D,
  cameras3D,
} from '../../../src/scene.ts'
import { threeCameras } from '../../fixtures/three-cameras/scene.ts'

const zero = { x: 0, y: 0 }
const target = {
  body: 'player',
  position3D: { x: 2, y: 0, z: 0 },
  velocity3D: { x: 0, y: 0, z: 0 },
  facing3D: { x: 0, y: 0, z: -1 },
  grounded: true,
  landed: 0,
}
const input = { target, look: { stick: zero, mouse: zero, drag: zero }, move: zero, recenter: false }
function query(...ids: string[]) {
  return { areasAt: () => ids, ground: () => null, sight: () => null, sweep: () => null }
}

test('CAM-117 areas rank by priority then id and marked areas only widen the view', () => {
  const scene = structuredClone(threeCameras)
  scene.objects.push(
    { id: 'arch', components: { camera3D: { mode: 'orbit', priority: 1, widen: 3 } } },
    { id: 'lower', components: { camera3D: { mode: 'shoulder', widen: 25 } } },
    { id: 'wide', components: { camera3D: { widen: 5, priority: 99 } } },
  )
  const cameras = createCameras3D(resolveScene3D(scene))
  updateCameras3D(cameras, input, query('room', 'hall'), 1)
  expect(cameras.active).toBe('hall')
  for (let tick = 2; tick <= 37; tick++) updateCameras3D(cameras, input, query('hall', 'arch', 'wide'), tick)
  expect(cameras.active).toBe('arch')
  expect(cameras.widen).toBe(5)
  expect(camerasShot3D(cameras).fieldOfView).toBe(80)
  updateCameras3D(cameras, input, query('arch', 'lower', 'wide'), 38)
  expect(cameras.active).toBe('arch')
  expect(cameras.widen).toBe(25)
  expect(camerasShot3D(cameras).fieldOfView).toBe(75 + cameras.settings.shoulder.widenMost)
  for (const motion of [1, 2] as const) expect(camerasShot3D(cameras, undefined, motion).fieldOfView).toBe(75)
  updateCameras3D(cameras, input, query(), 39)
  expect(cameras.widen).toBe(0)
  expect(cameras.active).toBe('yard')
  updateCameras3D(cameras, input, query('hall', 'wide'), 40)
  updateCameras3D(cameras, input, null, 41)
  expect(cameras.widen).toBe(0)
  expect(cameras.active).toBe('yard')
})
test('CAM-118 the director blends both moving cameras until the exact rail shot on tick 36', () => {
  const cameras = createCameras3D(resolveScene3D(threeCameras))
  const { yard, hall } = cameras.byId
  if (yard?.mode !== 'shoulder' || hall?.mode !== 'rail') throw new Error('Expected shoulder and rail')
  updateCameras3D(cameras, input, null, 0)
  for (let tick = 1; tick <= 36; tick++) {
    const before = yard.state.pivot3D.x
    const position3D = { ...target.position3D, x: 3 + tick / 10 }
    updateCameras3D(cameras, { ...input, target: { ...target, position3D } }, query('hall'), tick)
    const rail = railShot3D(hall.state)
    if (tick === 36) expect(camerasShot3D(cameras)).toEqual(rail)
    else {
      expect(yard.state.pivot3D.x).toBeGreaterThan(before)
      expect(camerasShot3D(cameras)).toEqual(blendShot3D(shoulderShot3D(yard.state), rail, tick, 36))
    }
  }
})
test('CAM-120 orbit inherits shoulder yaw and clamps pitch', () => {
  const cameras = createCameras3D(resolveScene3D(threeCameras))
  Object.assign(cameras.byId.yard!.state, { yaw: 42, pitch: 25 })
  updateCameras3D(cameras, input, query('room'), 1)
  expect(cameras.byId.room!.state).toMatchObject({ yaw: 42, pitch: -5 })
})
test('CAM-119 and CAM-121 the rail cuts immediately but held up keeps its world direction until rest', () => {
  const cameras = createCameras3D(resolveScene3D(threeCameras), cameras3D({ blend: { cutDistance: 0.1 } }))
  const move = { x: 0, y: -1 }
  updateCameras3D(cameras, { ...input, move }, null, 0)
  const before = moveDirection3D(move, camerasMoveYaw3D(cameras))
  const hall = cameras.byId.hall!
  if (hall.mode !== 'rail') throw new Error('Expected rail')
  for (let tick = 1; tick <= 10; tick++) {
    updateCameras3D(cameras, { ...input, move }, query('hall'), tick)
    expect(camerasShot3D(cameras)).toEqual(railShot3D(hall.state))
    expect(moveDirection3D(move, camerasMoveYaw3D(cameras))).toEqual(before)
  }
  expect(hall.state.yaw).not.toBe(camerasMoveYaw3D(cameras))
  updateCameras3D(cameras, { ...input, move: { x: 0.1, y: 0 } }, query('hall'), 11)
  expect(camerasMoveYaw3D(cameras)).toBe(hall.state.yaw)
})

test('CUT-7 forcing overrides areas until released and refuses unknown cameras', () => {
  const cameras = createCameras3D(resolveScene3D(threeCameras))
  expect(cameras.forced).toBeNull()
  cameras.forced = 'room'
  updateCameras3D(cameras, input, query('hall'), 1)
  expect(cameras.active).toBe('room')
  cameras.forced = null
  updateCameras3D(cameras, input, query('hall'), 2)
  expect(cameras.active).toBe('hall')
  cameras.forced = 'constructor'
  expect(() => updateCameras3D(cameras, input, null, 3)).toThrow('Camera "constructor" does not exist.')
})

test('CUT-8 shoulder and orbit recentering count updates independently of the game tick', () => {
  const resolved = resolveScene3D(threeCameras)
  function recenter(tick: number) {
    const cameras = createCameras3D(resolved)
    updateCameras3D(cameras, { ...input, recenter: true }, query('room'), tick)
    return cameras
  }
  expect(recenter(100)).toEqual(recenter(9000))
})
