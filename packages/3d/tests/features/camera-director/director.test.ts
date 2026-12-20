import { expect, test } from 'bun:test'
import {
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
    { id: 'wide', components: { camera3D: { widen: 5, priority: 99 } } },
  )
  const cameras = createCameras3D(resolveScene3D(scene))
  updateCameras3D(cameras, input, query('room', 'hall'), 1)
  expect(cameras.active).toBe('hall')
  for (let tick = 2; tick <= 37; tick++) updateCameras3D(cameras, input, query('hall', 'arch', 'wide'), tick)
  expect(cameras.active).toBe('arch')
  expect(camerasShot3D(cameras).fieldOfView).toBe(83)
  updateCameras3D(cameras, input, query(), 38)
  expect(cameras.active).toBe('yard')
  updateCameras3D(cameras, input, query('hall'), 39)
  updateCameras3D(cameras, input, null, 40)
  expect(cameras.active).toBe('yard')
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
