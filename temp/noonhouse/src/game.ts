import { type GameDefinition, defineGame, hint } from '@automataframework/core'
import { type BuiltMesh, type LightField, module3D } from '@automataframework/3d'
import { modernLook } from '@automataframework/3d/modern'
import { createFirstPersonCamera } from '@automataframework/3d/scene'
import {
  type PhysicsEngine3D,
  addFloatingCapsule3D,
  addSceneBodies3D,
  physicsModule3D,
} from '@automataframework/physics'
import { readBuiltWorld } from '@automataframework/worlds'
import { finishes } from './build/finishes.ts'
import { lamps, lightLamps } from './draw/lamps.ts'
import { show } from './draw/scene.ts'
import { shine, warm } from './rules/beam.ts'
import { putBody, reachOut, settleStones, takeAim, turnThing, useHands } from './rules/hands.ts'
import { beamHeight, doors, flowers, plates, rail, start, things } from './rules/plan.ts'
import { cameraSettings, lookAround, movePlayer } from './rules/player.ts'
import { type House, type Play, flatDistance } from './rules/state.ts'
import { openDoors, putCart, putDoor, putGate, rollCart, wakeDial, weighPlates } from './rules/works.ts'

/** Reads one JSON file that `automata environment build house` wrote. */
export type ReadBuilt = (file: string) => Promise<unknown>
/** The parts of the building that only a screen needs. */
export type Interior = { meshes: BuiltMesh[]; lightField?: LightField }

/** Says what the buttons do here, and points at the first thing to try. */
function guide(simulation: Play) {
  const { game } = simulation
  if (game.noonAt >= 0) return
  if (game.held) {
    if (game.aim) {
      const { position3D, clear } = game.aim
      hint(simulation, {
        label: clear ? 'putDown' : 'noRoom',
        at: { ...position3D, y: 0.35 },
      })
    }
    return
  }
  const near = game.things.find(({ id }) => id === game.near)
  if (near) {
    const label = {
      mirror: 'takeMirror',
      stone: 'takeStone',
      prism: 'takePrism',
    }[near.kind]
    hint(simulation, {
      label,
      at: { ...near.position3D, y: near.kind === 'stone' ? 0.8 : 1.62 },
    })
    return
  }
  const [door] = game.doors
  if (!door!.woken) {
    const place = doors[0]
    if (flatDistance(game.feet3D, { x: place.x, y: 0, z: place.z }) < 3.2)
      hint(simulation, {
        label: 'doorWants',
        at: { x: place.x, y: beamHeight + 0.75, z: place.z + 0.3 },
      })
  }
  const cart = { x: game.cart.x, y: beamHeight + 0.45, z: rail.z }
  if (!game.doors[1]!.woken && flatDistance(game.feet3D, cart) < 1.7) hint(simulation, { label: 'pushCart', at: cart })
}

/** Bend one ray of sun through three rooms and bring noon back to an old observatory. */
export async function noonhouse(
  engine: PhysicsEngine3D,
  read: ReadBuilt,
  { meshes, lightField }: Interior = { meshes: [] },
): Promise<GameDefinition<House>> {
  const built = readBuiltWorld(await read('world.json'), await read('colliders.json'))
  return defineGame<[], House>({
    traits: [],
    kinds: [],
    versions: [],
    modules: [
      physicsModule3D(engine, () => ({ layers: ['world', 'gate', 'props'] })),
      module3D({
        looks: [
          modernLook({
            scene: { meshes },
            points: lamps,
            materials: finishes(),
            ...(lightField && { lightField }),
          }),
        ],
      }),
    ],
    start(_, simulation) {
      const play = simulation as never as Play
      addSceneBodies3D(simulation, built.scene)
      for (const { id } of doors) putDoor(play, id)
      for (const { id, gate } of plates) putGate(play, id, gate)
      putCart(play, rail.west)
      const stands = things.map(({ id, kind, position3D, turn }) => ({
        id,
        kind,
        position3D: { ...position3D },
        turn,
        shown: turn,
      }))
      for (const thing of stands) putBody(play, thing)
      const player = addFloatingCapsule3D(
        simulation,
        'player',
        { ...start, y: 1.1 },
        { radius: 0.27, heightTolerance: 0.02 },
      )
      player.facing3D = { x: 0, y: 0, z: -1 }
      return {
        player,
        camera: createFirstPersonCamera(cameraSettings),
        feet3D: { ...start },
        stride: 0,
        things: stands,
        held: null,
        near: null,
        aim: null,
        cart: { x: rail.west, speed: 0 },
        rays: [],
        doors: doors.map(({ id }) => ({ id, lit: 0, woken: false, open: 0 })),
        gates: plates.map(({ id }) => ({
          id,
          pressed: false,
          sunk: 0,
          open: 0,
        })),
        flowers: flowers.map(({ id }) => ({ id, lit: 0 })),
        noonAt: -1,
        seconds: 0,
        turns: 0,
      }
    },
    systems: {
      onTick: [
        movePlayer,
        lookAround,
        settleStones,
        reachOut,
        takeAim,
        useHands,
        turnThing,
        rollCart,
        weighPlates,
        shine,
        warm,
        openDoors,
        wakeDial,
        guide,
      ],
      onPrepare: [lightLamps, show],
    },
  })
}
