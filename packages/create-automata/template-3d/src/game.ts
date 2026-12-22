import { camera3D, drawBox3D, drawFigure3D } from '@automataframework/3d'
import {
  cameras3D,
  pose3D,
  spawnFigure3D,
  stepFigures3D,
  placeFigure3D,
  strideLayer3D,
  createShoulderCamera3D,
  updateShoulderCamera3D,
  shoulderShot3D,
  readLook3D,
} from '@automataframework/3d/scene'
import {
  angleOf,
  length2D,
  sine,
  cosine,
  motionLevel,
  wasPressed,
  ticksPerSecond,
  type Game,
  type State,
  content,
  hint,
  position2D,
  set,
} from '@automataframework/core'
import { automataBase3D } from '@automataframework/base-3d'
import { roomQuery } from './room.ts'
import { move, reach } from './rules.ts'
import { type Level, type Progress, goal, player } from './things.ts'

const figure = automataBase3D[0].id
const settings = cameras3D({
  shoulder: {
    boxAcross: 0.15,
    boxAlong: 0.15,
    leadSeconds: 0.05,
  },
})

function spawn(state: State<Progress>): void {
  const [x, y] = content<Level>('level').goals[0] ?? [160, 90]
  state.world.spawn(goal, position2D({ x, y }))
  state.world.spawn(player, position2D({ x: 128, y: 134 }))
  spawnFigure3D(state.world, figure)
  state.game.previous = place(state, player, 0)
  follow(state)
}

// The level is a 320 by 180 floor plan. Its centre is the origin, and 24 pixels make one world unit.
function place(state: State<Progress>, thing: typeof player, height: number) {
  const point = state.world.queryFirst(thing, position2D)!.get(position2D)!
  return { x: (point.x + 8 - 160) / 24, y: height, z: (point.y + 8 - 90) / 24 }
}

function follow(state: State<Progress>): void {
  const { camera, facing3D } = state.game
  const position3D = place(state, player, 0)
  const velocity3D = {
    x: (position3D.x - state.game.previous.x) * ticksPerSecond,
    y: 0,
    z: (position3D.z - state.game.previous.z) * ticksPerSecond,
  }
  const halfTurn = angleOf(facing3D.x, facing3D.z) / 2
  const rotation3D = { x: 0, y: sine(halfTurn), z: 0, w: cosine(halfTurn) }
  placeFigure3D(state.world.queryFirst(pose3D)!, { position3D, rotation3D })
  const speed = length2D({ x: velocity3D.x, y: velocity3D.z })
  state.game.distance += speed / ticksPerSecond
  stepFigures3D(state.world, () => (speed ? [strideLayer3D(state.game.distance)] : []))
  state.game.previous = position3D
  updateShoulderCamera3D(
    camera,
    {
      look: readLook3D(),
      recenter: wasPressed('recenter'),
      target: { body: 'player', position3D, velocity3D, facing3D, grounded: true, landed: 0 },
    },
    roomQuery,
    state.tick,
    settings,
  )
}

export function goalContact(state: State<Progress>) {
  return { position3D: place(state, goal, 0), radius: 1.05, strength: 0.9 }
}

function showGoal(state: State<Progress>): void {
  hint({ label: 'target', at: place(state, goal, 1.4) })
}

export const game: Game<Progress> = {
  init: () => ({
    reached: 0,
    camera: createShoulderCamera3D(settings),
    distance: 0,
    facing3D: { x: 0, y: 0, z: -1 },
    previous: { x: 0, y: 0, z: 0 },
  }),
  update: (state) => state,
  draw(state) {
    camera3D(shoulderShot3D(state.game.camera, settings, motionLevel()))
    drawFigure3D(figure, state.world.queryFirst(pose3D)!.get(pose3D)!, { owner: 60001 })
    drawBox3D({
      position3D: place(state, goal, 0.5),
      rotation3D: { x: 0, y: sine(0.2), z: 0, w: cosine(0.2) },
      material: 'brass',
      color: '#c87219',
      owner: 60002,
    })
  },
  systems: {
    start: [set('spawn', [spawn])],
    update: [set('move', [move, follow]), set('reach', [reach, showGoal], { after: 'move' })],
  },
}
