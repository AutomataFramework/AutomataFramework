import {
  type State,
  add2D,
  checkpoint,
  clamp,
  clampLength2D,
  content,
  distance2D,
  isDown,
  moveToward2D,
  position2D,
  scale2D,
  stick,
  win,
} from '@automataframework/core'
import { type Level, type Progress, goal, player } from './things.ts'

// The game's size in public/automata.json, less the square's 16 pixels, so the square stays in the picture.
const right = 320 - 16
const bottom = 180 - 16

/** The white square walks to a finger held on the screen, or along the arrow keys or a stick. */
export function move(state: State<Progress>): void {
  state.world.query(position2D, player).updateEach(([at]) => {
    if (isDown('pointer')) {
      // 3 pixels a tick toward the finger (the square's middle under it), stopping there.
      const [x, y] = stick('pointer')
      moveToward2D(at, { x: x - 8, y: y - 8 }, 3, at)
    } else {
      // 3 pixels a tick along the stick; two arrow keys at once go no faster than one.
      const [x, y] = stick('move')
      add2D(at, scale2D(clampLength2D({ x, y }, 1), 3), at)
    }
    at.x = clamp(at.x, 0, right)
    at.y = clamp(at.y, 0, bottom)
  })
}

/**
 * On the yellow square: count it in the store, mark a checkpoint (the game saves itself there), then move it to its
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
