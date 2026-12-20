import { type Game, type Manifest, motionLevel, stick, wasPressed } from '@automataframework/core'
import {
  addBody3D,
  addFloatingCapsule3D,
  bodyPosition3D,
  bodyVelocity3D,
  capsuleFeet3D,
  moveFloatingCapsule3D,
  startPhysics3D,
  updateFloatingCapsule3D,
  worldQuery3D,
  type FloatingCapsule3D,
  type PhysicsEngine3D,
} from '../../../../physics/src/index.ts'
import { camera3D, clear3D, drawBox3D, drawCapsule3D } from '../../../src/index.ts'
import {
  cameras3D,
  camerasMoveYaw3D,
  resolveScene3D,
  createCameras3D,
  moveDirection3D,
  readLook3D,
  camerasShot3D,
  updateCameras3D,
  type Cameras3D,
} from '../../../src/scene.ts'

import { threeCameras } from './scene.ts'
const scene = resolveScene3D(threeCameras)
export const manifest: Manifest = {
  format: 1,
  id: 'three-cameras',
  name: 'Three cameras',
  size: [480, 360],
  languages: ['en'],
  start: 'play',
  content: [],
  assets: [],
}
const settings = cameras3D({ shoulder: { headHeight: 1.1 } })
function box(id: string, x: number, y: number, z: number, width: number, height: number, depth: number, color: string) {
  return {
    id,
    position3D: { x, y, z },
    size3D: { x: width, y: height, z: depth },
    color,
  }
}
const room = [
  box('yard-floor', -6, -0.5, 0, 10, 1, 12, '#477f75'),
  box('hall-floor', 6, -0.5, 0, 14, 1, 8, '#456084'),
  box('room-floor', 18, -0.5, 0, 10, 1, 12, '#996251'),
  box('wall', 6, 2, -4, 14, 4, 0.4, '#243853'),
  box('end', 23, 2, 0, 0.4, 4, 12, '#a66854'),
  box('garden', -8, 1, -4, 5, 2, 2, '#275557'),
  ...Array.from({ length: 8 }, (_, index) => box('pillar-' + index, index * 2 - 1, 2, -3.6, 0.35, 4, 0.35, '#eca859')),
]
export function cameraWalk(engine: PhysicsEngine3D): Game<{ camera: Cameras3D; capsule: FloatingCapsule3D }> {
  return {
    init() {
      startPhysics3D(engine)
      for (const { id, position3D, size3D } of room)
        addBody3D(id, { type: 'fixed', shapes: [{ shape: 'box', size3D, ground: id }] }, position3D)
      for (const { id, region, position3D } of threeCameras.objects) {
        if (region?.shape === 'box')
          addBody3D(id, { type: 'fixed', shapes: [{ shape: 'box', size3D: region.size3D, sensor: true }] }, position3D!)
      }
      return {
        camera: createCameras3D(scene, settings),
        capsule: addFloatingCapsule3D('player', { x: -5, y: 1.1, z: 0 }),
      }
    },
    update(state) {
      const { camera, capsule } = state.game
      const [x, y] = stick('move')
      updateFloatingCapsule3D(capsule)
      moveFloatingCapsule3D(
        capsule,
        {
          direction3D: moveDirection3D({ x, y }, camerasMoveYaw3D(camera)),
          jumpHeld: false,
          jumpPressed: false,
          sprint: false,
        },
        state.tick,
      )
      const target = {
        body: capsule.id,
        position3D: capsuleFeet3D(capsule),
        velocity3D: bodyVelocity3D(capsule.id),
        facing3D: capsule.facing3D,
        grounded: capsule.grounded,
        landed: capsule.landed?.speed ?? 0,
      }
      updateCameras3D(
        camera,
        { move: { x, y }, look: readLook3D(), recenter: wasPressed('recenter'), target },
        worldQuery3D(),
        state.tick,
        settings,
      )
      return state
    },
    draw({ game: { camera } }) {
      clear3D('#25344c')
      camera3D(camerasShot3D(camera, settings, motionLevel()))
      for (const { position3D, size3D, color } of room) drawBox3D({ position3D, scale3D: size3D, color })
      drawCapsule3D({
        position3D: bodyPosition3D('player'),
        scale3D: { x: 0.6, y: 0.6, z: 0.6 },
        color: '#fff5d4',
        owner: 7,
      })
    },
  }
}
