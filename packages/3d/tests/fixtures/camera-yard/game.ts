import { hostOf } from '@automataframework/core'
import { fixtureRenderer } from '../../lib/renderer.ts'
import {
  type Manifest,
  type Playable,
  defineGame,
  motionLevel,
  isDown,
  stick,
  wasPressed,
} from '@automataframework/core'
import {
  addBody3D,
  addFloatingCapsule3D,
  bodyPosition3D,
  bodyVelocity3D,
  capsuleFeet,
  moveFloatingCapsule3D,
  physicsModule3D,
  updateFloatingCapsule,
  worldQuery3D,
  type FloatingCapsule3D,
  type PhysicsEngine3D,
} from '../../../../physics/src/index.ts'
import { camera as drawCamera, clear3D, drawBox, drawCapsule } from '../../../src/index.ts'
import {
  cameras3D,
  createShoulderCamera,
  moveDirection,
  readLook,
  shoulderShot,
  stepShoulderCamera,
  type ShoulderCamera,
} from '../../../src/scene.ts'

export const manifest: Manifest = {
  format: 1,
  id: 'camera-yard',
  name: 'Camera yard',
  size: [480, 360],
  languages: ['en'],
  start: 'play',
  content: [],
  assets: [],
}
const settings = cameras3D({
  shoulder: { shoulder: 0.18, headHeight: 1.1, restTier: 'far', tiers: { near: 1.5, middle: 3.5, far: 6 } },
})
function box(
  id: string,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  color: string,
  angle = 0,
) {
  return {
    id,
    position3D: { x, y, z },
    size3D: { x: width, y: height, z: depth },
    color,
    rotation3D: { x: Math.sin(angle / 2), y: 0, z: 0, w: Math.cos(angle / 2) },
  }
}
const yard = [
  box('floor', 0, -0.5, -8, 20, 1, 26, '#467c80'),
  box('wall', 0, 2, 4.5, 20, 4, 1, '#ae6546'),
  box('left', -9, 2, -8, 1, 4, 24, '#bd8058'),
  box('right', 9, 2, -8, 1, 4, 24, '#bd8058'),
  box('end', 0, 2, -20, 20, 4, 1, '#ae6546'),
  box('ramp', 0, 0.2, -10, 5, 1, 7, '#f7bc57', 0.2),
  box('deck', 0, 0.9, -16, 5, 1, 5, '#dd8946'),
]
export type YardState = { camera: ShoulderCamera; capsule: FloatingCapsule3D }
export function cameraYard(engine: PhysicsEngine3D, observe?: (fieldOfView: number) => void): Playable<YardState> {
  const definition = defineGame<[], YardState>({
    modules: [physicsModule3D(engine)],
    start(_options, simulation) {
      for (const { id, position3D, size3D, rotation3D } of yard)
        addBody3D(
          simulation,
          id,
          { type: 'static', shapes: [{ shape: 'box', size3D, ground: id }] },
          position3D,
          rotation3D,
        )
      return {
        camera: createShoulderCamera(settings),
        capsule: addFloatingCapsule3D(simulation, 'player', { x: 0, y: 1.1, z: 2 }),
      }
    },
    update(game, simulation) {
      const { tick } = simulation.state
      const { camera, capsule } = game
      const [x, y] = stick(simulation, 'move')
      updateFloatingCapsule(simulation, capsule)
      moveFloatingCapsule3D(
        simulation,
        capsule,
        {
          direction3D: moveDirection({ x, y }, camera.yaw),
          jumpHeld: false,
          jumpPressed: false,
          sprint: isDown(simulation, 'sprint'),
        },
        tick,
      )
      const target = {
        body: capsule.id,
        position3D: capsuleFeet(simulation, capsule),
        velocity3D: bodyVelocity3D(simulation, capsule.id),
        facing3D: capsule.facing3D,
        grounded: capsule.grounded,
        landed: capsule.landed?.speed ?? 0,
      }
      game.camera = stepShoulderCamera(
        simulation,
        camera,
        { look: readLook(simulation), recenter: wasPressed(simulation, 'recenter'), target },
        worldQuery3D(simulation),
        tick,
        settings,
      )
    },
  })
  return {
    ...definition,
    draw(frame) {
      const own = hostOf(frame)
      const {
        game: { camera },
      } = frame
      clear3D(fixtureRenderer(own), '#25344c')
      const shot = shoulderShot(camera, settings, motionLevel(own))
      observe?.(shot.fieldOfView!)
      drawCamera(fixtureRenderer(own), shot)
      for (const { position3D, size3D, rotation3D, color } of yard)
        drawBox(fixtureRenderer(own), { position3D, scale3D: size3D, rotation3D, color })
      drawCapsule(fixtureRenderer(own), {
        position3D: bodyPosition3D(own, 'player'),
        scale3D: { x: 0.6, y: 0.6, z: 0.6 },
        color: '#fff5d4',
        owner: 7,
      })
    },
  }
}
