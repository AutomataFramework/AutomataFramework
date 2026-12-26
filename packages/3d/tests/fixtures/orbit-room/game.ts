import { hostOf } from '@automataframework/core'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { type Manifest, type Playable, defineGame, motionLevel, stick, wasPressed } from '@automataframework/core'
import {
  addBody3D,
  addFloatingCapsule3D,
  bodyPosition3D,
  bodyVelocity3D,
  capsuleFeet3D,
  moveFloatingCapsule3D,
  physicsModule3D,
  updateFloatingCapsule3D,
  worldQuery3D,
  type FloatingCapsule3D,
  type PhysicsEngine3D,
} from '../../../../physics/src/index.ts'
import { camera3D, clear3D, drawBox3D, drawModel3D, drawCapsule3D } from '../../../src/index.ts'
import {
  cameras3D,
  createOrbitCamera3D,
  createShoulderCamera3D,
  moveDirection3D,
  readLook3D,
  orbitShot3D,
  shoulderShot3D,
  updateOrbitCamera3D,
  updateShoulderCamera3D,
  type OrbitCamera3D,
  type ShoulderCamera3D,
} from '../../../src/scene.ts'

export const manifest: Manifest = {
  format: 1,
  id: 'orbit-room',
  name: 'Orbit room',
  size: [480, 360],
  languages: ['en'],
  start: 'play',
  content: [],
  assets: [],
}
const settings = cameras3D({
  shoulder: { headHeight: 1.1, restTier: 'far', tiers: { near: 1.5, middle: 3.5, far: 6 } },
})
function box(id: string, x: number, y: number, z: number, width: number, height: number, depth: number, color: string) {
  return {
    id,
    position3D: { x, y, z },
    size3D: { x: width, y: height, z: depth },
    color,
    tags: id === 'pillar' ? ['keep'] : [],
  }
}
export const room = [
  box('floor', 0, -0.5, 0, 16, 1, 16, '#467c80'),
  box('north', 0, 2, -8, 16, 4, 1, '#ae6546'),
  box('south', 0, 2, 8, 16, 4, 1, '#bd8058'),
  box('west', -8, 2, 0, 1, 4, 16, '#50698e'),
  box('east', 8, 2, 0, 1, 4, 16, '#825677'),
  box('pillar', -3, 2, 0, 1, 4, 1, '#f7bc57'),
]
const obstacles = [
  box('post', 0, 1.5, 1.2, 0.36, 3, 0.3, '#f1b244'),
  box('railing', 0, 1.4, 2, 2, 0.5, 0.3, '#94aabf'),
  box('trunk', 0, 2, 3.2, 0.8, 4, 0.6, '#90523c'),
  box('wall', 0, 2, 2, 4, 4, 0.3, '#bd8058'),
]

export type RoomState = { camera: OrbitCamera3D; shoulder: ShoulderCamera3D | null; capsule: FloatingCapsule3D }
export function orbitRoom(engine: PhysicsEngine3D, mode = '', obstacle = ''): Playable<RoomState> {
  const wall = box('screen', 0, 1.8, 2, 2.8, 3.6, 0.3, '#d0734c')
  const pieces = obstacles.filter(({ id }) => (obstacle === 'all' ? id !== 'wall' : id === obstacle))
  const definition = defineGame<[], RoomState>({
    modules: [physicsModule3D(engine)],
    start(_options, simulation) {
      for (const { id, position3D, size3D } of mode ? [...room, wall] : room)
        addBody3D(simulation, id, { type: 'static', shapes: [{ shape: 'box', size3D, ground: id }] }, position3D)
      for (const { id, position3D, size3D } of pieces) {
        const layer = id === 'wall' ? 'world' : 'props'
        addBody3D(simulation, id, { type: 'static', shapes: [{ shape: 'box', size3D, layer }] }, position3D)
      }
      return {
        shoulder: obstacle ? createShoulderCamera3D(settings) : null,
        camera: createOrbitCamera3D(settings),
        capsule: addFloatingCapsule3D(simulation, 'player', { x: mode ? -2.5 : 0, y: 1.1, z: 0 }),
      }
    },
    update({ camera, capsule }, simulation) {
      const { tick, game } = simulation.state
      const { shoulder } = game
      const [x, y] = stick(simulation, 'move')
      updateFloatingCapsule3D(simulation, capsule)
      moveFloatingCapsule3D(
        simulation,
        capsule,
        { direction3D: moveDirection3D({ x, y }, camera.yaw), jumpHeld: false, jumpPressed: false, sprint: false },
        tick,
      )
      const target = {
        body: capsule.id,
        position3D: capsuleFeet3D(simulation, capsule),
        velocity3D: bodyVelocity3D(simulation, capsule.id),
        facing3D: capsule.facing3D,
        grounded: capsule.grounded,
        landed: capsule.landed?.speed ?? 0,
      }
      const input = {
        fadeable: mode ? [wall.id] : [],
        look: readLook3D(simulation),
        recenter: wasPressed(simulation, 'recenter'),
        target,
      }
      const query = worldQuery3D(simulation)
      updateOrbitCamera3D(simulation, camera, input, query, tick, settings)
      if (shoulder) updateShoulderCamera3D(simulation, shoulder, input, query, tick, settings)
    },
  })
  return {
    ...definition,
    draw(frame) {
      const own = hostOf(frame)
      const {
        game: { camera, shoulder },
      } = frame
      clear3D(fixtureRenderer(own), '#25344c')
      camera3D(
        fixtureRenderer(own),
        shoulder
          ? shoulderShot3D(shoulder, settings, motionLevel(own))
          : orbitShot3D(camera, settings, motionLevel(own)),
      )
      const { fades } = shoulder ?? camera
      pieces.forEach(({ id, position3D, size3D, color }, index) => {
        drawBox3D(fixtureRenderer(own), { position3D, scale3D: size3D, color, owner: 10 + index, fade: fades[id] })
      })
      for (const { position3D, size3D, color } of room)
        drawBox3D(fixtureRenderer(own), { position3D, scale3D: size3D, color })
      if (mode) {
        const placement = { position3D: wall.position3D, owner: 8, fade: fades[wall.id] }
        if (mode === 'splat')
          drawModel3D(fixtureRenderer(own), 'piece', { ...placement, scale3D: { x: 1.18, y: 1.52, z: 1 } })
        else drawBox3D(fixtureRenderer(own), { ...placement, scale3D: wall.size3D, color: wall.color })
      }
      drawCapsule3D(fixtureRenderer(own), {
        position3D: bodyPosition3D(own, 'player'),
        scale3D: { x: 0.6, y: 0.6, z: 0.6 },
        color: '#fff5d4',
        owner: 7,
      })
    },
  }
}
