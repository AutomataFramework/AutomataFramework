import type { Simulation } from '@automataframework/core'
import { moveDirection3D } from '@automataframework/3d/scene'
import {
  type State,
  add2D,
  checkpoint,
  clamp,
  clampLength2D,
  distance2D,
  position2D,
  scale2D,
  stick,
  win,
} from '@automataframework/core'
import { type Level, type Progress, goal, player } from './things.ts'

const right = 248
const bottom = 156

/** The figure moves with the WASD keys or a stick. */
export function move(state: State<Progress>, _inputs: unknown, simulation: Simulation<Progress>): void {
  simulation.entities.query(position2D, player).updateEach(([at]) => {
    // 2 pixels a tick along the stick; two keys at once go no faster than one.
    const [x, y] = stick(simulation, 'move')
    const direction = moveDirection3D(clampLength2D({ x, y }, 1), state.game.camera.yaw)
    if (x || y) state.game.facing3D = direction
    add2D(at, scale2D({ x: direction.x, y: direction.z }, 2), at)
    at.x = clamp(at.x, 56, right)
    at.y = clamp(at.y, 8, bottom)
  })
}

/**
 * At the gold cube, count it in the store, mark a checkpoint (the game saves itself there), then move it to its
 * next spot, or win after the last one.
 */
export function reach(state: State<Progress>, _inputs: unknown, simulation: Simulation<Progress>): void {
  const me = simulation.entities.queryFirst(player, position2D)?.get(position2D)
  const target = simulation.entities.queryFirst(goal, position2D)
  const there = target?.get(position2D)
  if (!me || !target || !there || distance2D(there, me) >= 12) return
  const reached = state.game.reached + 1
  simulation.game.reached = reached
  checkpoint(simulation)
  const next = simulation.content<Level>('level', 'level').goals[reached]
  if (next) target.set(position2D, { x: next[0], y: next[1] })
  else win(simulation)
}
