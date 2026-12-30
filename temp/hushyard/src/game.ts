import { type GameDefinition, type Renderer, defineGame, motionLevel } from '@automataframework/core'
import { camera as drawCamera, clear3D, module3D } from '@automataframework/3d'
import { modernLook } from '@automataframework/3d/modern'
import { createOrbitCamera, orbitShot, spawnFigure, stepFigures } from '@automataframework/3d/scene'
import { vintageLook } from '@automataframework/3d/vintage'
import {
  type PhysicsEngine3D,
  addFloatingCapsule3D,
  addSceneBodies3D,
  physicsModule3D,
} from '@automataframework/physics'
import { readBuiltWorld, readNavigation } from '@automataframework/worlds'
import { drawCast, hero } from './draw/cast.ts'
import { lamps, lightLamps } from './draw/lamps.ts'
import { drawScenery } from './draw/scenery.ts'
import { catchPlayer, listen, moveListeners, newListeners } from './listeners.ts'
import { styleButton } from './look.ts'
import { forgetNoises } from './noise.ts'
import { flyPebbles, toss } from './pebbles.ts'
import { cameraSettings, followPlayer, moveFigure, movePlayer } from './player.ts'
import { finish, guide, shutGate, takeSongs } from './songs.ts'
import { type PlayView, type Yard, at, songPlaces, start3D } from './things.ts'
import { sing } from './voices.ts'

/** Reads one file that `automata environment build yard` wrote. */
export type ReadBuilt = (file: string) => Promise<unknown>

function show(simulation: PlayView, renderer: Renderer) {
  clear3D(renderer, '#0a1022')
  drawCamera(renderer, orbitShot(simulation.game.camera, cameraSettings, motionLevel(renderer)))
}

/**
 * Gather five singing lights and carry them out of the gate.
 * The statues are blind, so the only thing they follow is noise.
 */
export async function hushyard(engine: PhysicsEngine3D, read: ReadBuilt): Promise<GameDefinition<Yard>> {
  const built = readBuiltWorld(await read('world.json'), await read('colliders.json'))
  const routes = readNavigation(await read('navigation-mesh.json'), [])
  return defineGame<[], Yard>({
    traits: [],
    kinds: [],
    versions: [],
    modules: [
      physicsModule3D(engine),
      module3D({
        scene: 'yard',
        looks: [vintageLook({ pointLights: lamps }), modernLook({ points: lamps })],
      }),
      styleButton,
    ],
    start(_, simulation) {
      addSceneBodies3D(simulation, built.scene)
      shutGate(simulation as never)
      spawnFigure(simulation.entities, hero, { position3D: start3D })
      stepFigures(simulation.entities)
      const player = addFloatingCapsule3D(simulation, 'player', { ...start3D, y: 1.1 }, { heightTolerance: 0.02 })
      player.facing3D = at(-1, 0, 0)
      return {
        player,
        feet3D: { ...start3D },
        speed: 0,
        stride: 0,
        camera: { ...createOrbitCamera(cameraSettings), yaw: -90 },
        songs: songPlaces.map(({ id, position3D }) => ({
          id,
          position3D: { ...position3D },
          taken: false,
        })),
        carried: 0,
        pebbles: 3,
        thrown: [],
        tossed: 0,
        landing3D: null,
        noises: [],
        listeners: newListeners(),
        openedAt: -1,
        caughtAt: -1,
        alarms: 0,
        seconds: 0,
      }
    },
    systems: {
      onTick: [
        forgetNoises,
        movePlayer,
        toss,
        flyPebbles,
        takeSongs,
        listen(routes),
        moveListeners(routes),
        catchPlayer,
        moveFigure,
        followPlayer,
        sing,
        guide,
        finish,
      ],
      onPrepare: [lightLamps, show, drawScenery, drawCast],
    },
  })
}
