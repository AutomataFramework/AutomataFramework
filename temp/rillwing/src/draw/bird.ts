import { type Renderer, multiplyQuaternions, clamp, gameTick } from '@automataframework/core'
import { drawFigure, registerFigure } from '@automataframework/3d'
import { birdMesh } from '../bird/model.ts'
import { poseBird, rig } from '../bird/pose.ts'
import { type PlayView, rollTicks } from '../rules/flight.ts'

const birdOwner = 700
const size = 1.5
const made = new WeakSet<object>()
const about = (axis: 'x' | 'y' | 'z', angle: number) => ({
  x: 0,
  y: 0,
  z: 0,
  w: Math.cos(angle / 2),
  [axis]: Math.sin(angle / 2),
})

export function drawBird(simulation: PlayView, renderer: Renderer) {
  if (!made.has(renderer)) {
    made.add(renderer)
    registerFigure(renderer, 'roller', birdMesh(), rig)
  }
  const { game } = simulation
  const now = gameTick(simulation)
  const rolled = now - game.rolledAt
  const share = game.rolledAt < 0 ? 1 : clamp(rolled / rollTicks)
  const spin = share < 1 ? game.rollWay * Math.PI * 2 * (share * share * (3 - 2 * share)) : 0
  const facing = multiplyQuaternions(
    multiplyQuaternions(about('y', -game.yaw), about('x', game.pitch)),
    about('z', -game.bank - spin),
  )
  drawFigure(
    renderer,
    'roller',
    poseBird(game.place3D, facing, size, {
      beat: game.beat,
      effort: game.effort,
      tuck: game.tuck,
      turn: clamp(game.bank),
      climb: clamp(game.pitch * 1.4, -1, 1),
    }),
    { owner: birdOwner },
  )
}
