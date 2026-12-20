import { moveDirection3D } from '@automataframework/3d/scene'
import {
  type State,
  add2D,
  checkpoint,
  clamp,
  clampLength2D,
  content,
  distance2D,
  position2D,
  scale2D,
  stick,
  win,
} from '@automataframework/core'
import { type Level, type Progress, goal, player } from './things.ts'

// Leave room for the capsule's 16-pixel footprint on the floor plan.
const right = 320 - 16
const bottom = 180 - 16

/** The white capsule moves with the WASD keys or a stick. */
export function move(state: State<Progress>): void {
  state.world.query(position2D, player).updateEach(([at]) => {
    // 3 pixels a tick along the stick; two keys at once go no faster than one.
    const [x, y] = stick('move')
    const direction = moveDirection3D(clampLength2D({ x, y }, 1), state.game.camera.yaw)
    if (x || y) state.game.facing3D = direction
    add2D(at, scale2D({ x: direction.x, y: direction.z }, 3), at)
    at.x = clamp(at.x, 0, right)
    at.y = clamp(at.y, 0, bottom)
  })
}

/**
 * On the yellow box: count it in the store, mark a checkpoint (the game saves itself there), then move it to its
 * next spot, or win after the last one.
 */
export function reach(state: State<Progress>): void {
  const me = state.world.queryFirst(player, position2D)?.get(position2D)
  const target = state.world.queryFirst(goal, position2D)
  const there = target?.get(position2D)
  if (!me || !target || !there || distance2D(there, me) >= 12) return
  const reached = state.game.reached + 1
  state.store.setKey('reached', reached)
  checkpoint()
  const next = content<Level>('level').goals[reached]
  if (next) target.set(position2D, { x: next[0], y: next[1] })
  else win(state)
}
