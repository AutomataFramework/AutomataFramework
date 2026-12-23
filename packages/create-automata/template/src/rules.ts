import type { Simulation } from '@automataframework/core'
import {
  type State,
  Events,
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

// The game's size in public/automata.json, less the square's 16 pixels, so the square stays in the picture.
const right = 320 - 16
const bottom = 180 - 16

/** The white square moves with the arrow keys or a stick. */
export function move(state: State<Progress>, _inputs: unknown, simulation: Simulation<Progress>): void {
  simulation.entities.query(position2D, player).updateEach(([at]) => {
    // 3 pixels a tick along the stick; two arrow keys at once go no faster than one.
    const [x, y] = stick(simulation, 'move')
    add2D(at, scale2D(clampLength2D({ x, y }, 1), 3), at)
    at.x = clamp(at.x, 0, right)
    at.y = clamp(at.y, 0, bottom)
  })
}

/**
 * On the yellow square: count it in the store, mark a checkpoint (the game saves itself there), then move it to its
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
  if (next) {
    simulation.trigger(Events.teleported, undefined)
    target.set(position2D, { x: next[0], y: next[1] })
  } else win(simulation)
}
