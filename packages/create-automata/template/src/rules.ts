import { type State, checkpoint, content, isDown, position2D, stick, win } from '@automataframework/core'
import { type Level, type Progress, goal, player } from './things.ts'

// The game's size in public/automata.json, less the square's 16 pixels, so the square stays in the picture.
const right = 320 - 16
const bottom = 180 - 16

/** The white square walks to a finger held on the screen, or along the arrow keys or a stick. */
export function move(state: State<Progress>): void {
  state.world.query(position2D, player).updateEach(([at]) => {
    const [towardX, towardY] = isDown('pointer')
      ? [stick('pointer')[0] - at.x - 8, stick('pointer')[1] - at.y - 8]
      : stick('move')
    const length = Math.hypot(towardX, towardY)
    if (length === 0) return
    at.x = Math.min(Math.max(at.x + (towardX / Math.max(1, length)) * 3, 0), right)
    at.y = Math.min(Math.max(at.y + (towardY / Math.max(1, length)) * 3, 0), bottom)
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
  if (!me || !target || !there || Math.hypot(there.x - me.x, there.y - me.y) >= 12) return
  const reached = state.game.reached + 1
  state.store.setKey('reached', reached)
  checkpoint()
  const next = content<Level>('level').goals[reached]
  if (next) target.set(position2D, { x: next[0], y: next[1] })
  else win(state)
}
