// A runner steered by code: holds right, rolls down hills, jumps at trouble and darts at what is in reach.
import type { Inputs } from '@automataframework/core'
import { nodeAt, paths } from '../src/course.ts'
import { dartGoal } from '../src/rules/run.ts'
import type { Course } from '../src/rules/state.ts'

type View = { game: Course; tick: number }
export const press = (x: number, down: string[] = []): Inputs => [{ down, sticks: { move: [x, 0], arrows: [0, 0] } }]

export function pilot() {
  let held = 0
  let rest = 0
  let winding = 0
  return ({ game, tick }: View): Inputs => {
    const { hero } = game
    const down: string[] = []
    if (rest > 0) rest -= 1
    if (held > 0) {
      held -= 1
      down.push('jump')
      if (held === 0) rest = 3
    }
    const ready = held === 0 && rest === 0
    if (hero.path >= 0) {
      const path = paths[hero.path]!
      const slope = nodeAt(path, hero.s + 5).way.y
      const inLoop = path.loops.some(({ from, to }) => hero.s > from - 14 && hero.s < to)
      if (slope < -0.12 && hero.speed > 8 && !inLoop) down.push('roll')
      const foe = game.crocks.some(
        ({ path: on, s, brokenAt }) =>
          on === hero.path && brokenAt < 0 && s > hero.s && s - hero.s < 2 + hero.speed * 0.32,
      )
      const jar = game.jars.some(
        ({ path: on, s, brokenAt }) => on === hero.path && brokenAt < 0 && s > hero.s && s - hero.s < 9,
      )
      if (jar && hero.speed > 6) down.push('roll')
      if (jar && hero.speed < 2 && winding === 0) winding = 40
      if (winding > 0) {
        winding -= 1
        return press(0, winding > 1 ? ['roll'] : [])
      }
      const edge = path.length - hero.s < 1 + hero.speed * 0.05 && path.kind === 'ridge' && path.name !== 'kiln yard'
      if (ready && !hero.curled && (foe || edge)) {
        held = 16
        down.push('jump')
      } else if (ready && edge) {
        held = 16
        down.push('jump')
      }
    } else if (ready && !hero.darted && hero.vy < 5 && dartGoal(game, tick)) {
      held = 3
      down.push('jump')
    }
    return press(1, down)
  }
}
