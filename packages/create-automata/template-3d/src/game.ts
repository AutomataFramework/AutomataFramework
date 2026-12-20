import { camera3D, clear3D, drawBox3D, drawCapsule3D, drawPlane3D } from '@automataframework/3d'
import { type Game, type State, content, hint, position2D, set } from '@automataframework/core'
import { move, reach } from './rules.ts'
import { type Level, type Progress, goal, player } from './things.ts'

function spawn(state: State<Progress>): void {
  const [x, y] = content<Level>('level').goals[0] ?? [160, 90]
  state.world.spawn(goal, position2D({ x, y }))
  state.world.spawn(player, position2D({ x: 20, y: 20 }))
}

// The level is a 320 by 180 floor plan. Its centre is the origin, and 24 pixels make one world unit.
function place(state: State<Progress>, thing: typeof player, height: number) {
  const point = state.world.queryFirst(thing, position2D)!.get(position2D)!
  return { x: (point.x + 8 - 160) / 24, y: height, z: (point.y + 8 - 90) / 24 }
}

function showGoal(state: State<Progress>): void {
  hint({ label: 'target', at: place(state, goal, 1.4) })
}

export const game: Game<Progress> = {
  init: () => ({ reached: 0 }),
  update: (state) => state,
  draw(state) {
    clear3D('#25344c')
    camera3D({ position3D: { x: 0, y: 9, z: 10 }, target3D: { x: 0, y: 0, z: 0 } })
    drawPlane3D({ position3D: { x: 0, y: 0, z: 0 }, scale3D: { x: 14, y: 1, z: 8 }, color: '#4986bc', owner: 1 })
    drawBox3D({ position3D: place(state, goal, 0.5), color: '#ffd23f', owner: 2 })
    drawCapsule3D({ position3D: place(state, player, 1), color: '#ffffff', owner: 3 })
  },
  systems: {
    start: [set('spawn', [spawn])],
    update: [set('move', [move]), set('reach', [reach, showGoal], { after: 'move' })],
  },
}
